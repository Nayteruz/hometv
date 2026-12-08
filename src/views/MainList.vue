<template>
  <h1 v-title>{{ pageHeading }}</h1>
  <MainCatalogTabs
    v-if="isV2"
    v-model="filmStore.mainCatalog"
    v-model:sort="activeSort"
  />
  <PaginationList :total="totalPages" />
  <FilmList :items="films" :showPreload="isFetching" :isRating="true" />
  <PaginationList :total="totalPages" />
  <div
    v-if="hasNextPage"
    v-intersection="{ getMoreFilms }"
    class="observer"
  ></div>
</template>

<script setup lang="ts">
  import { computed, inject, ref, watch, onBeforeUnmount } from 'vue';
  import { useRouter } from 'vue-router';
  import { useInfiniteQuery } from '@tanstack/vue-query';
  import { useFilmStore } from '@/stores/filmStore';
  import { useSettingsStore } from '@/stores/settingsStore';
  import FilmList from '@/components/FilmList.vue';
  import PaginationList from '@/components/PaginationList.vue';
  import MainCatalogTabs from '@/components/MainCatalogTabs.vue';
  import { pagesTitle } from '@/components/const';
  import { getApiClient } from '@/components/apiSources';
  import {
    DEFAULT_COLLECTIONS_SORT,
    MAIN_CATALOG_TABS,
    type CollectionsSort,
  } from '@/components/mainCatalogs';

  const filmStore = useFilmStore();
  const settingsStore = useSettingsStore();
  const emitter = inject('emitter') as any;
  const router = useRouter();
  const apiVersion = computed(() => settingsStore.apiVersion);
  const isV2 = computed(() => apiVersion.value === 'v2');

  const activeSort = ref<CollectionsSort>(DEFAULT_COLLECTIONS_SORT);

  // Жанр фильтрует витрину только у v2: у Кинопоиска выбор жанра
  // по-прежнему уводит на страницу поиска.
  const activeGenreId = computed(() => (isV2.value ? filmStore.genreId : null));

  const pageHeading = computed(() => {
    if (!isV2.value) {
      return pagesTitle.MAIN;
    }

    const tab = MAIN_CATALOG_TABS.find(
      (item) => item.id === filmStore.mainCatalog,
    );
    const label = tab?.label ?? pagesTitle.MAIN;
    const genre = filmStore.selectedGenreName;

    return genre ? `${label} — ${genre}` : label;
  });

  const { data, isFetching, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: computed(() => [
      'collections',
      apiVersion.value,
      filmStore.mainCatalog,
      activeSort.value,
      activeGenreId.value,
    ]),
    queryFn: ({ pageParam = 1 }) =>
      getApiClient(apiVersion.value).getCollections(pageParam, {
        catalog: filmStore.mainCatalog,
        sort: activeSort.value,
        genreId: activeGenreId.value,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const nextPage = allPages.length + 1;
      return nextPage <= lastPage.totalPages ? nextPage : undefined;
    },
    initialPageParam: 1,
  });

  // Плоский список из всех накопленных страниц
  const films = computed(
    () => data.value?.pages.flatMap((page) => page.items) ?? [],
  );

  const totalPages = computed(() => data.value?.pages[0]?.totalPages ?? 0);

  // Инфинит-скролл
  function getMoreFilms() {
    if (hasNextPage.value && !isFetching.value) {
      fetchNextPage();
    }
  }

  const isNavigating = ref(false);

  // Клик по пагинации — переходим на конкретную страницу
  // useInfiniteQuery накапливает до нужной страницы
  async function setNextPage() {
    if (isNavigating.value || isFetching.value) return;
    isNavigating.value = true;
    emitter.emit('isLoading', true);
    try {
      const targetPage = filmStore.pageNum;
      const loadedPages = data.value?.pages.length ?? 0;
      for (let i = loadedPages; i < targetPage; i++) {
        await fetchNextPage();
      }
    } finally {
      emitter.emit('isLoading', false);
      isNavigating.value = false;
    }
  }

  emitter.on('clickPage', setNextPage);

  onBeforeUnmount(() => {
    emitter.off('clickPage', setNextPage);
  });

  // Смена таба или сортировки — новая выборка с первой страницы.
  // Жанр сбрасываем при смене таба: наборы жанров у каталогов разные.
  watch(
    () => filmStore.mainCatalog,
    () => {
      filmStore.pageNum = 1;
      filmStore.genreId = null;
      filmStore.currentFocusIndex = -1;
    },
  );

  watch(activeSort, () => {
    filmStore.pageNum = 1;
    filmStore.currentFocusIndex = -1;
  });

  watch(
    () => filmStore.genreId,
    () => {
      filmStore.pageNum = 1;
      filmStore.currentFocusIndex = -1;
    },
  );

  // Синхронизируем стор
  watch(films, (val) => {
    filmStore.films = val;
  });

  watch(
    () => router.currentRoute.value.fullPath,
    () => {
      filmStore.films = films.value;
    },
  );
</script>

<style scoped lang="scss">
  h1 {
    color: #fff;
    font-size: 28px;
    text-align: center;
    margin: 20px 0;
  }
</style>
