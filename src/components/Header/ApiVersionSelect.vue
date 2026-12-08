<template>
  <label class="api-version">
    <span class="api-version__label">Источник API</span>
    <select
      class="api-version__select"
      :value="settingsStore.apiVersion"
      @change="onChange"
    >
      <option v-for="version in API_VERSIONS" :key="version" :value="version">
        {{ API_VERSION_LABELS[version] }}
      </option>
    </select>
  </label>
</template>

<script setup lang="ts">
  import { useSettingsStore } from '@/stores/settingsStore';
  import {
    API_VERSIONS,
    API_VERSION_LABELS,
    isApiVersion,
  } from '@/components/apiVersion';

  const settingsStore = useSettingsStore();

  const onChange = (event: Event) => {
    const value = (event.target as HTMLSelectElement).value;

    if (isApiVersion(value)) {
      settingsStore.setApiVersion(value);
    }
  };
</script>

<style scoped lang="scss">
  .api-version {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid rgba(18, 18, 18, 0.15);
  }

  .api-version__label {
    color: #333;
    font-size: 13px;
  }

  .api-version__select {
    width: 100%;
    padding: 6px 10px;
    border: 1px solid rgba(18, 18, 18, 0.15);
    border-radius: 6px;
    background: #f6fafc;
    color: #393939;
    font-size: 14px;
    cursor: pointer;
    outline: none;

    &:focus {
      border-color: #2c4f91;
    }
  }
</style>
