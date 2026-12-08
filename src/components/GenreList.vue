<template>
  <div class="genres-wrap">
    <ul class="genres">
      <li
        :class="{ active: isActive(genre.id) }"
        v-for="genre in visibleGenres"
        :key="genre.id"
      >
        <span @click="setGenre(genre.id)">
          {{ genre.genre }}
        </span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
  import { useFilmStore } from '@/stores/filmStore';
  import { useSettingsStore } from '@/stores/settingsStore';
  import { computed, onMounted, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { ROUTER_PAGES } from '@/components/const';
  import { getCatalogMediaType } from '@/components/mainCatalogs';

  const route = useRoute();
  const router = useRouter();
  const filmStore = useFilmStore();
  const settingsStore = useSettingsStore();

  // На главной v2 жанр фильтрует витрину на месте, без перехода.
  const isHomeV2 = computed(
    () =>
      route.name === ROUTER_PAGES.HOME.name &&
      settingsStore.apiVersion === 'v2',
  );

  // У фильмов и сериалов разные наборы жанров TMDB — показываем
  // только те, что подходят к активному каталогу.
  const visibleGenres = computed(() => {
    if (!isHomeV2.value) {
      return filmStore.genres;
    }

    const mediaType = getCatalogMediaType(filmStore.mainCatalog);

    return filmStore.genres.filter(
      (genre) => !genre.mediaTypes || genre.mediaTypes.includes(mediaType),
    );
  });

  const isActive = (genreId: number) => {
    return Number(filmStore.genreId) === Number(genreId);
  };

  const setGenre = (genreId: number) => {
    if (Number(filmStore.genreId) === Number(genreId)) {
      filmStore.genreId = null;
    } else {
      filmStore.genreId = genreId;
    }
    filmStore.pageNum = 1;

    if (isHomeV2.value) {
      return;
    }

    router.push({
      name: 'searchPage',
      query: filmStore.searchQuery,
    });
  };

  async function getGenreList() {
    await filmStore.getGenreList();
  }

  onMounted(async () => {
    filmStore.genreId = Number(route.query.genres) || null;
    await getGenreList();
  });

  // У источников разные наборы и ID жанров — при смене API
  // сбрасываем выбранный жанр и загружаем список заново.
  watch(
    () => settingsStore.apiVersion,
    async () => {
      filmStore.genreId = null;
      filmStore.pageNum = 1;
      await getGenreList();
    },
  );
</script>

<style scoped lang="scss">
  @use 'sass:color';

  .genres-wrap {
    margin: 0px 15px 5px;

    @media all and (max-width: 768px) {
      margin: 5px 5px;
    }

    ul {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 2px 4px;

      span {
        display: block;
        cursor: pointer;
        background: #2c4f91;
        padding: 3px 5px;
        color: #fff;
        border-radius: 5px;
        font-size: 16px;
        user-select: none;

        &:hover {
          background: color.adjust(#2c4f91, $lightness: 15%);
        }
      }

      li.active {
        span {
          background: color.adjust(#2c4f91, $lightness: 15%);
        }
      }
    }
  }
</style>
