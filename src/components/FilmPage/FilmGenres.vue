<template>
  <div class="genres">
    <h3>{{ props.title }}</h3>
    <ul>
      <li v-for="genre in props.genres" :key="genre">
        <span :class="{ 'is-static': !clickable }" @click="changeGenre(genre)">{{
          genre
        }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
  import { useFilmStore } from '@/stores/filmStore';
  import { useRouter } from 'vue-router';

  const router = useRouter();
  const filmStore = useFilmStore();

  const props = withDefaults(
    defineProps<{ genres: string[]; title: string; clickable?: boolean }>(),
    {
      title: 'Жанры',
      genres: () => [],
      clickable: true,
    }
  );

  const changeGenre = (name: string) => {
    if (!props.clickable) return;

    const id = filmStore.genres.find((genre) => genre.genre === name)?.id ?? -1;
    window.scrollTo(0, 0);
    router.push({ name: 'searchPage', query: { genres: id } });
  };
</script>

<style lang="scss" scoped>
  .genres {
    margin: 20px 0;

    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 3px 5px;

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
          background: #4371c6;
        }

        &.is-static {
          cursor: default;

          &:hover {
            background: #2c4f91;
          }
        }
      }
    }
  }

  h3 {
    font-size: 20px;
    margin-bottom: 15px;
  }
</style>
