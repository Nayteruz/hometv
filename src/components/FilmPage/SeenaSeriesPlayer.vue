<template>
  <div class="seena-series">
    <div class="seena-series__stage">
      <div v-show="isVideo" class="seena-series__holder">
        <video
          ref="videoEl"
          class="seena-series__video"
          playsinline
        ></video>
      </div>
      <iframe
        v-if="!isVideo && currentSource"
        class="seena-series__frame"
        :src="currentSource.url || ''"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowfullscreen
        loading="lazy"
        :title="`Плеер ${currentSource.label}`"
      ></iframe>
    </div>

    <p v-if="loading" class="seena-series__loading">Загрузка видео…</p>

    <p v-if="!sources.length" class="seena-series__error">
      Для этой серии нет видео
    </p>
    <p v-if="error" class="seena-series__error">{{ error }}</p>
    <button
      v-if="error && sources.length"
      class="seena-series__retry"
      type="button"
      @click="setup()"
    >
      Повторить
    </button>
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
    type ISeenaSeason,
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
  import { toVkPlyrSources } from '@/components/FilmPage/seenaPlayback';

  const props = defineProps<{
    seasons: ISeenaSeason[];
    seasonIndex: number;
    episodeIndex: number;
    voiceIndex: number;
  }>();

  const videoEl = ref<HTMLVideoElement | null>(null);
  const error = ref('');
  const loading = ref(false);
  let hls: HlsPlayer | null = null;
  let hlsLib: typeof import('hls.js').default | null = null;
  let plyr: Plyr | null = null;

  const episodes = computed(
    () => props.seasons[props.seasonIndex]?.episodes ?? [],
  );
  const currentEpisode = computed(() => episodes.value[props.episodeIndex]);
  const sources = computed(() => currentEpisode.value?.sources ?? []);
  const currentSource = computed(() => sources.value[props.voiceIndex]);
  const isVideo = computed(() => currentSource.value?.kind !== 'iframe');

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
    });

    plyr.on('ready', () => {
      if (plyr) mountTapZones(plyr);
    });

    // Ошибки самого <video> (MP4) hls.js не видит — показываем их сами.
    plyr.media.addEventListener('error', () => {
      if (hls) return;
      error.value = mediaElementError(plyr?.media.error?.code);
    });
  };

  const playMp4 = (url: string) => {
    if (!url) {
      error.value = 'Ссылка на видео недоступна';
      return;
    }

    if (!plyr) return;

    // Прямой MP4 ставим в media: Plyr.source для одиночного файла
    // иногда оставляет элемент без источника.
    const media = plyr.media;
    media.src = url;
    media.load();
  };

  const playHls = (url: string) => {
    if (!plyr || !url) return;

    plyr.source = {
      type: 'video',
      sources: [{ src: url, type: 'application/x-mpegurl' }],
    };

    const media = plyr.media;
    media.querySelectorAll('source').forEach((element) => element.remove());
    media.removeAttribute('src');
  };

  // Ссылки VK/CDN привязаны к IP и живут недолго, поэтому берём их при выборе.
  const playVk = (sources: ISeenaVkSource[]) => {
    if (!plyr) return;

    plyr.source = {
      type: 'video',
      sources: toVkPlyrSources(sources),
    };
  };

  const setup = async () => {
    error.value = '';
    loading.value = false;
    destroyHls();

    const source = currentSource.value;
    if (!source || !plyr) {
      return;
    }

    if (source.source === 'vk') {
      if (!source.vkId) {
        error.value = 'Ссылка на видео недоступна';
        return;
      }

      loading.value = true;
      try {
        const sources = await seenaApi.getVkSources(source.vkId);
        if (currentSource.value !== source || !plyr) {
          return;
        }
        if (!sources.length) {
          error.value = 'Ссылка на видео недоступна';
          return;
        }
        playVk(sources);
      } catch {
        if (currentSource.value === source) {
          error.value = 'Не удалось получить ссылку на видео';
        }
      } finally {
        if (currentSource.value === source) {
          loading.value = false;
        }
      }
      return;
    }

    if (source.kind === 'iframe') {
      plyr.pause();
      return;
    }

    if (source.kind === 'mp4') {
      playMp4(source.url ?? '');
      return;
    }

    if (!source.url) {
      error.value = 'Ссылка на видео недоступна';
      return;
    }

    playHls(source.url);

    const Hls = await loadHls();
    if (currentSource.value !== source || !plyr) {
      return;
    }

    if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;

        console.warn('[Seena] HLS error', data.type, data.details, data.url);
        error.value =
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? networkStreamError(data.url ?? source.url, 'другую озвучку')
            : 'Браузер не смог воспроизвести этот поток. Выберите другую озвучку.';
      });
      hls.loadSource(source.url);
      hls.attachMedia(plyr.media);
      return;
    }

    if (plyr.media.canPlayType('application/vnd.apple.mpegurl')) {
      plyr.media.src = source.url;
      return;
    }

    error.value = 'Браузер не поддерживает воспроизведение HLS';
  };

  watch(currentSource, setup);

  onMounted(async () => {
    await nextTick();
    ensurePlyr();
    await setup();
  });

  onBeforeUnmount(() => {
    destroyHls();
    plyr?.destroy();
    plyr = null;
  });
</script>

<style scoped lang="scss">
  .seena-series {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .seena-series__stage {
    width: 100%;
  }

  .seena-series__holder {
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

  .seena-series__video,
  .seena-series__frame {
    width: 100%;
    height: 60vh;
    min-height: 450px;
    border: none;
    border-radius: 14px;
    display: block;
    background: #000;
  }

  .seena-series__error {
    color: #e74c3c;
    font-size: 15px;
  }

  .seena-series__loading {
    color: #b8c7e0;
    font-size: 15px;
  }

  .seena-series__retry {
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
