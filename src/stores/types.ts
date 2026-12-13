import type { IFilmEntity } from '@/types';
import type { ApiVersion } from '@/components/apiVersion';
import type { SeenaCatalogId } from '@/components/mainCatalogs';
import { getAuth, type User as FirebaseUser } from 'firebase/auth';

export interface AppUser extends FirebaseUser {
  name?: string;
  email: string | null;
}

export interface IUserProfile {
  name: string;
  email: string;
  apiKey: string;
}

export interface IAuthStoreState {
  firebaseUser: AppUser | null;
  profile: IUserProfile;
  auth: ReturnType<typeof getAuth>;
  errorMessage: string;
}

export interface Genre {
  id: number;
  genre: string;
  // Источник v2 отдаёт отдельные наборы для фильмов и сериалов;
  // у Кинопоиска (v1) тип не заполняется.
  mediaTypes?: Array<'movie' | 'tv'>;
}

interface FocusIds {
  [href: string]: number;
}

export interface ISearchListItem {
  id: number;
  value: string;
}

/** Прогресс просмотра сериала: последняя серия и все просмотренные. */
export interface IWatchProgress {
  season: number;
  episode: number;
  /** Время последнего выбора серии — для TTL и сортировки. */
  updatedAt: number;
  /** Просмотренные серии по сезонам: { "1": [1, 2, 3] }. */
  watched: Record<string, number[]>;
}

export type IWatchProgressMap = Record<string, IWatchProgress>;

export interface IFiltersData {
  genres: Genre[];
}

export interface IAuthData {
  email: string;
  password: string;
}

export interface ICreateAuthData extends IAuthData {
  userName?: string;
  apiKey?: string;
}

export interface IEditAuthData {
  userName: string;
  apiKey: string;
}

export interface IFilmStoreState {
  apiKey: string;
  apiAloha: string;
  apiHDBV: string;
  apiVeoVeo: string;
  apiColl: string;
  apiVideoSeed: string;
  apiKodi: string;
  pageNum: number;
  limit: number;
  genreId: number | null;
  genres: Genre[];
  genresVersion: ApiVersion | null;
  mainCatalog: SeenaCatalogId;
  searchInputText: string;
  filmPageId: number;
  currentFocusIndex: number;
  films: IFilmEntity[];
  focusIds: FocusIds;
  isShowLastSearchList: boolean;
}

export interface IFirebaseUserData {
  name?: string;
  email?: string;
  api_key?: string;
  apiKey?: string;
  favorites?: IFilmEntity[];
  watchingList?: IFilmEntity[];
  watchList?: IFilmEntity[];
  waitingList?: IFilmEntity[];
  lastSearchList?: Array<{ id: number; value: string }>;
  lastViews?: IFilmEntity[];
  skippedIds?: number[];
  watchProgress?: IWatchProgressMap;
}

export interface IInitializedUserData {
  name: string;
  email: string;
  apiKey: string;
  favorites: IFilmEntity[];
  watchingList: IFilmEntity[];
  watchList: IFilmEntity[];
  waitingList: IFilmEntity[];
  lastSearchList: Array<{ id: number; value: string }>;
  lastViews: IFilmEntity[];
  skippedIds: Set<number>;
  watchProgress: IWatchProgressMap;
}

export interface IUserListsStoreState {
  favorites: IFilmEntity[];
  lastSearchList: ISearchListItem[];
  lastViews: IFilmEntity[];
  watchingList: IFilmEntity[];
  watchList: IFilmEntity[];
  waitingList: IFilmEntity[];
  skippedIds: Set<number>;
}
