import { defineStore } from 'pinia';
import { getApiClient } from '@/components/apiSources';
import type { ApiVersion } from '@/components/apiVersion';
import { DEFAULT_CATALOG_ID } from '@/components/mainCatalogs';
import { useSettingsStore } from './settingsStore';
import type { Genre, IFilmStoreState } from './types';

const LEGACY_GENRES_KEY = 'genres';
// Суффикс схемы: кэш без mediaTypes (до появления табов) больше не читаем.
const genresCacheKey = (version: ApiVersion) => `genres:${version}:media`;

const readGenresCache = (version: ApiVersion): Genre[] | null => {
  try {
    const raw =
      localStorage.getItem(genresCacheKey(version)) ??
      (version === 'v1' ? localStorage.getItem(LEGACY_GENRES_KEY) : null);

    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed) || !parsed.length) {
      return null;
    }

    localStorage.setItem(genresCacheKey(version), raw);
    return parsed as Genre[];
  } catch {
    return null;
  }
};

const writeGenresCache = (version: ApiVersion, genres: Genre[]) => {
  try {
    localStorage.setItem(genresCacheKey(version), JSON.stringify(genres));
  } catch {
    // localStorage может быть недоступен — просто не кэшируем
  }
};

export const useFilmStore = defineStore('filmStore', {
  state: (): IFilmStoreState => ({
    apiKey: import.meta.env.VITE_API_FILM_LIST_KEY,
    apiAloha: import.meta.env.VITE_API_ALOHA_KEY,
    apiHDBV: import.meta.env.VITE_API_HDTV_KEY,
    apiVeoVeo: import.meta.env.VITE_API_VEOVEO,
    apiColl: import.meta.env.VITE_API_COLL,
    apiVideoSeed: import.meta.env.VITE_API_VIDEOSEED,
    apiKodi: import.meta.env.VITE_API_KODI,
    pageNum: 1,
    limit: 20,
    genreId: null,
    genres: [],
    genresVersion: null,
    mainCatalog: DEFAULT_CATALOG_ID,
    searchInputText: '',
    filmPageId: 0,
    currentFocusIndex: -1,
    films: [],
    focusIds: {},
    isShowLastSearchList: false,
  }),
  getters: {
    selectedGenreName(state): string {
      const selectedGenre = state.genres.find((g) => g.id === state.genreId);
      return selectedGenre ? selectedGenre.genre : '';
    },

    searchHeading(): string {
      if (this.searchInputText && this.genreId) {
        return `Поиск по слову "${this.searchInputText}", жанр "${this.selectedGenreName}"`;
      } else if (this.searchInputText && !this.genreId) {
        return `Поиск по слову "${this.searchInputText}"`;
      } else if (this.genreId && !this.searchInputText) {
        return `Поиск по жанру "${this.selectedGenreName}"`;
      } else {
        return 'Ничего не указано для поиска';
      }
    },
    searchQuery() {
      let qr: { q?: string; genres?: number } = {};
      if (this.searchInputText) {
        qr.q = this.searchInputText;
      }
      if (this.genreId) {
        qr.genres = this.genreId;
      }
      return qr;
    },
  },
  actions: {
    setGenreId(genreId: number | null) {
      this.genreId = genreId;
    },
    setFilmPageId(id: number) {
      this.filmPageId = id;
    },
    setShowLastSearchList(value: boolean) {
      this.isShowLastSearchList = value;
    },
    async getGenreList() {
      const version = useSettingsStore().apiVersion;

      if (this.genres.length && this.genresVersion === version) {
        return this.genres;
      }

      const cached = readGenresCache(version);
      if (cached) {
        this.genres = cached;
        this.genresVersion = version;
        return this.genres;
      }

      try {
        const genres = await getApiClient(version).getGenres();
        this.genres = genres;
        this.genresVersion = version;
        writeGenresCache(version, genres);
        return this.genres;
      } catch (error) {
        console.error('Error loading genres', error);
        this.genres = [];
        this.genresVersion = version;
        return [];
      }
    },
    setCurrentFocus(index: number) {
      this.currentFocusIndex = index;
    },
    setMountedCurrentFocus(href: string) {
      this.setCurrentFocus(this.focusIds?.[href] || 0);
    },
    setSearchInputText(value: string) {
      this.searchInputText = value;
    },
    resetFilters() {
      this.pageNum = 1;
      this.genreId = null;
    },
  },
});
