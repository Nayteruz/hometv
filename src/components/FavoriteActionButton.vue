<template>
  <span class="favorite-icon">
    <span class="loading-round" v-if="isLoading"></span>
    <IconFavorite
      :class="{ active: isSelected }"
      @click.prevent="toggle"
    />
  </span>
</template>

<script setup lang="ts">
  import IconFavorite from '@/components/icons/IconFavorite.vue';
  import { useListAction } from '@/composables/useListAction';
  import type { IFilmEntity } from '@/types';

  const props = withDefaults(
    defineProps<{ id?: number; film?: IFilmEntity }>(),
    { id: 0 },
  );

  const { isSelected, isLoading, toggle } = useListAction({
    list: 'favorites',
    film: () => props.film,
    id: () => props.id,
  });
</script>

<style scoped lang="scss">
  .favorite-icon {
    width: 24px;
    height: 24px;
    display: block;
    cursor: pointer;
    position: relative;
    color: #80b0d9;
  }

  .loading-round {
    display: block;
    position: absolute;
    left: 50%;
    top: 50%;
    width: 30px;
    height: 30px;
    margin: -15px 0 0 -15px;
    border-radius: 50%;
    border: 3px solid #c77e7e;
    border-top-color: transparent;
    animation: spinner-border 0.75s linear infinite;
  }

  .favorite-icon svg {
    width: 100%;
    height: 100%;
  }

  .favorite-icon:hover {
    color: #2c4f91;
  }

  .favorite-icon svg.active {
    color: #cf0000;
  }

  @keyframes spinner-border {
    to {
      transform: rotate(360deg);
    }
  }
</style>
