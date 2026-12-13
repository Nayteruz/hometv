<template>
  <span class="rating" v-if="isRating && hasRating"
    ><IconStar class="star" />{{ props.rating }}</span
  >
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import IconStar from '@/components/icons/IconStar.vue';

  interface IRatingProps {
    rating: string | number;
    isRating?: boolean;
  }

  const props = withDefaults(defineProps<IRatingProps>(), {
    isRating: true,
  });

  // «∞» — заглушка из getFilmRating, когда у карточки нет оценки.
  const hasRating = computed(
    () =>
      props.rating !== null &&
      props.rating !== undefined &&
      props.rating !== '' &&
      props.rating !== '∞',
  );
</script>

<style lang="scss" scoped>
  .rating {
    background: #ffa800;
    border-radius: 5px;
    font-size: 13px;
    padding: 2px 4px;
    font-weight: bold;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: #2c5e95;
    line-height: 0;
    user-select: none;

    @media all and (max-width: 768px) {
      font-size: 11px;
      top: 0;
      right: 0;
    }

    .star {
      width: 12px;
    }
  }
</style>
