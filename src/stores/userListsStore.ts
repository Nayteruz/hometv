import { defineStore } from 'pinia';
import { useAuthStore } from './authStore';
import {
  addFirstAndExcludeCopy,
  filmForStorage,
  getFilmEntityList,
  removeData,
  safeUpdateUserData,
} from './utils';
import type { IFilmIdentity } from './utils';
import type { IFilmEntity } from '@/types';
import type {
  ISearchListItem,
  IInitializedUserData,
  AppUser,
  IUserListsStoreState,
} from './types';

// Списки, в которых лежат карточки фильмов.
export const CARD_LIST_NAMES = [
  'favorites',
  'watchingList',
  'watchList',
  'waitingList',
] as const;

export type CardListName = (typeof CARD_LIST_NAMES)[number];

const LAST_VIEWS_LIMIT = 40;
const LAST_SEARCH_LIMIT = 30;
const SKIPPED_LIMIT = 100;

export const useUserListsStore = defineStore('userListsStore', {
  state: (): IUserListsStoreState => ({
    favorites: [],
    lastSearchList: [],
    lastViews: [],
    watchingList: [],
    watchList: [],
    waitingList: [],
    skippedIds: new Set(),
  }),

  getters: {
    user(): AppUser | null {
      return useAuthStore().firebaseUser as AppUser | null;
    },
  },

  actions: {
    hydrate(data: IInitializedUserData) {
      this.favorites = data.favorites;
      this.watchingList = data.watchingList;
      this.watchList = data.watchList;
      this.waitingList = data.waitingList;
      this.lastSearchList = data.lastSearchList;
      this.lastViews = data.lastViews;
      this.skippedIds = data.skippedIds;
    },

    reset() {
      this.favorites = [];
      this.watchingList = [];
      this.watchList = [];
      this.waitingList = [];
      this.lastSearchList = [];
      this.lastViews = [];
      this.skippedIds = new Set();
    },

    // --- Карточки: избранное, смотрю, буду смотреть, жду продолжения ---
    async addToList(listName: CardListName, itemFilm: IFilmEntity) {
      if (!this.user || !itemFilm) return;
      try {
        const updated = await safeUpdateUserData(
          listName,
          (cur: IFilmEntity[]) =>
            addFirstAndExcludeCopy(cur, filmForStorage(itemFilm)),
        );
        if (updated) this[listName] = getFilmEntityList(updated);
      } catch (e) {
        console.warn(`Ошибка добавления в список ${listName}: ${e}`);
      }
    },

    async removeFromList(listName: CardListName, film: IFilmIdentity) {
      if (!this.user || !film) return;
      try {
        const updated = await safeUpdateUserData(
          listName,
          (cur: IFilmEntity[]) => removeData(cur, film),
        );
        if (updated) this[listName] = getFilmEntityList(updated);
      } catch (e) {
        console.warn(`Ошибка удаления из списка ${listName}: ${e}`);
      }
    },

    // --- Last Search ---
    async addLastSearchList(searchValue: string) {
      if (!searchValue || !this.user) return;
      try {
        const updated = await safeUpdateUserData(
          'lastSearchList',
          (cur: ISearchListItem[]) => {
            const filtered = cur.filter(
              (item) => item.value.toLowerCase() !== searchValue.toLowerCase(),
            );
            return [{ id: Date.now(), value: searchValue }, ...filtered].slice(
              0,
              LAST_SEARCH_LIMIT,
            );
          },
        );
        if (updated) this.lastSearchList = updated;
      } catch (e) {
        console.error('Ошибка добавления в поиск: ' + e);
      }
    },

    // --- Last Views ---
    async addLastViews(itemFilm?: IFilmEntity) {
      if (!itemFilm || !this.user) return;
      try {
        const updated = await safeUpdateUserData(
          'lastViews',
          (cur: IFilmEntity[]) =>
            addFirstAndExcludeCopy(cur, filmForStorage(itemFilm)).slice(
              0,
              LAST_VIEWS_LIMIT,
            ),
        );
        if (updated) {
          this.lastViews = getFilmEntityList(updated.slice(0, LAST_VIEWS_LIMIT));
        }
      } catch (e) {
        console.error('Ошибка добавления в последнее просмотренное: ' + e);
      }
    },

    // --- Skipped ---
    async addSkip(itemId: number) {
      if (!this.user || !itemId) return;
      try {
        const updated = await safeUpdateUserData(
          'skippedIds',
          (cur: number[]) => {
            const s = new Set(cur);
            s.add(itemId);
            return Array.from(s).slice(0, SKIPPED_LIMIT);
          },
        );
        if (updated) this.skippedIds = new Set(updated);
      } catch (e) {
        console.error('Ошибка добавления в непросматриваемое: ' + e);
      }
    },

    async removeSkip(itemId: number) {
      if (!this.user || !itemId) return;
      try {
        const updated = await safeUpdateUserData(
          'skippedIds',
          (cur: number[]) => {
            const s = new Set(cur);
            s.delete(itemId);
            return Array.from(s);
          },
        );
        if (updated) this.skippedIds = new Set(updated);
      } catch (e) {
        console.error('Ошибка удаления из непросматриваемого: ' + e);
      }
    },

    isSkipped(itemId: number) {
      return this.skippedIds.has(itemId);
    },
  },
});
