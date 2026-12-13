<template>
  <ul class="tab-titles">
    <li :class="{ selected: playerNum === 1 }" @click="playerNum = 1">
      Плееры
    </li>
    <li
      v-if="showKinovibe"
      :class="{ selected: playerNum === 2 }"
      @click="playerNum = 2"
    >
      Kinovibe
    </li>
    <li class="actions" v-if="showActions">
      <FilmActionList :film="film" />
    </li>
  </ul>
  <template v-if="playerNum === 1">
    <p v-if="isSeries && lastWatchedLabel" class="player-last">
      <span class="player-last__label">Последний раз смотрели:</span>
      {{ lastWatchedLabel }}
    </p>
    <!-- v2: все источники в одном списке -->
    <div
      v-if="hasSources"
      class="player-shell"
      :class="{ 'player-shell--framed': isIframeSource }"
    >
      <div
        class="player-shell__top"
        :class="{ 'player-shell__top--static': isIframeSource }"
      >
        <SelectDropdown
          v-if="isSeries && !isIframeSource"
          :model-value="seasonIndex"
          :options="seasonOptions"
          @update:model-value="onSeasonChange"
        />
        <SelectDropdown
          v-if="isSeries && !isIframeSource"
          :model-value="episodeIndex"
          :options="episodeOptions"
          @update:model-value="onEpisodeChange"
        />
        <SelectDropdown
          :model-value="selectedKey"
          :options="sourceOptions"
          @update:model-value="selectedKey = $event"
        />
      </div>

      <SeenaSeriesPlayer
        v-if="isSeries && selectedVoice !== null"
        :seasons="seriesSeasons"
        :season-index="seasonIndex"
        :episode-index="episodeIndex"
        :voice-index="selectedVoice"
      />
      <SeenaPlayers
        v-else-if="selectedStream !== null"
        :streams="seenaStreamsProp"
        :active-index="selectedStream"
        @update:active-index="onStreamChange"
      />

      <div v-if="selectedFallback && fallback" class="player-shell__embed">
        <iframe
          :src="fallback.url"
          allowfullscreen
          loading="lazy"
          :title="fallback.label"
        ></iframe>
      </div>

      <PlayersList
        v-if="selectedKp"
        :film-id="filmId"
        :model-value="selectedKp"
        :exclude="V2_EXCLUDED_PLAYERS"
        hide-list
        :auto-load="false"
      />
    </div>

    <!-- v1: прежний список кнопок плееров -->
    <template v-else>
      <PlayersList
        v-if="showKpPlayers"
        :alternative="alternative"
        :film-id="filmId"
      />
      <p v-else class="players-empty">Плеер недоступен</p>
    </template>
  </template>
  <FilmPlayerKinovibe v-if="playerNum === 2" :film-id="filmId" />
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue';
  import FilmPlayerKinovibe from '@/components/FilmPage/FilmPlayerKinovibe.vue';
  import SeenaPlayers from '@/components/FilmPage/SeenaPlayers.vue';
  import SeenaSeriesPlayer from '@/components/FilmPage/SeenaSeriesPlayer.vue';
  import SelectDropdown from '@/components/FilmPage/SelectDropdown.vue';
  import PlayersList from '@/components/PlayersList.vue';
  import FilmActionList from './FilmActionList.vue';
  import { PLAYER_LABELS, PLAYER_NAMES } from '@/components/const';
  import { getFilmIdentity } from '@/stores/utils';
  import { useWatchProgressStore } from '@/stores/watchProgressStore';
  import {
    streamSourceLabel,
    voiceSourceLabel,
  } from '@/components/FilmPage/seenaLabels';
  import type { ISeenaStreams } from '@/components/seenaApi';
  import type { IFilmEntity, IPlayerLabel } from '@/types';

  const STREAM_KEY = 'stream:';
  const VOICE_KEY = 'voice:';
  const KP_KEY = 'kp:';
  const FALLBACK_KEY = 'fallback:';

  // Alloha работает только с Кинопоиском (v1) — для Seena-карточек её нет.
  const V2_EXCLUDED_PLAYERS: IPlayerLabel[] = [PLAYER_LABELS.Alloha];

  const EMPTY_STREAMS: ISeenaStreams = { isSeries: false, streams: [] };

  const props = withDefaults(
    defineProps<{
      alternative?: boolean;
      filmId?: number;
      film?: IFilmEntity;
      showActions?: boolean;
      seenaStreams?: ISeenaStreams;
      /** Источник, найденный по названию (Alloha), когда у Seena нет потоков. */
      fallback?: { label: string; url: string } | null;
    }>(),
    { showActions: true },
  );

  const seenaStreamsProp = computed(() => props.seenaStreams ?? EMPTY_STREAMS);
  const seriesSeasons = computed(() => props.seenaStreams?.seasons ?? []);
  const isSeries = computed(() => seriesSeasons.value.length > 0);
  const movieStreams = computed(() => props.seenaStreams?.streams ?? []);
  const hasSources = computed(
    () =>
      isSeries.value || movieStreams.value.length > 0 || !!props.fallback,
  );

  // Плееры из Seena идут первыми. Плееры по Кинопоиск-ID доступны,
  // только если он есть в карточке (для источника v1 — всегда).
  const showKpPlayers = computed(
    () => !hasSources.value || !!props.filmId,
  );
  const showKinovibe = computed(() => showKpPlayers.value);

  const seasonIndex = ref(0);
  const episodeIndex = ref(0);
  const voiceIndex = ref(0);
  const voiceLabel = ref('');
  const selectedKey = ref('');

  // Прогресс просмотра сериала: общий для устройства и аккаунта.
  const watchProgress = useWatchProgressStore();
  const progressKey = computed(() =>
    isSeries.value && props.film ? getFilmIdentity(props.film) : '',
  );
  const savedProgress = computed(() =>
    watchProgress.progressFor(progressKey.value),
  );
  const lastWatchedLabel = computed(() => {
    const saved = savedProgress.value;
    return saved ? `${saved.season} сезон, ${saved.episode} серия` : '';
  });
  const watchedEpisodes = computed(() => {
    const saved = savedProgress.value;
    const season = seriesSeasons.value[seasonIndex.value];
    if (!saved || !season) return new Set<number>();

    return new Set(saved.watched[String(season.number)] ?? []);
  });

  const episodes = computed(
    () => seriesSeasons.value[seasonIndex.value]?.episodes ?? [],
  );
  const sources = computed(() => episodes.value[episodeIndex.value]?.sources ?? []);

  const seasonOptions = computed(() =>
    seriesSeasons.value.map((season, index) => ({
      value: index,
      label: season.label,
    })),
  );

  const episodeOptions = computed(() =>
    episodes.value.map((episode, index) => ({
      value: index,
      label: episode.title,
      hint: watchedEpisodes.value.has(episode.episode) ? '✓' : undefined,
    })),
  );

  // При открытии сериала продолжаем с последней просмотренной серии.
  let resumedFromProgress = false;
  let userChoseEpisode = false;
  const resumeFromProgress = () => {
    if (resumedFromProgress || userChoseEpisode) return;

    const saved = savedProgress.value;
    if (!saved) return;

    const seasonPos = seriesSeasons.value.findIndex(
      (season) => season.number === saved.season,
    );
    if (seasonPos < 0) return;

    const episodePos = seriesSeasons.value[seasonPos].episodes.findIndex(
      (episode) => episode.episode === saved.episode,
    );

    seasonIndex.value = seasonPos;
    episodeIndex.value = Math.max(episodePos, 0);
    resumedFromProgress = true;
  };

  watch([seriesSeasons, savedProgress], resumeFromProgress, {
    immediate: true,
  });

  // При переходе на другой сериал компонент переиспользуется — сбрасываем
  // выбранный сезон/серию и продолжаем уже с прогресса нового фильма.
  watch(progressKey, () => {
    resumedFromProgress = false;
    userChoseEpisode = false;
    seasonIndex.value = 0;
    episodeIndex.value = 0;
    resumeFromProgress();
  });

  const sourceOptions = computed(() => {
    const options: { value: string; label: string; group?: string }[] = [];

    if (isSeries.value) {
      sources.value.forEach((source, index) => {
        options.push({
          value: `${VOICE_KEY}${index}`,
          label: voiceSourceLabel(source),
          group: 'Seena',
        });
      });
    } else {
      movieStreams.value.forEach((stream, index) => {
        options.push({
          value: `${STREAM_KEY}${index}`,
          label: streamSourceLabel(stream),
          group: 'Seena',
        });
      });
    }

    if (props.fallback) {
      options.push({
        value: FALLBACK_KEY,
        label: props.fallback.label,
        group: 'По названию',
      });
    }

    if (showKpPlayers.value) {
      PLAYER_NAMES.forEach((name) => {
        if (V2_EXCLUDED_PLAYERS.includes(name)) return;

        options.push({ value: `${KP_KEY}${name}`, label: name, group: 'Кинопоиск' });
      });
    }

    return options;
  });

  const selectedStream = computed(() =>
    selectedKey.value.startsWith(STREAM_KEY)
      ? Number(selectedKey.value.slice(STREAM_KEY.length))
      : null,
  );
  const selectedVoice = computed(() =>
    selectedKey.value.startsWith(VOICE_KEY)
      ? Number(selectedKey.value.slice(VOICE_KEY.length))
      : null,
  );
  const selectedKp = computed<IPlayerLabel | null>(() =>
    selectedKey.value.startsWith(KP_KEY)
      ? (selectedKey.value.slice(KP_KEY.length) as IPlayerLabel)
      : null,
  );
  const selectedFallback = computed(
    () => !!props.fallback && selectedKey.value === FALLBACK_KEY,
  );

  // Текущий источник Seena: у iframe-плееров (HDVB и плееры Кинопоиска)
  // есть свой выбор сезона/серии/озвучки, поэтому наши селекты не нужны.
  const seenaSource = computed(() => {
    if (isSeries.value) {
      return selectedVoice.value === null
        ? null
        : (sources.value[selectedVoice.value] ?? null);
    }

    return selectedStream.value === null
      ? null
      : (movieStreams.value[selectedStream.value] ?? null);
  });

  const isIframeSource = computed(
    () =>
      selectedKp.value !== null ||
      selectedFallback.value ||
      seenaSource.value?.kind === 'iframe',
  );

  const onStreamChange = (index: number) => {
    selectedKey.value = `${STREAM_KEY}${index}`;
  };

  // При смене серии сохраняем озвучку, если она есть в новой серии.
  const syncVoice = () => {
    const index = sources.value.findIndex(
      (source) => source.label === voiceLabel.value,
    );
    voiceIndex.value = index >= 0 ? index : 0;

    if (selectedKey.value.startsWith(VOICE_KEY)) {
      selectedKey.value = `${VOICE_KEY}${voiceIndex.value}`;
    }
  };

  const rememberEpisode = () => {
    const key = progressKey.value;
    const season = seriesSeasons.value[seasonIndex.value];
    const episode = season?.episodes[episodeIndex.value];
    if (!key || !season || !episode) return;

    watchProgress.setEpisode(key, season.number, episode.episode);
  };

  const onEpisodeChange = (index: number) => {
    userChoseEpisode = true;
    episodeIndex.value = index;
    syncVoice();
    rememberEpisode();
  };

  const onSeasonChange = (index: number) => {
    userChoseEpisode = true;
    seasonIndex.value = index;
    episodeIndex.value = 0;
    syncVoice();
    rememberEpisode();
  };

  // Пока пользователь ничего не выбрал, показываем первый источник Seena.
  watch(
    sourceOptions,
    (options) => {
      if (!options.length) return;
      if (options.some((option) => option.value === selectedKey.value)) return;

      const firstSeena = options.find(
        (option) =>
          option.value.startsWith(STREAM_KEY) ||
          option.value.startsWith(VOICE_KEY),
      );
      selectedKey.value = firstSeena?.value ?? options[0].value;
    },
    { immediate: true },
  );

  watch(
    () => sources.value[voiceIndex.value],
    (source) => {
      if (source) voiceLabel.value = source.label;
    },
    { immediate: true },
  );

  // Намеренно 0, чтобы ни одна вкладка не была выбрана при загрузке —
  // плеер не загружается, пока пользователь явно не кликнет по вкладке.
  const playerNum = ref(0);
</script>

<style scoped lang="scss">
  .tab-titles {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin: 0 0 10px 0;

    li {
      padding: 10px 20px;
      cursor: pointer;
      background: #2c4f91;
      border-radius: 5px;
      user-select: none;

      &.selected,
      &:hover {
        background: #071f3a;
      }

      &.favorite-btn {
        margin-left: auto;
        background: none;
        padding: 0;
        position: relative;
      }

      &.actions {
        padding: 0;
      }
    }
  }

  // Список источников лежит поверх плеера, как в Kinovibe.
  .player-shell {
    position: relative;
    width: 100%;
  }

  // У iframe-плееров своя панель управления — не перекрываем её.
  .player-shell--framed {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .player-shell__top {
    position: absolute;
    top: 12px;
    left: 12px;
    z-index: 4;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    max-width: calc(100% - 24px);

    &--static {
      position: static;
      max-width: 100%;
    }

    :deep(.select) {
      min-width: 88px;
      max-width: min(220px, 46vw);
    }

    :deep(.select__item) {
      padding: 4px 8px;
      font-size: 12px;
      line-height: 1.2;
      border-radius: 6px;
      background: rgba(44, 79, 145, 0.45);
      backdrop-filter: blur(6px);

      svg {
        width: 14px;
        height: 14px;
      }

      &:hover {
        background: rgba(7, 31, 58, 0.62);
      }
    }

    :deep(.select__drop) {
      right: auto;
      z-index: 30;
      width: max-content;
      min-width: 100%;
      max-width: min(340px, 80vw);
      max-height: 240px;
      background: rgba(19, 40, 77, 0.92);
      backdrop-filter: blur(8px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    }

    :deep(.select__group) {
      padding: 6px 8px 2px;
      font-size: 10px;
    }

    :deep(.select__drop-item) {
      padding: 6px 8px;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }

  .players-empty {
    color: #b8c7e0;
    font-size: 15px;
  }

  .player-last {
    margin: 0 0 10px;
    color: #dbe6f5;
    font-size: 14px;
  }

  .player-last__label {
    color: #8fa6c8;
  }

  .player-shell__embed {
    iframe {
      width: 100%;
      height: 60vh;
      min-height: 450px;
      border: none;
      border-radius: 14px;
      display: block;
    }
  }

  .favorite {
    z-index: 10;
    height: 32px;
    width: 32px;
  }
</style>
