import { defineStore } from 'pinia';
import {
  readStoredApiVersion,
  saveApiVersion,
  type ApiVersion,
} from '@/components/apiVersion';

interface ISettingsStoreState {
  apiVersion: ApiVersion;
}

export const useSettingsStore = defineStore('settingsStore', {
  state: (): ISettingsStoreState => ({
    apiVersion: readStoredApiVersion(),
  }),
  actions: {
    setApiVersion(version: ApiVersion) {
      if (this.apiVersion === version) {
        return;
      }

      this.apiVersion = version;
      saveApiVersion(version);
    },
  },
});
