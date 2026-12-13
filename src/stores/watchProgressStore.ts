import { defineStore } from 'pinia';
import { useAuthStore } from './authStore';
import { safeUpdateUserData } from './utils';
import type { IWatchProgressMap } from './types';

export const WATCH_PROGRESS_STORAGE_KEY = 'hometv:watch-progress';

// Прогресс храним год и ограничиваем число сериалов, чтобы не разрастались
// ни localStorage, ни документ пользователя в Firestore.
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_SERIES = 150;

const toPositiveInt = (value: unknown): number => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : 0;
};

const cloneWatched = (
  watched: Record<string, number[]>,
): Record<string, number[]> =>
  Object.fromEntries(
    Object.entries(watched).map(([season, episodes]) => [
      season,
      [...episodes],
    ]),
  );

const uniqueEpisodes = (episodes: number[]): number[] =>
  [...new Set(episodes)].sort((a, b) => a - b);

export const normalizeWatchProgress = (raw: unknown): IWatchProgressMap => {
  if (!raw || typeof raw !== 'object') return {};

  const result: IWatchProgressMap = {};

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || !value || typeof value !== 'object') continue;

    const entry = value as Record<string, unknown>;
    const season = toPositiveInt(entry.season);
    const episode = toPositiveInt(entry.episode);
    if (!season || !episode) continue;

    const watched: Record<string, number[]> = {};
    if (entry.watched && typeof entry.watched === 'object') {
      for (const [rawSeason, rawEpisodes] of Object.entries(
        entry.watched as Record<string, unknown>,
      )) {
        const seasonNumber = toPositiveInt(rawSeason);
        if (!seasonNumber || !Array.isArray(rawEpisodes)) continue;

        const episodes = uniqueEpisodes(
          rawEpisodes.map(toPositiveInt).filter(Boolean),
        );
        if (episodes.length) watched[String(seasonNumber)] = episodes;
      }
    }

    result[key] = {
      season,
      episode,
      updatedAt: Number(entry.updatedAt) || 0,
      watched,
    };
  }

  return result;
};

// Объединяем локальный прогресс с облачным: просмотренное складываем,
// последнюю серию берём из более свежей записи.
export const mergeWatchProgress = (
  base: IWatchProgressMap,
  extra: IWatchProgressMap,
): IWatchProgressMap => {
  const result: IWatchProgressMap = {};

  for (const [key, entry] of Object.entries(base)) {
    result[key] = { ...entry, watched: cloneWatched(entry.watched) };
  }

  for (const [key, incoming] of Object.entries(extra)) {
    const current = result[key];
    if (!current) {
      result[key] = { ...incoming, watched: cloneWatched(incoming.watched) };
      continue;
    }

    const watched = cloneWatched(current.watched);
    for (const [season, episodes] of Object.entries(incoming.watched)) {
      watched[season] = uniqueEpisodes([
        ...(watched[season] ?? []),
        ...episodes,
      ]);
    }

    const latest =
      incoming.updatedAt >= current.updatedAt ? incoming : current;
    result[key] = {
      season: latest.season,
      episode: latest.episode,
      updatedAt: latest.updatedAt,
      watched,
    };
  }

  return result;
};

export const pruneWatchProgress = (
  map: IWatchProgressMap,
  now = Date.now(),
): IWatchProgressMap =>
  Object.fromEntries(
    Object.entries(map)
      .filter(
        ([, entry]) =>
          entry.updatedAt > 0 && now - entry.updatedAt <= MAX_AGE_MS,
      )
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .slice(0, MAX_SERIES),
  );

// Стабильная строка для сравнения «локально == в облаке» независимо от порядка.
const progressSignature = (map: IWatchProgressMap): string =>
  JSON.stringify(
    Object.keys(map)
      .sort()
      .map((key) => {
        const entry = map[key];
        const watched = Object.keys(entry.watched)
          .sort((a, b) => Number(a) - Number(b))
          .map((season) => [season, entry.watched[season]]);

        return [key, entry.season, entry.episode, entry.updatedAt, watched];
      }),
  );

const readLocalProgress = (): IWatchProgressMap => {
  try {
    return pruneWatchProgress(
      normalizeWatchProgress(
        JSON.parse(localStorage.getItem(WATCH_PROGRESS_STORAGE_KEY) || '{}'),
      ),
    );
  } catch {
    return {};
  }
};

const writeLocalProgress = (map: IWatchProgressMap) => {
  try {
    localStorage.setItem(WATCH_PROGRESS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Хранилище может быть переполнено или отключено — плеер не должен падать.
  }
};

export const useWatchProgressStore = defineStore('watchProgressStore', {
  state: () => ({
    progress: readLocalProgress() as IWatchProgressMap,
  }),

  getters: {
    progressFor:
      (state) =>
      (key: string): IWatchProgressMap[string] | undefined =>
        key ? state.progress[key] : undefined,
  },

  actions: {
    // Вызывается после входа: сливаем локальную историю с облачной.
    hydrate(cloud?: IWatchProgressMap | null) {
      const remote = pruneWatchProgress(normalizeWatchProgress(cloud));
      const merged = mergeWatchProgress(this.progress, remote);

      if (progressSignature(merged) !== progressSignature(this.progress)) {
        this.progress = merged;
        writeLocalProgress(merged);
      }

      if (progressSignature(merged) !== progressSignature(remote)) {
        void this.syncToCloud();
      }
    },

    setEpisode(key: string, season: number, episode: number) {
      if (!key || season <= 0 || episode <= 0) return;

      const current = this.progress[key];
      const watched = cloneWatched(current?.watched ?? {});
      watched[String(season)] = uniqueEpisodes([
        ...(watched[String(season)] ?? []),
        episode,
      ]);

      this.progress = pruneWatchProgress({
        ...this.progress,
        [key]: { season, episode, updatedAt: Date.now(), watched },
      });
      writeLocalProgress(this.progress);

      void this.syncToCloud();
    },

    async syncToCloud() {
      if (!useAuthStore().firebaseUser) return;

      try {
        const updated = await safeUpdateUserData(
          'watchProgress',
          (current: unknown) =>
            mergeWatchProgress(
              normalizeWatchProgress(current),
              this.progress,
            ),
        );
        if (!updated) return;

        const merged = pruneWatchProgress(
          mergeWatchProgress(
            this.progress,
            normalizeWatchProgress(updated),
          ),
        );

        if (progressSignature(merged) !== progressSignature(this.progress)) {
          this.progress = merged;
          writeLocalProgress(merged);
        }
      } catch (error) {
        // Локальная копия остаётся источником правды, синхронизация повторится.
        console.warn('Ошибка сохранения прогресса просмотра:', error);
      }
    },
  },
});
