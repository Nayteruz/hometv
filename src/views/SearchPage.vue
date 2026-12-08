<template>
  <h1 v-title>{{ pageTitle }}</h1>
  <AlternativeSearch />
  <PaginationList :total="totalPages" @clickPage="getListFilms" />
  <FilmList :items="films" :showPreload="showPreload" />
  <PaginationList :total="totalPages" @clickPage="getListFilms" />
  <div
    v-if="filmStore.pageNum < totalPages"
    v-intersection="{ getMoreFilms }"
    ref="observer"
    class="observer"
  ></div>
</template>

<script setup lang="ts">
  import {
    computed,
    onMounted,
    ref,
    inject,
    onBeforeUnmount,
  } from 'vue';
  import { useFilmStore } from '@/stores/filmStore';
  import { useSettingsStore } from '@/stores/settingsStore';
  import { useRoute } from 'vue-router';
  import FilmList from '@/components/FilmList.vue';
  import PaginationList from '@/components/PaginationList.vue';
  import AlternativeSearch from '@/components/AlternativeSearch.vue';
  import { getApiClient } from '@/components/apiSources';
  import type { IFilmEntity } from '@/types';

  const route = useRoute();
  const films = ref<IFilmEntity[]>([]);
  const emitter = inject('emitter') as any;
  const filmStore = useFilmStore();
  const settingsStore = useSettingsStore();
  const totalPages = ref(0);
  const showPreload = ref(false);
  const apiVersion = computed(() => settingsStore.apiVersion);
  const pageTitle = computed(() =>
    apiVersion.value === 'v2' && filmStore.searchInputText
      ? `Поиск по слову "${filmStore.searchInputText}"`
      : filmStore.searchHeading,
  );

  const getRequest = async (page: number) =>
    getApiClient(apiVersion.value).searchFilms({
      query: filmStore.searchInputText,
      genreId: filmStore.genreId,
      page,
    });

  const getListFilms = async (more: boolean = false, page: number) => {
    filmStore.pageNum = page || filmStore.pageNum;

    if (!filmStore.genreId && !filmStore.searchInputText && !more) {
      return;
    }

    showPreload.value = true;
    try {
      const response = await getRequest(filmStore.pageNum);

      if (!more && filmStore.pageNum === 1) {
        totalPages.value = 0;
      }
      totalPages.value = Math.max(
        totalPages.value,
        Number(response?.totalPages || 0),
      );

      if (more) {
        films.value = [...films.value, ...(response?.items || [])];
      } else {
        films.value = response?.items || [];
      }
    } catch (error) {
      console.error('Error load films', error);
      if (!more) films.value = [];
    } finally {
      showPreload.value = false;
    }
  };

  const getMoreFilms = () => {
    getListFilms(true, filmStore.pageNum + 1);
  };

  const setNextPage = () => {
    getListFilms(false, filmStore.pageNum);
  };

  emitter.on('clickPage', setNextPage);

  onBeforeUnmount(() => {
    emitter.off('clickPage', setNextPage);
  });

  onMounted(async () => {
    filmStore.setSearchInputText(String(route.query.q || ''));
    filmStore.setGenreId(Number(route.query.genres));
    await getListFilms(false, 1);
  });
</script>
