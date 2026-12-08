export const API_VERSION_STORAGE_KEY = 'apiVersion';

export const API_VERSIONS = ['v1', 'v2'] as const;

export type ApiVersion = (typeof API_VERSIONS)[number];

export const DEFAULT_API_VERSION: ApiVersion = 'v1';

// Значение query-параметра source для карточки, открытой из источника v2.
export const V2_SOURCE = 'v2';

export const API_VERSION_LABELS: Record<ApiVersion, string> = {
  v1: 'API v1',
  v2: 'API v2',
};

export const isApiVersion = (value: unknown): value is ApiVersion =>
  typeof value === 'string' &&
  (API_VERSIONS as readonly string[]).includes(value);

export const readStoredApiVersion = (): ApiVersion => {
  if (typeof localStorage === 'undefined') {
    return DEFAULT_API_VERSION;
  }

  try {
    const stored = localStorage.getItem(API_VERSION_STORAGE_KEY);
    return isApiVersion(stored) ? stored : DEFAULT_API_VERSION;
  } catch {
    return DEFAULT_API_VERSION;
  }
};

export const saveApiVersion = (version: ApiVersion): void => {
  if (typeof localStorage === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(API_VERSION_STORAGE_KEY, version);
  } catch {
    // localStorage может быть недоступен (приватный режим) — выбор живёт до перезагрузки
  }
};
