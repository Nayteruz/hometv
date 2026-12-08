<template>
  <ButtonBlue
    :class="['button', { selected: isSelected }]"
    :size="20"
    @click="toggle"
    :disabled="isLoading"
  >
    <span class="loading-round" v-if="isLoading"></span>
    <IconWillWatch /> Буду смотреть
  </ButtonBlue>
</template>

<script setup lang="ts">
  import ButtonBlue from '@/components/ButtonBlue.vue';
  import IconWillWatch from '@/components/icons/IconVolumeHigh.vue';
  import { useListAction } from '@/composables/useListAction';
  import type { IFilmEntity } from '@/types';

  const props = withDefaults(
    defineProps<{ id?: number; film?: IFilmEntity }>(),
    { id: 0 },
  );

  const { isSelected, isLoading, toggle } = useListAction({
    list: 'watchList',
    film: () => props.film,
    id: () => props.id,
  });
</script>

<style scoped>
  .button {
    position: relative;
  }

  .selected {
    svg {
      color: #cf0000;
    }

    &:hover {
      svg {
        color: #cf0000;
      }
    }
  }

  .loading-round {
    display: block;
    position: absolute;
    left: 18px;
    top: 50%;
    width: 30px;
    height: 30px;
    margin: -15px 0 0 -15px;
    border-radius: 50%;
    border: 3px solid #c77e7e;
    border-top-color: transparent;
    animation: spinner-border 0.75s linear infinite;
  }

  @keyframes spinner-border {
    to {
      transform: rotate(360deg);
    }
  }
</style>
