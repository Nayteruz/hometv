<template>
  <div class="image">
    <div :class="['icon-actions', { 'is-seena': !showActions }]">
      <FavoriteActionButton
        v-if="showActions"
        class="favorite"
        :id="actionId"
        :film="filmInfo"
      />
      <WatchActionButton
        v-if="showActions && !isSeena"
        class="watch"
        :id="actionId"
      />
      <FilmRating :rating="filmInfo?.rating || 0" class="rating" />
    </div>
    <img 
      :src="filmInfo?.image ?? NoPoster"
      alt="filmTitle"
      @error="(e) => ((e.target as HTMLImageElement).src = NoPoster)"
    />
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import FavoriteActionButton from '../FavoriteActionButton.vue';
  import FilmRating from '../FilmRating.vue';
  import WatchActionButton from '../WatchActionButton.vue';
  import type { IFilmEntity } from '@/types';
  import { SEENA_SOURCE } from '@/stores/utils';
  import NoPoster from '../icons/NoPoster.jpg';

  const props = withDefaults(
    defineProps<{
      filmInfo?: IFilmEntity;
      showActions?: boolean;
    }>(),
    { showActions: true },
  );

  const filmInfo = computed(() => props.filmInfo);
  const isSeena = computed(() => filmInfo.value?.source === SEENA_SOURCE);
  const actionId = computed(() =>
    Number(filmInfo.value?.id ?? 0),
  );
</script>

<style lang="scss" scoped>
  .image {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    position: relative;
    min-width: 0;

    img {
      object-fit: cover;
      width: 100%;
      height: 100%;
      min-height: 170px;
      max-height: 500px;
      aspect-ratio: 2 / 3;
      border-radius: 10px;
      border: 2px solid #5077bf;
      @media all and (max-width: 768px) {
        height: auto;
        max-height: 100%;
      }
    }
  }

  .icon-actions {
    position: absolute;
    left: 5px;
    right: 5px;
    top: 5px;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 10px;

    &.is-seena {
      justify-content: flex-end;
    }
  }

  .favorite {
    width: 30px;
    height: 30px;
    margin-right: auto;
  }

  .watch {
    width: 32px;
    height: 32px;
    color: #ccc;
  }
</style>
