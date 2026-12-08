<template>
  <div></div>
</template>

<script setup lang="ts">
  import { useFilmStore } from '@/stores/filmStore';
  import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
  import { useRouter } from 'vue-router';
  import { breakpoints, keyboardKeyList } from './const';
  import { V2_SOURCE } from './apiVersion';

  const router = useRouter();
  const filmStore = useFilmStore();
  const countByLine = ref(0);
  const maxCountFilms = ref(filmStore.films?.length || 0);
  const pageHref = ref(
    router.currentRoute.value?.href || document.location.pathname,
  );

  const onDown = () => {
    if (filmStore.currentFocusIndex === -1) {
      filmStore.currentFocusIndex = 0;
    } else {
      filmStore.currentFocusIndex = Math.min(
        maxCountFilms.value - 1,
        filmStore.currentFocusIndex + countByLine.value,
      );
    }
  };
  const onUp = () => {
    filmStore.currentFocusIndex = Math.max(
      0,
      filmStore.currentFocusIndex - countByLine.value,
    );
  };
  const onRight = () => {
    filmStore.currentFocusIndex = Math.min(
      maxCountFilms.value - 1,
      filmStore.currentFocusIndex + 1,
    );
  };
  const onLeft = () => {
    filmStore.currentFocusIndex = Math.max(0, filmStore.currentFocusIndex - 1);
  };

  const onEnter = () => {
    const index = filmStore.currentFocusIndex;
    if (index === -1) {
      return;
    }
    const id = filmStore.films?.[index]?.id || 0;
    const film = filmStore.films?.[index];

    if (!film) {
      return;
    }

    if (film.source === 'seena') {
      router.push({
        name: 'filmPage',
        params: { id: film.id },
        query: { source: V2_SOURCE, type: film.mediaType ?? 'movie' },
      });
      return;
    }

    router.push(`/film/${id}`);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case keyboardKeyList.ArrowDown:
        onDown();
        break;
      case keyboardKeyList.ArrowUp:
        onUp();
        break;
      case keyboardKeyList.ArrowRight:
        onRight();
        break;
      case keyboardKeyList.ArrowLeft:
        onLeft();
        break;
      case keyboardKeyList.Enter:
      case keyboardKeyList.NumpadEnter:
        onEnter();
        break;
    }
  };

  const setCountByLine = () => {
    if (window.innerWidth > breakpoints.desktop) {
      countByLine.value = 5;
    } else if (window.innerWidth > breakpoints.tablet) {
      countByLine.value = 4;
    } else if (window.innerWidth > breakpoints.mobile) {
      countByLine.value = 3;
    } else {
      countByLine.value = 2;
    }
  };

  watch(
    () => filmStore.films,
    (films) => {
      maxCountFilms.value = films?.length || 0;
    },
  );

  onMounted(() => {
    window.removeEventListener('keydown', handleKeyDown);

    if (router.currentRoute.value.name === 'filmPage') {
      return;
    }

    window.addEventListener('keydown', handleKeyDown);
    setTimeout(() => {
      if (router.currentRoute.value.name !== 'filmPage') {
        if (window.scrollY === 0) {
          const href =
            router.currentRoute.value.href || document.location.pathname;
          filmStore.focusIds = {
            ...filmStore.focusIds,
            [href]: -1,
          };
          filmStore.currentFocusIndex = -1;
        } else {
          filmStore.currentFocusIndex =
            filmStore.focusIds[pageHref.value] || -1;
        }
      }
    }, 1);
    setCountByLine();
  });

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', handleKeyDown);

    if (router.currentRoute.value) {
      filmStore.focusIds = {
        ...filmStore.focusIds,
        [pageHref.value]: filmStore.currentFocusIndex,
      };
    }
  });
</script>
