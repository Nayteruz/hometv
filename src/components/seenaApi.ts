import { FILM_TYPE_LABELS } from '@/stores/const';
import type { Genre } from '@/stores/types';
import type { IFilmEntity } from '@/types';
import type {
  CollectionsSort,
  SeenaCatalogId,
} from '@/components/mainCatalogs';

const DEFAULT_BASE = 'https://spider01.com/api';

const base = (import.meta.env.VITE_SEENA_API_BASE || DEFAULT_BASE).replace(
  /\/$/,
  '',
);

const PAGE_SIZE = 96;
const SEARCH_PAGE_SIZE = 20;

// Главная — витрина, а не полный каталог. Ограничиваем число страниц,
// чтобы постраничная навигация не тянула тысячи последовательных запросов.
const MAX_PAGES = 40;

interface ISeenaGenre {
  id: number;
  name: string;
}

interface ISeenaMetadata {
  genres?: {
    movie?: ISeenaGenre[];
    tv?: ISeenaGenre[];
  };
}

interface ISeenaCatalogItem {
  id: string | number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_url?: string;
  backdrop_url?: string;
  release_date?: string;
  first_air_date?: string;
  countries?: string[];
  genre_ids?: number[];
  runtime?: number;
  age_rating?: string;
  imdb_rating?: number;
  vote_average?: number;
  weighted_rating?: number;
}

interface ISeenaCatalogResponse {
  data?: ISeenaCatalogItem[];
  count?: number;
  has_more?: boolean;
}

export interface ISeenaCollectionsParams {
  catalog?: SeenaCatalogId;
  sort?: CollectionsSort;
  genreId?: number | null;
}

interface ISeenaVoice {
  label?: string;
  filepath?: string;
  iframe?: string;
  vkId?: string;
}

interface ISeenaRawEpisode {
  seasonNumber?: number;
  episodeNumber?: number;
  label?: string;
  title?: string | null;
  voices?: ISeenaVoice[];
}

interface ISeenaRawSeason {
  seasonNumber?: number;
  label?: string;
  episodes?: ISeenaRawEpisode[];
}

interface ISeenaStreamBlock {
  isSeries?: boolean;
  movieVoices?: ISeenaVoice[];
  seasons?: ISeenaRawSeason[];
}

interface ISeenaCard extends ISeenaCatalogItem {
  imdb_id?: string | null;
  debug?: {
    kinopoisk_id?: number | string | null;
    imdb_id?: string | null;
  };
  stream_lists?: ISeenaStreamBlock;
  stream_lists_veoveo?: ISeenaStreamBlock;
  stream_lists_hdvb?: ISeenaStreamBlock;
  similar?: ISeenaCatalogItem[];
}

interface ISeenaVkResponse {
  sources?: Record<string, string | undefined>;
}

interface ISeenaEpisodeNames {
  seasons?: Record<string, Record<string, string>>;
}

export type SeenaPlaybackKind = 'hls' | 'mp4' | 'iframe';

export interface ISeenaStream {
  source: 'veoveo' | 'hdvb' | 'vk';
  label: string;
  kind: SeenaPlaybackKind;
  url?: string;
  vkId?: string;
}

export interface ISeenaEpisodeSource {
  source: 'veoveo' | 'hdvb' | 'vk';
  label: string;
  kind: SeenaPlaybackKind;
  url?: string;
  vkId?: string;
}

export interface ISeenaEpisode {
  season: number;
  episode: number;
  title: string;
  sources: ISeenaEpisodeSource[];
}

export interface ISeenaSeason {
  number: number;
  label: string;
  episodes: ISeenaEpisode[];
}

export interface ISeenaStreams {
  isSeries: boolean;
  streams: ISeenaStream[];
  seasons?: ISeenaSeason[];
}

// TMDB отдаёт названия жанров на английском — приводим их к русскому UI.
const TMDB_GENRE_LABELS: Record<number, string> = {
  12: 'Приключения',
  14: 'Фэнтези',
  16: 'Мультфильм',
  18: 'Драма',
  27: 'Ужасы',
  28: 'Боевик',
  35: 'Комедия',
  36: 'История',
  37: 'Вестерн',
  53: 'Триллер',
  80: 'Криминал',
  99: 'Документальный',
  878: 'Фантастика',
  9648: 'Детектив',
  10402: 'Музыка',
  10749: 'Мелодрама',
  10751: 'Семейный',
  10752: 'Военный',
  10759: 'Боевик и приключения',
  10762: 'Детский',
  10763: 'Новости',
  10764: 'Реалити-шоу',
  10765: 'Фантастика и фэнтези',
  10766: 'Мыльная опера',
  10767: 'Ток-шоу',
  10768: 'Война и политика',
  10770: 'ТВ-фильм',
};

const request = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Seena API: ${response.status}`);
  }

  return (await response.json()) as T;
};

const toGenre = (genre: ISeenaGenre, mediaType: 'movie' | 'tv'): Genre => ({
  id: Number(genre.id),
  genre: TMDB_GENRE_LABELS[genre.id] ?? genre.name,
  mediaTypes: [mediaType],
});

interface IGenreBlock {
  list: ISeenaGenre[];
  mediaType: 'movie' | 'tv';
}

const mergeGenres = (blocks: IGenreBlock[]): Genre[] => {
  const unique = new Map<number, Genre>();

  for (const { list, mediaType } of blocks) {
    for (const item of list) {
      const genre = toGenre(item, mediaType);

      if (!Number.isFinite(genre.id)) {
        continue;
      }

      const existing = unique.get(genre.id);

      if (!existing) {
        unique.set(genre.id, genre);
        continue;
      }

      if (existing.mediaTypes && !existing.mediaTypes.includes(mediaType)) {
        existing.mediaTypes.push(mediaType);
      }
    }
  }

  return [...unique.values()];
};

const getYear = (item: ISeenaCatalogItem): string =>
  (item.release_date || item.first_air_date || '').slice(0, 4);

const getGenreNames = (ids?: number[]): string[] =>
  (ids ?? []).map((id) => TMDB_GENRE_LABELS[id]).filter(Boolean);

// TMDB-карточка без media_type: сериал выдаёт first_air_date и не имеет release_date.
const isTvItem = (item: ISeenaCatalogItem): boolean =>
  item.media_type === 'tv' ||
  (item.media_type !== 'movie' &&
    !item.release_date &&
    Boolean(item.first_air_date));

export const getSeenaFilmEntity = (
  item: ISeenaCatalogItem,
): IFilmEntity => {
  const year = getYear(item);
  const isTv = isTvItem(item);
  const rating = item.imdb_rating ?? item.weighted_rating ?? item.vote_average;

  return {
    id: Number(item.id),
    name:
      item.title ||
      item.name ||
      item.original_title ||
      item.original_name ||
      'Без названия',
    description: item.overview || 'Без описания',
    year,
    image: item.poster_url || item.backdrop_url || '',
    rating: typeof rating === 'number' ? rating : '∞',
    countries: Array.isArray(item.countries) ? item.countries : [],
    genres: getGenreNames(item.genre_ids),
    type: isTv ? FILM_TYPE_LABELS.TV_SERIES : FILM_TYPE_LABELS.FILM,
    startYear: year ? Number(year) : undefined,
    endYear: isTv ? null : undefined,
    source: 'seena',
    mediaType: isTv ? 'tv' : 'movie',
  };
};

export interface ISeenaFilmCard extends IFilmEntity {
  similar: IFilmEntity[];
  streams?: ISeenaStreams;
  imdbId?: string;
  originalName?: string;
}

// VK/CDN отдаёт одну сетку качеств в одном ответе. Ссылки привязаны к IP
// и живут ограниченное время, поэтому резолвим их при каждом выборе источника.
// Высота кадра в пикселях. Два ключа (2K и QHD) у VK/CDN отдают 1440p.
const VK_QUALITIES = [
  { key: 'mpeg4kUrl', label: '2160' },
  { key: 'mpeg2kUrl', label: '1440' },
  { key: 'mpegQhdUrl', label: '1440' },
  { key: 'mpegFullHdUrl', label: '1080' },
  { key: 'mpegHighUrl', label: '720' },
  { key: 'mpegMediumUrl', label: '480' },
  { key: 'mpegLowUrl', label: '360' },
  { key: 'mpegLowestUrl', label: '240' },
  { key: 'mpegTinyUrl', label: '144' },
] as const;

export interface ISeenaVkSource {
  quality: string;
  url: string;
}

const getPlaybackKind = (url: string): SeenaPlaybackKind =>
  /\.m3u8(\?|$)/i.test(url) ? 'hls' : 'mp4';

const collectSeasons = (raw: ISeenaCard): ISeenaSeason[] => {
  interface IEpisodeAcc {
    seasonNumber: number;
    seasonLabel?: string;
    episodeNumber: number;
    episodeLabel?: string;
    title?: string | null;
    sources: ISeenaEpisodeSource[];
  }

  const episodes = new Map<string, IEpisodeAcc>();

  const addBlock = (
    block: ISeenaStreamBlock | undefined,
    source: 'veoveo' | 'hdvb' | 'vk',
  ) => {
    for (const season of block?.seasons ?? []) {
      const seasonNumber = Number(season.seasonNumber ?? 0);

      for (const episode of season.episodes ?? []) {
        const episodeNumber = Number(episode.episodeNumber ?? 0);
        const key = `${seasonNumber}-${episodeNumber}`;

        let acc = episodes.get(key);
        if (!acc) {
          acc = {
            seasonNumber,
            seasonLabel: season.label,
            episodeNumber,
            episodeLabel: episode.label,
            title: episode.title,
            sources: [],
          };
          episodes.set(key, acc);
        }

        for (const voice of episode.voices ?? []) {
          if (source === 'veoveo' && voice.filepath) {
            acc.sources.push({
              source,
              label: voice.label || 'Без озвучки',
              kind: getPlaybackKind(voice.filepath),
              url: voice.filepath,
            });
          }

          if (source === 'hdvb' && voice.iframe) {
            acc.sources.push({
              source,
              label: voice.label || 'HDVB',
              kind: 'iframe',
              url: voice.iframe,
            });
          }

          if (source === 'vk' && voice.vkId) {
            acc.sources.push({
              source,
              label: voice.label || 'VK',
              kind: 'mp4',
              vkId: voice.vkId,
            });
          }
        }
      }
    }
  };

  addBlock(raw.stream_lists_veoveo, 'veoveo');
  addBlock(raw.stream_lists, 'vk');
  addBlock(raw.stream_lists_hdvb, 'hdvb');

  const seasons = new Map<number, ISeenaSeason>();

  for (const acc of episodes.values()) {
    let season = seasons.get(acc.seasonNumber);
    if (!season) {
      season = {
        number: acc.seasonNumber,
        label: acc.seasonLabel || `Сезон ${acc.seasonNumber}`,
        episodes: [],
      };
      seasons.set(acc.seasonNumber, season);
    }

    season.episodes.push({
      season: acc.seasonNumber,
      episode: acc.episodeNumber,
      title:
        acc.title ||
        acc.episodeLabel ||
        `Серия ${acc.episodeNumber}`,
      sources: acc.sources,
    });
  }

  return [...seasons.values()]
    .sort((a, b) => a.number - b.number)
    .map((season) => ({
      ...season,
      episodes: season.episodes.sort((a, b) => a.episode - b.episode),
    }));
};

const collectStreams = (
  raw: ISeenaCard,
): ISeenaStreams | undefined => {
  const streams: ISeenaStream[] = [];

  for (const voice of raw.stream_lists_veoveo?.movieVoices ?? []) {
    if (voice.filepath) {
      streams.push({
        source: 'veoveo',
        label: voice.label || 'Veoveo',
        kind: getPlaybackKind(voice.filepath),
        url: voice.filepath,
      });
    }
  }

  for (const voice of raw.stream_lists?.movieVoices ?? []) {
    if (voice.vkId) {
      streams.push({
        source: 'vk',
        label: voice.label || 'VK',
        kind: 'mp4',
        vkId: voice.vkId,
      });
    }
  }

  for (const voice of raw.stream_lists_hdvb?.movieVoices ?? []) {
    if (voice.iframe) {
      streams.push({
        source: 'hdvb',
        label: voice.label || 'HDVB',
        kind: 'iframe',
        url: voice.iframe,
      });
    }
  }

  const isSeries = Boolean(
    raw.stream_lists?.isSeries ||
      raw.stream_lists_veoveo?.isSeries ||
      raw.stream_lists_hdvb?.isSeries,
  );
  const seasons = collectSeasons(raw);

  if (!streams.length && !seasons.length) {
    return undefined;
  }

  return {
    isSeries,
    streams,
    ...(seasons.length ? { seasons } : {}),
  };
};

const fetchCard = async (
  id: number,
  type?: 'movie' | 'tv',
): Promise<ISeenaCard> => {
  if (type) {
    return request<ISeenaCard>(`${base}/movie/${id}?type=${type}`);
  }

  try {
    return await request<ISeenaCard>(`${base}/movie/${id}?type=movie`);
  } catch {
    return request<ISeenaCard>(`${base}/movie/${id}?type=tv`);
  }
};

const toSeenaFilmCard = (
  raw: ISeenaCard,
  type?: 'movie' | 'tv',
): ISeenaFilmCard => {
  const kp = Number(raw.debug?.kinopoisk_id);
  const streams = collectStreams(raw);

  return {
    ...getSeenaFilmEntity(raw),
    mediaType: isTvItem(raw) || type === 'tv' ? 'tv' : 'movie',
    ...(Number.isInteger(kp) && kp > 0 ? { kinopoiskId: kp } : {}),
    ...(raw.imdb_id ? { imdbId: raw.imdb_id } : {}),
    ...(raw.original_title || raw.original_name
      ? { originalName: raw.original_title || raw.original_name }
      : {}),
    similar: (raw.similar ?? []).map(getSeenaFilmEntity),
    ...(streams ? { streams } : {}),
  };
};

const fetchEpisodeNames = async (
  id: number,
): Promise<Record<string, Record<string, string>> | null> => {
  try {
    const data = await request<ISeenaEpisodeNames>(
      `${base}/tv/${id}/episode-names`,
    );
    return data.seasons ?? null;
  } catch {
    return null;
  }
};

const applyEpisodeNames = (
  streams: ISeenaStreams,
  names: Record<string, Record<string, string>>,
) => {
  for (const season of streams.seasons ?? []) {
    const seasonNames = names[String(season.number)];
    if (!seasonNames) continue;

    for (const episode of season.episodes) {
      const title = seasonNames[String(episode.episode)];
      if (title) {
        episode.title = `${episode.episode}. ${title}`;
      }
    }
  }
};

export const seenaApi = {
  async getGenres(): Promise<Genre[]> {
    const data = await request<ISeenaMetadata>(`${base}/catalog/metadata`);

    return mergeGenres([
      { list: data.genres?.movie ?? [], mediaType: 'movie' },
      { list: data.genres?.tv ?? [], mediaType: 'tv' },
    ]);
  },

  async searchFilms({
    query,
    genreId,
    page = 1,
  }: {
    query: string;
    genreId: number | null;
    page?: number;
  }): Promise<{ items: IFilmEntity[]; totalPages: number }> {
    const safePage = Math.max(1, Math.trunc(page) || 1);
    const offset = (safePage - 1) * SEARCH_PAGE_SIZE;

    // Поиск по тексту: /search не умеет фильтровать по жанру.
    if (query) {
      const url = new URL(`${base}/search`);
      url.searchParams.set('q', query);
      url.searchParams.set('limit', String(SEARCH_PAGE_SIZE));
      url.searchParams.set('offset', String(offset));

      const data = await request<ISeenaCatalogResponse>(url.toString());
      const hasMore = Boolean(data.has_more);

      return {
        items: (data.data ?? []).map(getSeenaFilmEntity),
        // Для /search count — размер выдачи, а не общее число. Поэтому
        // страницы наращиваются по мере появления has_more.
        totalPages: safePage + (hasMore ? 1 : 0),
      };
    }

    // Только жанр: используем каталог с фильтром genre_ids.
    if (genreId) {
      const url = new URL(`${base}/catalog/all_movies`);
      url.searchParams.set('genre_ids', String(genreId));
      url.searchParams.set('limit', String(SEARCH_PAGE_SIZE));
      url.searchParams.set('offset', String(offset));
      url.searchParams.set('sort', 'popularity');

      const data = await request<ISeenaCatalogResponse>(url.toString());
      const total = Number(data.count ?? 0);
      const totalPages = Math.min(
        Math.max(Math.ceil(total / SEARCH_PAGE_SIZE), 1),
        MAX_PAGES,
      );

      return {
        items: (data.data ?? []).map(getSeenaFilmEntity),
        totalPages,
      };
    }

    return { items: [], totalPages: 0 };
  },

  async getFilmInfo(
    id: number,
    type?: 'movie' | 'tv',
  ): Promise<ISeenaFilmCard> {
    const raw = await fetchCard(id, type);
    const card = toSeenaFilmCard(raw, type);

    if (
      card.streams?.seasons?.length &&
      (raw.media_type === 'tv' || type === 'tv')
    ) {
      const names = await fetchEpisodeNames(id);
      if (names) {
        applyEpisodeNames(card.streams, names);
      }
    }

    return card;
  },

  async getVkSources(vkId: string): Promise<ISeenaVkSource[]> {
    const data = await request<ISeenaVkResponse>(
      `${base}/streams/vk?vkId=${encodeURIComponent(vkId)}`,
    );
    const sources = data.sources ?? {};

    return VK_QUALITIES.flatMap(({ key, label }) => {
      const url = sources[key];
      return url ? [{ quality: label, url }] : [];
    });
  },

  async getCollections(
    page = 1,
    params: ISeenaCollectionsParams = {},
  ): Promise<{ items: IFilmEntity[]; total: number; totalPages: number }> {
    const safePage = Math.max(1, Math.trunc(page) || 1);
    const url = new URL(`${base}/catalog/${params.catalog ?? 'all_movies'}`);
    url.searchParams.set('limit', String(PAGE_SIZE));
    url.searchParams.set('offset', String((safePage - 1) * PAGE_SIZE));
    url.searchParams.set('sort', params.sort ?? 'popularity');

    if (params.genreId) {
      url.searchParams.set('genre_ids', String(params.genreId));
    }

    const data = await request<ISeenaCatalogResponse>(url.toString());
    const total = Number(data.count ?? 0);
    const totalPages = Math.min(
      Math.max(Math.ceil(total / PAGE_SIZE), 1),
      MAX_PAGES,
    );

    return {
      items: (data.data ?? []).map(getSeenaFilmEntity),
      total,
      totalPages,
    };
  },
};
