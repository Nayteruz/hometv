import { computed, ref } from 'vue';
import { api } from '@/components/api';
import { useAuthStore } from '@/stores/authStore';
import { useUserListsStore } from '@/stores/userListsStore';
import { hasFilm } from '@/stores/utils';
import type { CardListName } from '@/stores/userListsStore';
import type { IFilmEntity } from '@/types';

interface IListActionOptions {
  list: CardListName;
  /** Текущая карточка: если передана, лишний запрос к API не нужен. */
  film?: () => IFilmEntity | undefined;
  /** ID на случай, когда карточки нет (например, кнопка в карточке каталога). */
  id?: () => number;
}

/**
 * Общая логика кнопок списков: выбран ли фильм, идёт ли запрос, переключение.
 * Одинаково работает для Кинопоиска, Alloha и Seena.
 */
export const useListAction = ({ list, film, id }: IListActionOptions) => {
  const authStore = useAuthStore();
  const filmLists = useUserListsStore();
  const isLoading = ref(false);

  const currentFilm = computed<IFilmEntity | undefined>(() => film?.());
  const currentId = computed(() => id?.() ?? 0);

  const isSelected = computed(() => {
    const entity = currentFilm.value ?? { id: currentId.value };
    return hasFilm(filmLists[list], entity);
  });

  const resolveFilm = async (): Promise<IFilmEntity | null> => {
    if (currentFilm.value) return currentFilm.value;
    if (!currentId.value) return null;

    return api.getFilmInfo(currentId.value);
  };

  const toggle = async () => {
    if (!authStore.firebaseUser) {
      alert('Необходима авторизация');
      return;
    }

    isLoading.value = true;
    try {
      if (isSelected.value) {
        await filmLists.removeFromList(
          list,
          currentFilm.value ?? { id: currentId.value },
        );
        return;
      }

      const entity = await resolveFilm();
      if (entity) await filmLists.addToList(list, entity);
    } finally {
      isLoading.value = false;
    }
  };

  return { isSelected, isLoading, toggle };
};
