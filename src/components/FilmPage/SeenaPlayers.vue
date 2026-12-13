<template>
  <div class="seena-players">
    <div class="seena-players__stage">
      <!-- Plyr сам управляет этим элементом и пересоздаёт его при смене источника -->
      <div v-show="isVideo" class="seena-players__holder">
        <video
          ref="videoEl"
          class="seena-players__video"
          playsinline
        ></video>
      </div>
      <iframe
        v-if="!isVideo && current"
        class="seena-players__frame"
        :src="current.url || ''"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowfullscreen
        loading="lazy"
        :title="`Плеер ${current.label}`"
      ></iframe>
    </div>
    <p v-if="loading" class="seena-players__loading">Загрузка видео…</p>
    <p v-if="error" class="seena-players__error">{{ error }}</p>
    <div v-if="error" class="seena-players__actions">
      <button
        v-if="fallbackIndex >= 0"
        class="seena-players__retry"
        type="button"
        @click="emit('update:activeIndex', fallbackIndex)"
      >
        Переключиться на «{{ streamSourceLabel(movieStreams[fallbackIndex]) }}»
      </button>
      <button class="seena-players__retry" type="button" @click="setup()">
        Повторить
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    watch,
  } from 'vue';
  import Plyr from 'plyr';
  import 'plyr/dist/plyr.css';
  import type HlsPlayer from 'hls.js';
  import {
    seenaApi,
    type ISeenaStreams,
    type ISeenaVkSource,
  } from '@/components/seenaApi';
  import {
    PLYR_CONTROLS,
    PLYR_I18N,
  } from '@/components/FilmPage/plyrConfig';
  import {
    mountTapZones,
    PLAYER_SEEK_SECONDS,
  } from '@/components/FilmPage/plyrTapZones';
  import {
    mediaElementError,
    networkStreamError,
  } from '@/components/FilmPage/playerErrors';
  import { streamSourceLabel } from '@/components/FilmPage/seenaLabels';
  import { toVkPlyrSources } from '@/components/FilmPage/seenaPlayback';

  const props = defineProps<{
    streams: ISeenaStreams;
    activeIndex: number;
  }>();

  const emit = defineEmits<{
    'update:activeIndex': [value: number];
  }>();

  const videoEl = ref<HTMLVideoElement | null>(null);
  const error = ref('');
  const loading = ref(false);
  let hls: HlsPlayer | null = null;
  let hlsLib: typeof import('hls.js').default | null = null;
  let plyr: Plyr | null = null;

  const activeIndex = computed(() => props.activeIndex);
  const movieStreams = computed(() => props.streams.streams);
  const current = computed(() => movieStreams.value[activeIndex.value]);
  const isVideo = computed(() => current.value?.kind !== 'iframe');

  // Если поток не загрузился (например, домен режет блокировщик),
  // предлагаем переключиться на VK — он идёт с другого CDN.
  const fallbackIndex = computed(() => {
    const streams = movieStreams.value;
    const vk = streams.findIndex(
      (stream, index) => index !== activeIndex.value && stream.source === 'vk',
    );

    return vk >= 0 ? vk : streams.findIndex((_, index) => index !== activeIndex.value);
  });

  const loadHls = async () => {
    if (!hlsLib) {
      const module = await import('hls.js');
      hlsLib = module.default;
    }
    return hlsLib;
  };

  const destroyHls = () => {
    hls?.destroy();
    hls = null;
  };

  const ensurePlyr = () => {
    if (plyr || !videoEl.value) return;

    plyr = new Plyr(videoEl.value, {
      seekTime: PLAYER_SEEK_SECONDS,
      controls: PLYR_CONTROLS,
      i18n: PLYR_I18N,
      quality: {
        default: 1080,
        options: [2160, 1440, 1080, 720, 480, 360, 240, 144],
      },
    });

    plyr.on('ready', () => {
      if (plyr) mountTapZones(plyr);
    });

    // Ошибки самого <video> (MP4/VK) hls.js не видит — показываем их сами.
    plyr.media.addEventListener('error', () => {
      if (hls) return;
      error.value = mediaElementError(plyr?.media.error?.code);
    });
  };

  // Передаём качества одним источником — Plyr сам построит меню в шестерёнке
  // и будет переключать поток с сохранением позиции.
  const playMp4 = (url: string) => {
    if (!url) {
      error.value = 'Ссылка на видео недоступна';
      return;
    }

    if (!plyr) {
      return;
    }

    const media = plyr.media;
    media.src = url;
    media.load();
  };

  const playVk = (sources: ISeenaVkSource[]) => {
    if (!plyr) return;

    // Качества одним источником — Plyr сам построит меню в шестерёнке
    // и будет переключать поток с сохранением позиции.
    plyr.source = {
      type: 'video',
      sources: toVkPlyrSources(sources),
    };
  };

  const playHls = (url: string) => {
    if (!plyr) return;

    plyr.source = {
      type: 'video',
      sources: [{ src: url, type: 'application/x-mpegurl' }],
    };

    // Plyr вставит <source> с m3u8 — браузер его не играет, hls.js подменит
    // поток через MediaSource. Убираем исходный <source>, чтобы не мешал.
    const media = plyr.media;
    media.querySelectorAll('source').forEach((element) => element.remove());
    media.removeAttribute('src');
  };

  const setup = async () => {
    error.value = '';
    loading.value = false;
    destroyHls();

    const stream = current.value;
    if (!stream || !plyr) {
      return;
    }

    plyr.pause();

    if (stream.kind === 'iframe') {
      return;
    }

    if (stream.source === 'vk') {
      if (!stream.vkId) {
        error.value = 'Ссылка на видео недоступна';
        return;
      }

      loading.value = true;
      try {
        const sources = await seenaApi.getVkSources(stream.vkId);
        if (current.value !== stream || !plyr) {
          return;
        }
        if (!sources.length) {
          error.value = 'Ссылка на видео недоступна';
          return;
        }
        playVk(sources);
      } catch {
        if (current.value === stream) {
          error.value = 'Не удалось получить ссылку на видео';
        }
      } finally {
        if (current.value === stream) {
          loading.value = false;
        }
      }
      return;
    }

    if (stream.kind === 'mp4') {
      playMp4(stream.url ?? '');
      return;
    }

    if (!stream.url) {
      error.value = 'Ссылка на видео недоступна';
      return;
    }

    playHls(stream.url);

    const Hls = await loadHls();
    if (current.value !== stream || !plyr) {
      return;
    }

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;

        console.warn('[Seena] HLS error', data.type, data.details, data.url);
        error.value =
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? networkStreamError(data.url ?? stream.url)
            : 'Браузер не смог воспроизвести этот поток. Выберите другой источник.';
      });
      hls.loadSource(stream.url);
      hls.attachMedia(plyr.media);
      return;
    }

    // Нативный HLS (Safari/iOS) — только если hls.js не поддерживается.
    if (plyr.media.canPlayType('application/vnd.apple.mpegurl')) {
      plyr.media.src = stream.url;
      return;
    }

    error.value = 'Браузер не поддерживает воспроизведение HLS';
  };

  onMounted(async () => {
    await nextTick();
    ensurePlyr();
    await setup();
  });

  watch(current, setup);

  onBeforeUnmount(() => {
    destroyHls();
    plyr?.destroy();
    plyr = null;
  });
</script>

<style scoped lang="scss">
  .seena-players {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .seena-players__stage {
    width: 100%;
  }

  .seena-players__holder {
    width: 100%;

    :deep(.plyr) {
      --plyr-color-main: #5077bf;
      height: 60vh;
      min-height: 450px;
      border-radius: 14px;
      overflow: hidden;
    }

    :deep(.plyr video) {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  .seena-players__video,
  .seena-players__frame {
    width: 100%;
    height: 60vh;
    min-height: 450px;
    border: none;
    border-radius: 14px;
    display: block;
    background: #000;
  }

  .seena-players__loading {
    color: #b8c7e0;
    font-size: 15px;
  }

  .seena-players__error {
    color: #e74c3c;
    font-size: 15px;
  }

  .seena-players__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .seena-players__retry {
    align-self: flex-start;
    cursor: pointer;
    padding: 8px 18px;
    border: 1px solid #5077bf;
    border-radius: 20px;
    background: transparent;
    color: #80b0d9;
    font-size: 14px;

    &:hover {
      background: #5077bf;
      color: #fff;
    }
  }
</style>
