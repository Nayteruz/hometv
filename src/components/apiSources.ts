import type { Genre } from '@/stores/types';
import type { IFilmEntity } from '@/types';
import type { ApiVersion } from './apiVersion';
import { api } from './api';
import { seenaApi, type ISeenaCollectionsParams } from './seenaApi';

export interface ICollectionsPage {
  items: IFilmEntity[];
  total: number;
  totalPages: number;
}

export interface IApiClient {
  getGenres(): Promise<Genre[]>;
  getCollections(
    page?: number,
    params?: ISeenaCollectionsParams,
  ): Promise<ICollectionsPage>;
  searchFilms(params: {
    query: string;
    genreId: number | null;
    page?: number;
  }): Promise<{ items: IFilmEntity[]; totalPages: number }>;
}

const API_CLIENTS: Record<ApiVersion, IApiClient> = {
  v1: api,
  v2: seenaApi,
};

export const getApiClient = (version: ApiVersion): IApiClient =>
  API_CLIENTS[version];
