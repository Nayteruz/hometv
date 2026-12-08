<template>
  <div class="catalog-bar">
    <ul class="catalog-tabs">
      <li v-for="tab in MAIN_CATALOG_TABS" :key="tab.id">
        <button
          type="button"
          :class="{ active: tab.id === catalog }"
          @click="catalog = tab.id"
        >
          {{ tab.label }}
        </button>
      </li>
    </ul>
    <label class="catalog-sort">
      <span>Сортировка</span>
      <select v-model="sort">
        <option
          v-for="option in COLLECTIONS_SORT_OPTIONS"
          :key="option.value"
          :value="option.value"
        >
          {{ option.label }}
        </option>
      </select>
    </label>
  </div>
</template>

<script setup lang="ts">
  import {
    COLLECTIONS_SORT_OPTIONS,
    MAIN_CATALOG_TABS,
    type CollectionsSort,
    type SeenaCatalogId,
  } from './mainCatalogs';

  const catalog = defineModel<SeenaCatalogId>({ required: true });
  const sort = defineModel<CollectionsSort>('sort', { required: true });
</script>

<style scoped lang="scss">
  @use 'sass:color';

  .catalog-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 12px;
    margin: 0 15px 10px;

    @media all and (max-width: 768px) {
      margin: 0 5px 10px;
      flex-direction: column;
    }
  }

  .catalog-tabs {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;

    @media all and (max-width: 768px) {
      justify-content: space-evenly;
      width: 100%;

      li {
        display: flex;
        flex: 1;
      }
    }

    button {
      display: block;
      cursor: pointer;
      background: #2c4f91;
      color: #fff;
      border: none;
      border-radius: 5px;
      padding: 5px 10px;
      font-family: inherit;
      font-size: 16px;
      user-select: none;
      flex: 1;

      &:hover {
        background: color.adjust(#2c4f91, $lightness: 15%);
      }

      &.active {
        background: color.adjust(#2c4f91, $lightness: 25%);
        font-weight: bold;
      }
    }
  }

  .catalog-sort {
    display: flex;
    align-items: center;
    gap: 6px;
    color: #a6d6f7;
    font-size: 15px;

    select {
      cursor: pointer;
      background: #2c4f91;
      color: #fff;
      border: none;
      border-radius: 5px;
      padding: 5px 8px;
      font-family: inherit;
      font-size: 15px;

      &:hover {
        background: color.adjust(#2c4f91, $lightness: 15%);
      }
    }
  }
</style>
