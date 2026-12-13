import { GENRES_IGNORED } from '@/plugins/firebaseActions';
import type { IFilmEntity, IFilmRaw, IFilmRawList } from '@/types';
import type {
  Genre,
  IFirebaseUserData,
  IInitializedUserData,
} from './types';
import { FILM_TYPE_LABELS } from './const';
import { firebaseDb } from '@/plugins';
import { userDataGet } from '@/plugins/firebaseActions';
import { updateDoc, doc } from 'firebase/firestore';
import { useAuthStore } from '@/stores/authStore';

// Маркер карточки, пришедшей из источника v2 (Seena / TMDB).
export const SEENA_SOURCE = 'seena';

// Минимум полей, по которым карточка опознаётся в списках пользователя.
export interface IFilmIdentity {
  id: number | string;
  source?: IFilmEntity['source'];
  mediaType?: IFilmEntity['mediaType'];
  allohaToken?: string;
}

const isAllohaRaw = (film: IFilmIdentity) =>
  film?.source === 'alloha' || typeof film?.allohaToken === 'string';

const allohaRawKey = (film: IFilmIdentity) =>
  String(film?.allohaToken || film?.id || '');

// Кинопоиск, Seena (TMDB) и Alloha используют разные пространства ID,
// поэтому источник и тип карточки входят в ключ: иначе ID совпадут.
export const getFilmIdentity = (film: IFilmIdentity): string => {
  if (isAllohaRaw(film)) {
    return `alloha:${allohaRawKey(film)}`;
  }

  if (film?.source === SEENA_SOURCE) {
    return `seena:${film.mediaType ?? 'movie'}:${film.id}`;
  }

  return `kp:${film?.id ?? ''}`;
};

export const sameListFilm = (film: IFilmIdentity, item: IFilmIdentity) =>
  getFilmIdentity(film) === getFilmIdentity(item);

export const hasFilm = (list: IFilmEntity[], film: IFilmIdentity): boolean => {
  if (!Array.isArray(list) || list.length === 0) return false;

  const key = getFilmIdentity(film);
  return list.some((item) => getFilmIdentity(item) === key);
};

// Лёгкая копия карточки для Firestore: без сезонов/похожих и undefined-полей.
export const filmForStorage = (film: IFilmEntity): IFilmEntity => {
  const stored: IFilmEntity = {
    id: film.id,
    name: film.name,
    description: film.description,
    year: film.year,
    image: film.image,
    rating: film.rating,
    countries: film.countries,
    genres: film.genres,
    type: film.type,
    kinopoiskId: film.kinopoiskId,
    filmId: film.filmId,
    startYear: film.startYear,
    endYear: film.endYear,
    allohaToken: film.allohaToken,
    source: film.source,
    mediaType: film.mediaType,
    iframe: film.iframe,
  };

  return Object.fromEntries(
    Object.entries(stored).filter(([, value]) => value !== undefined),
  ) as IFilmEntity;
};

export const addFirstAndExcludeCopy = (list: IFilmRawList, item: IFilmRaw) => {
  const itemWithTime = { ...item, sortTime: Date.now() };
  const excludedList = list.filter((film) => !sameListFilm(film, item));

  return [itemWithTime, ...excludedList];
};

export const removeData = (list: IFilmRawList, item: IFilmIdentity) =>
  list.filter((film) => !sameListFilm(film, item));

const getCountryList = (countries: Record<string, any>[]): string[] => {
  return countries.map((country) => country?.country || country || '');
};

const getName = (filmRaw: IFilmRaw): string => {
  return (
    filmRaw.name ||
    filmRaw.nameRu ||
    filmRaw.nameEn ||
    filmRaw.nameOriginal ||
    filmRaw?.name ||
    'Без названия'
  );
};

const getGenreList = (genres: Record<string, any>[]): string[] => {
  return genres.map((genre) => genre?.genre || genre || '');
};

export const getFilmRating = (filmRaw: IFilmRaw): string => {
  const rating =
    filmRaw?.rating ||
    filmRaw?.ratingKinopoisk ||
    filmRaw?.ratingImdb ||
    filmRaw?.rating;

  if (!rating) {
    return '∞';
  }

  if (typeof rating === 'number') {
    return rating.toFixed(1);
  }

  return rating;
};

const allohaText = (value: unknown): string =>
  value == null || value === '' ? '' : String(value);

const allohaIframe = (value: unknown): string => {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  if (/^https?:\/\//i.test(url) || url.startsWith('//')) return url;
  return '';
};

const allohaList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => allohaText(item)).filter(Boolean);
  }
  if (typeof value !== 'string') return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const ALLOHA_TYPES: Record<string, string> = {
  movie: 'FILM',
  film: 'FILM',
  serial: 'TV_SERIES',
  series: 'TV_SERIES',
  'tv-series': 'TV_SERIES',
  anime: 'FILM',
  'anime-serial': 'TV_SERIES',
  cartoon: 'FILM',
  'cartoon-serial': 'TV_SERIES',
  'tv-show': 'TV_SHOW',
  show: 'TV_SHOW',
};

export const getAllohaFilmEntity = (filmRaw: IFilmRaw): IFilmEntity | null => {
  const token = typeof filmRaw.token === 'string' ? filmRaw.token.trim() : '';
  if (!token) return null;

  const name =
    allohaText(filmRaw.name) ||
    allohaText(filmRaw.original_name) ||
    allohaText(filmRaw.alternative_name);
  const poster = typeof filmRaw.poster === 'string' ? filmRaw.poster : '';
  const iframe = allohaIframe(filmRaw.iframe);
  const kp = Number(filmRaw.ids?.kp);
  const hasKp = Number.isInteger(kp) && kp > 0;
  const ratingKp = filmRaw.rating?.kp;
  const slug =
    typeof filmRaw.category?.slug === 'string' ? filmRaw.category.slug : '';

  return {
    ...getFilmEntity({
      name,
      year: filmRaw.year ? String(filmRaw.year) : '',
      posterUrl: poster,
      rating: typeof ratingKp === 'number' ? ratingKp : undefined,
      type: ALLOHA_TYPES[slug] || '',
      countries: allohaList(filmRaw.country),
      genres: allohaList(filmRaw.genre),
    }),
    id: token,
    kinopoiskId: hasKp ? kp : undefined,
    allohaToken: token,
    source: 'alloha',
    iframe: iframe || undefined,
  };
};

export const getFilmType = (type: string) => {
  switch (type) {
    case 'FILM':
      return FILM_TYPE_LABELS.FILM;
    case 'TV_SERIES':
      return FILM_TYPE_LABELS.TV_SERIES;
    case 'MINI_SERIES':
      return FILM_TYPE_LABELS.MINI_SERIES;
    case 'TV_SHOW':
      return FILM_TYPE_LABELS.TV_SHOW;
    default:
      return type;
  }
};

export const getFilmEntity = (filmRaw: IFilmRaw): IFilmEntity => {
  const allohaToken =
    typeof filmRaw.allohaToken === 'string' ? filmRaw.allohaToken.trim() : '';
  const isAlloha = filmRaw.source === 'alloha' && allohaToken.length > 0;
  const isSeena = filmRaw.source === SEENA_SOURCE;
  const entity: IFilmEntity = {
    id: isAlloha
      ? allohaToken
      : Number(
          isSeena
            ? filmRaw.id
            : filmRaw.kinopoiskId || filmRaw.filmId || filmRaw.id,
        ),
    name: getName(filmRaw),
    description: filmRaw?.description || 'Без описания',
    year: filmRaw?.year || '',
    image: filmRaw.posterUrlPreview || filmRaw.posterUrl || filmRaw.image || '',
    rating: getFilmRating(filmRaw),
    countries: getCountryList(filmRaw?.countries || []),
    genres: getGenreList(filmRaw?.genres || []),
    type: getFilmType(filmRaw.type),
    startYear: filmRaw.startYear,
    endYear: filmRaw.endYear,
  };

  if (isAlloha) {
    const kp = Number(filmRaw.kinopoiskId);
    const iframe = typeof filmRaw.iframe === 'string' ? filmRaw.iframe : '';

    return {
      ...entity,
      ...(Number.isInteger(kp) && kp > 0 ? { kinopoiskId: kp } : {}),
      allohaToken,
      source: 'alloha',
      ...(iframe ? { iframe } : {}),
    };
  }

  if (isSeena) {
    const kp = Number(filmRaw.kinopoiskId);

    return {
      ...entity,
      source: SEENA_SOURCE,
      mediaType: filmRaw.mediaType === 'tv' ? 'tv' : 'movie',
      ...(Number.isInteger(kp) && kp > 0 ? { kinopoiskId: kp } : {}),
    };
  }

  return entity;
};

export const getFilmEntityList = (filmRawList: Record<string, any>[]) => {
  return filmRawList.map(getFilmEntity);
};

export const filterGenres = (list: Genre[]): Genre[] => {
  if (!list?.length) return [];

  return list.filter((x) => !GENRES_IGNORED.includes(x.genre));
};

export const initUserData = (data: IFirebaseUserData | null | undefined) => {
  const defaultData: IInitializedUserData = {
    name: '',
    email: '',
    apiKey: '',
    favorites: [],
    watchingList: [],
    watchList: [],
    waitingList: [],
    lastSearchList: [],
    lastViews: [],
    skippedIds: new Set<number>(),
    watchProgress: {},
  };

  if (!data) {
    return defaultData;
  }

  const sortByTime = (a: IFilmEntity, b: IFilmEntity) =>
    (b?.sortTime ?? 0) - (a?.sortTime ?? 0);

  const favorites = getFilmEntityList(data.favorites ?? []).sort(sortByTime);
  const watchingList = getFilmEntityList(data.watchingList ?? []).sort(
    sortByTime
  );
  const watchList = getFilmEntityList(data.watchList ?? []).sort(sortByTime);
  const waitingList = getFilmEntityList(data.waitingList ?? []).sort(
    sortByTime
  );
  const lastViews = getFilmEntityList(data.lastViews ?? [])
    .sort(sortByTime)
    .slice(0, 40);

  return {
    name: data.name || defaultData.name,
    email: data.email || defaultData.email,
    // TODO потом удалить api_key
    apiKey: data.api_key || data.apiKey || defaultData.apiKey,
    favorites,
    watchingList,
    watchList,
    waitingList,
    lastSearchList: (data.lastSearchList || []).slice(0, 30),
    lastViews,
    skippedIds: new Set<number>((data.skippedIds || []).slice(0, 100)),
    watchProgress: data.watchProgress || {},
  };
};

export async function safeUpdateUserData(
  fieldName: string,
  updateCallback: Function
) {
  const authStore = useAuthStore();

  if (!authStore.firebaseUser) {
    console.warn('Необходимо авторизоваться');
    return null;
  }

  try {
    const userData = await userDataGet(authStore.firebaseUser.uid);
    const currentData = userData?.[fieldName] || [];
    const updatedData = updateCallback(currentData);

    const docRef = doc(firebaseDb, 'users', authStore.firebaseUser.uid);
    await updateDoc(docRef, { [fieldName]: updatedData });

    return updatedData;
  } catch (e) {
    console.error(`Ошибка обновления ${fieldName}:`, e);
    throw e;
  }
}
