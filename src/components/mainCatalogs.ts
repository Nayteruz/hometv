// Табы главной страницы для источника v2 (Seena).
// Каталоги и их подписи заданы здесь, а не берутся из /catalog/metadata:
// в метаданных 13 каталогов, для витрины нужны только основные.

export type SeenaCatalogId =
  | 'all_movies'
  | 'all_tv'
  | 'all_cartoons'
  | 'cartoons_tv_id'
  | 'anime_id';

export type CollectionsSort = 'popularity' | 'year' | 'rating';

export interface IMainCatalogTab {
  id: SeenaCatalogId;
  label: string;
  mediaType: 'movie' | 'tv';
}

export const MAIN_CATALOG_TABS: IMainCatalogTab[] = [
  { id: 'all_movies', label: 'Фильмы', mediaType: 'movie' },
  { id: 'all_tv', label: 'Сериалы', mediaType: 'tv' },
  { id: 'all_cartoons', label: 'Мультфильмы', mediaType: 'movie' },
  { id: 'cartoons_tv_id', label: 'Мультсериалы', mediaType: 'tv' },
  { id: 'anime_id', label: 'Аниме', mediaType: 'tv' },
];

export const DEFAULT_CATALOG_ID: SeenaCatalogId = 'all_movies';

export const getCatalogMediaType = (
  catalog: SeenaCatalogId,
): IMainCatalogTab['mediaType'] =>
  MAIN_CATALOG_TABS.find((tab) => tab.id === catalog)?.mediaType ?? 'movie';

export interface ICollectionsSortOption {
  value: CollectionsSort;
  label: string;
}

export const COLLECTIONS_SORT_OPTIONS: ICollectionsSortOption[] = [
  { value: 'popularity', label: 'Популярные' },
  { value: 'year', label: 'Новинки' },
  { value: 'rating', label: 'По рейтингу' },
];

export const DEFAULT_COLLECTIONS_SORT: CollectionsSort = 'popularity';
