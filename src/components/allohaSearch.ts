import { getAllohaFilmEntity } from '@/stores/utils';
import type { IFilmEntity, IFilmRaw } from '@/types';

export const ALLOHA_SOURCE = 'alloha';

const ALLOHA_SEARCH_URL = 'https://apbugall.org/v2/movies/name/list';

export const isAllohaFilm = (film?: IFilmEntity | null): film is IFilmEntity =>
  film?.source === ALLOHA_SOURCE;

export const allohaFilmKey = (film: IFilmEntity) =>
  film.allohaToken || String(film.id);

const allohaFilms = new Map<string, IFilmEntity>();

export const findAllohaFilm = (token: string): IFilmEntity | undefined =>
  allohaFilms.get(token);

const toAllohaFilm = (row: IFilmRaw): IFilmEntity | null => {
  const film = getAllohaFilmEntity(row);
  if (!film?.allohaToken) return null;

  allohaFilms.set(film.allohaToken, film);
  return film;
};

const fetchAllohaRows = async (
  name: string,
  apiToken: string,
): Promise<IFilmRaw[]> => {
  const url = new URL(ALLOHA_SEARCH_URL);
  url.searchParams.set('name', name);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Accept: 'application/json',
      },
    });
  } catch {
    throw new Error('Не удалось связаться с Alloha');
  }

  if (!response.ok) {
    throw new Error('Не удалось связаться с Alloha');
  }

  let payload: { data?: unknown };
  try {
    payload = (await response.json()) as { data?: unknown };
  } catch {
    throw new Error('Не удалось связаться с Alloha');
  }

  if (!Array.isArray(payload.data)) return [];

  return payload.data.filter(
    (row): row is IFilmRaw => !!row && typeof row === 'object',
  );
};

export async function searchAllohaByName(
  name: string,
  apiToken: string,
): Promise<IFilmEntity[]> {
  const rows = await fetchAllohaRows(name, apiToken);
  const unique = new Map<string, IFilmEntity>();

  for (const row of rows) {
    const film = toAllohaFilm(row);
    if (!film || !film.allohaToken || unique.has(film.allohaToken)) continue;
    unique.set(film.allohaToken, film);
  }

  return [...unique.values()];
}

export async function loadAllohaFilmByToken(
  name: string,
  token: string,
  apiToken: string,
): Promise<IFilmEntity> {
  const items = await searchAllohaByName(name, apiToken);
  const film = items.find(
    (item) => (item.allohaToken || String(item.id)) === token,
  );
  if (!film) {
    throw new Error('В Alloha нет фильма с этим token');
  }
  return film;
}

// Поиск по названию нужен для карточек v2 (Seena/TMDB), у которых ещё нет
// потоков и Кинопоиск-ID, но фильм уже есть в Alloha.
export interface IAllohaTitleLookup {
  name: string;
  originalName?: string;
  tmdbId?: number;
  imdbId?: string;
  year?: string;
}

const normalizeTitle = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const rowTitles = (row: IFilmRaw): string[] =>
  [
    row.name,
    row.original_name,
    ...String(row.alternative_name ?? '').split('/'),
  ]
    .map(normalizeTitle)
    .filter(Boolean);

const getRowYear = (row: IFilmRaw): number => Number(row.year) || 0;

// Чем больше очков, тем надёжнее совпадение. Внешние ID (TMDB/IMDb) точнее
// названия, поэтому проверяются первыми.
const matchScore = (
  row: IFilmRaw,
  lookup: IAllohaTitleLookup,
  wantedTitle: string,
): number => {
  const ids = (row.ids ?? {}) as Record<string, unknown>;

  if (lookup.tmdbId && Number(ids.tmdb) === lookup.tmdbId) return 100;
  if (lookup.imdbId && ids.imdb === lookup.imdbId) return 90;

  if (!wantedTitle || !rowTitles(row).includes(wantedTitle)) return 0;

  const wantedYear = Number(lookup.year) || 0;
  const year = getRowYear(row);

  if (!wantedYear || !year) return 40;
  if (year === wantedYear) return 60;
  if (Math.abs(year - wantedYear) <= 1) return 50;

  // Одно название, но другой год — это другой фильм/сезон.
  return 0;
};

const lookupAllohaByTitle = async (
  query: string,
  lookup: IAllohaTitleLookup,
  apiToken: string,
): Promise<IFilmEntity | null> => {
  const rows = await fetchAllohaRows(query, apiToken);
  const wantedTitle = normalizeTitle(query);
  let best: { film: IFilmEntity; score: number } | null = null;

  for (const row of rows) {
    const score = matchScore(row, lookup, wantedTitle);
    if (score <= 0) continue;

    const film = toAllohaFilm(row);
    if (!film || (!film.iframe && !film.kinopoiskId)) continue;

    if (!best || score > best.score) {
      best = { film, score };
    }
  }

  return best?.film ?? null;
};

export async function findSeenaFilmInAlloha(
  lookup: IAllohaTitleLookup,
  apiToken: string,
): Promise<IFilmEntity | null> {
  // Локализованное название может не совпадать с базой Alloha —
  // тогда пробуем оригинальное.
  const queries = [lookup.name, lookup.originalName]
    .map((value) => (value ?? '').trim())
    .filter((value, index, list) => !!value && list.indexOf(value) === index);

  for (const query of queries) {
    const film = await lookupAllohaByTitle(query, lookup, apiToken);
    if (film) return film;
  }

  return null;
}
