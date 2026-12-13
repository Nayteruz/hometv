# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Common Development Commands

- **Start development server**: `npm run start` — launches Vite dev server on port 8000.
- **Build for production**: `npm run build` — runs Vite build, then executes `copy-404.js` to copy `dist/index.html` → `dist/404.html` (required for GitHub Pages SPA fallback).
- **Preview built app**: `npm run preview` — serves the built output locally.
- **Lint**: `npm run lint` — runs ESLint (flat config `eslint.config.mjs`) on all `.vue`, `.js`, and `.ts` files.
- **Fix lint errors**: `npm run lint:fix` — runs ESLint with `--fix`.
- **Type‑check**: `npm run type-check` — runs `vue-tsc --noEmit` with strict TypeScript.
- **Deploy to GitHub Pages**: автоматический — при пуше в ветку `master` срабатывает GitHub Actions workflow (`.github/workflows/deploy.yml`). Собирает проект, копирует `index.html` → `404.html` и деплоит в `gh-pages`.

*There are no dedicated test scripts in this project; tests can be added later as needed.*

## High‑Level Architecture

- **Framework**: Vue 3 with the Composition API (`<script setup>` syntax).
- **Language**: TypeScript with strict mode (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`).
- **State Management**: Pinia stores located in `src/stores/`. Stores: `authStore`, `filmStore`, `userListsStore`, `settingsStore`, `watchProgressStore`.
- **Routing**: Vue Router with `createWebHistory('/hometv')` base. Scroll behavior restores saved position or scrolls to top. Catch-all route `/:pathMatch(.*)*` renders `NotFound`.
- **Data Fetching**: `@tanstack/vue-query` is used for async API calls (`useQuery`, `useInfiniteQuery`). Query keys include `['collections']`, `['filmInfo', id]`, `['filmExtras', id]`.
- **Styling**: SCSS (Sass) with `<style scoped lang="scss">`. Global CSS custom properties defined in `src/variables.css`. Prettier config in `.prettierrc` (single quotes, 2-space indent, semicolons).
- **Authentication**: Firebase Auth with **email/password** authentication (NOT Google sign-in — the Google button exists in UI but handler is a stub). Firebase Firestore stores user data (lists, profile, API keys).
- **PWA / Offline**: `vite-plugin-pwa` (Workbox, `registerType: 'autoUpdate'`) + `manifest.json`. Регистрация service worker, периодическая проверка обновлений и аварийный сброс кэша — в `src/pwa.ts`. PWA работает только в production-сборке.
- **External APIs**:
  - **Kinopoisk Unofficial API** (v2.2) — primary movie data source. Wrapper in `src/components/api.ts`. Requires `VITE_API_FILM_LIST_KEY`.
  - **Video player aggregators** — 11 streaming sources configured in `src/components/const.ts` (`PLAYER_LABELS`):
    - Alloha, Collaps, Collaps2, VeoVeo, VideoSeeD, Tobaco, Coll, Kodi, HDVB, Kodik, Трейлер
    - API-based players (require fetch to get iframe src): Coll, Kodi, HDVB (defined in `API_PLAYERS`)
    - Direct-embed players (URL = iframe src): Alloha, Collaps, Collaps2, VeoVeo, VideoSeeD, Tobaco, Kodik, Трейлер
    - **Убран** Bugall: его плеер стабильно отвечает «контент не найден». **Alloha** остаётся (работает с Кинопоиском), но в источнике v2 скрыта: для TMDB-карточек её плеер отдаёт 404. Отдельный «альтернативный» Alloha-плеер (`AlternativePlayer.vue` + `allohaSearch.ts`) остался для ссылок вида `/film/:token`.
  - Player selection UI in `FilmPlayerSelect.vue` and `PlayersList.vue`.

## Project Structure

```
src/
├── main.ts                  — Entry point: creates app, registers Pinia/VueQuery/Router/directives/emitter
├── App.vue                  — Root layout: HeaderFilm, GenreList, RouterView with KeepAlive, ToTop, NavigationByKeys
├── variables.css            — CSS custom properties (colors, wrapper-width)
├── env.d.ts                 — Vue SFC type declarations
├── pwa.ts                   — Регистрация service worker, проверка обновлений, сброс кэша
├── components/
│   ├── api.ts               — Kinopoisk API client (fetch wrapper, ApiError class, all endpoints)
│   ├── const.ts             — App constants: keyboard keys, breakpoints, player URLs, page titles, router paths
│   ├── utils.ts             — Component-level utilities (film page title, rating, ID lookup)
│   ├── FilmList.vue         — Responsive grid of film cards (5→4→3→2 columns)
│   ├── FilmRating.vue       — Rating display component
│   ├── GenreList.vue        — Genre filter tabs
│   ├── PaginationList.vue   — Page number navigation
│   ├── NavigationByKeys.vue — Keyboard navigation (arrows + Enter) for film grid
│   ├── PlayersList.vue      — Player iframe display
│   ├── PopupContainer.vue   — Generic popup/modal wrapper
│   ├── PreloadCard.vue      — Skeleton loading placeholder (single)
│   ├── PreloadCards.vue     — Skeleton loading placeholders (multiple)
│   ├── ToTop.vue            — Scroll-to-top button
│   ├── ButtonBack.vue       — Back navigation button
│   ├── ButtonBlue.vue       — Reusable styled button
│   ├── WatchActionButton.vue    — "Watch" action button (multi-list)
│   ├── FavoriteActionButton.vue — Favorite toggle button
│   ├── NotFound.vue         — 404 page component
│   ├── Header/
│   │   ├── HeaderFilm.vue   — Main header with nav buttons, search, auth
│   │   ├── HomeButton.vue, FavoriteButton.vue, LastViewButton.vue
│   │   └── MenuPopup.vue    — Mobile menu popup
│   ├── SearchForm/
│   │   ├── SearchForm.vue   — Search input with submit
│   │   └── SearchPopup.vue  — Recent searches dropdown
│   ├── FilmPage/
│   │   ├── FilmItem.vue         — Film card in grid
│   │   ├── FilmImage.vue        — Poster image with lazy load
│   │   ├── FilmGenres.vue       — Genre tags
│   │   ├── FilmPlayerSelect.vue — Player source selector
│   │   ├── FilmKinoboxTab.vue, FilmKinoBD.vue, FilmPlayerClub.vue, FilmKinoTop.vue — Player-specific tabs (⚠ FilmPlayerClub.vue is the only active one; the other 3 are orphaned/unused)
│   │   ├── FilmActionList.vue   — Action buttons container
│   │   └── FilmActionButtons/   — Individual action buttons (Favorite, Watching, WatchList, WaitingList)
│   ├── registration/
│   │   ├── RegistrationWrap.vue  — Auth modal wrapper (toggles sign-in/registration)
│   │   ├── RegistrationComponent.vue — Registration form (email, name, API key, password)
│   │   ├── SignInComponent.vue   — Sign-in form
│   │   └── LogoutComponent.vue   — Logout button + user info display
│   └── icons/                    — 20+ SVG icon components (IconFavorite, IconGoogle, etc.)
├── directives/
│   ├── VIntersection.ts    — Infinite scroll directive (IntersectionObserver), triggers getMoreFilms()
│   └── VTitle.ts           — Dynamic document title directive ($root, beforeUpdate, updated hooks)
├── plugins/
│   ├── index.ts            — Re-exports firebaseApp and firebaseDb
│   ├── firebase.ts         — Firebase app initialization + Firestore instance
│   ├── firebaseConfig.ts   — Firebase project config (apiKey, projectId, etc.)
│   └── firebaseActions.ts  — Firestore CRUD helpers: userDataGet, userDataSet, translateErrorCode, GENRES_IGNORED
├── router/
│   └── index.ts            — Route definitions (8 named routes + catch-all)
├── stores/
│   ├── authStore.ts        — Auth state: user, errorMessage, apiKey. Actions: login, register, logout, edit profile, auth state listener
│   ├── filmStore.ts        — Film/search state: genres, filters, pagination, search query, focus index, films cache
│   ├── userListsStore.ts   — User's 6 lists + skipped IDs, hydrated from Firestore, synced on change
│   ├── watchProgressStore.ts — Прогресс просмотра сериалов: последняя и просмотренные серии (localStorage + Firestore, TTL 1 год)
│   ├── favorites.js        — Backup copy of favorite films (not imported, kept as insurance against Firestore data loss)
│   ├── types.ts            — Store type definitions (AppUser, IFilmStoreState, IUserListsStoreState, etc.)
│   ├── utils.ts            — Store utilities: film entity mappers, list operations, safeUpdateUserData
│   └── const.ts            — FILM_TYPE and FILM_TYPE_LABELS enums
├── types/
│   └── index.ts            — Global types: IFilmEntity, IFilmRaw, EventsEmitter
└── views/
    ├── MainList.vue        — Home page with infinite scroll collections (useInfiniteQuery)
    ├── FilmPage.vue        — Film detail page: info, image, players, similars, genres
    ├── SearchPage.vue      — Search results page with pagination
    ├── FavoritePage.vue    — User's favorite films
    ├── LastViews.vue       — Recently viewed films
    ├── WatchingPage.vue    — Currently watching list
    ├── WatchListPage.vue   — Plan-to-watch list
    └── WaitListPage.vue    — Waiting for new episodes/seasons
```

## Key Architectural Patterns

### User Lists System
The `userListsStore` manages **6 separate lists** synchronized with Firestore:
- `favorites` — favorited films
- `watchingList` — currently watching
- `watchList` — plan to watch
- `waitingList` — waiting for new episodes
- `lastViews` — recently viewed (max 40 items)
- `lastSearchList` — recent search queries (max 30 items)
- `skippedIds` — hidden/unwatched film IDs (Set, max 100)

Each list uses `safeUpdateUserData(fieldName, callback)` which reads current Firestore data, applies the callback, and writes back. On authentication state change, `hydrate()` populates the store; on logout, `reset()` clears all lists.

**Хранение карточек и источники.** Карточки в списках — обычные `IFilmEntity`, но пространства ID у источников разные (Кинопоиск vs TMDB у Seena), и числовые ID пересекаются. Поэтому:

- при сохранении карточка Seena хранит `source: 'seena'` и `mediaType: 'movie' | 'tv'` — по ним `FilmItem` восстанавливает ссылку `/film/:id?source=v2&type=...`;
- уникальность в списках определяется `getFilmIdentity()` из `stores/utils.ts`: `kp:<id>` / `seena:<mediaType>:<id>` / `alloha:<token>`; по этой же функции работают `hasFilm()`, `addFirstAndExcludeCopy()` и `removeData()`;
- `filmForStorage()` сохраняет только поля карточки и отбрасывает `undefined`, `similar` и `streams` (ссылки на потоки живут недолго и не должны попадать в Firestore);
- `getFilmEntity()` идемпотентен: при повторном маппинге сохранённой карточки Seena он сохраняет `source`/`mediaType`/`kinopoiskId`, а для Кинопоиска ID берётся из `kinopoiskId | filmId | id`.

Списками карточек управляют универсальные `addToList(name, film)` / `removeFromList(name, film)`; кнопки (`ActionFavorite`, `ActionWatching`, `ActionWatchList`, `ActionWaitingList`, `FavoriteActionButton`) используют общий composable `src/composables/useListAction.ts`. `skippedIds` остаётся списком чисел Кинопоиска — кнопка «скрыть» для Seena не показывается.

### Прогресс просмотра сериалов
`watchProgressStore` (`src/stores/watchProgressStore.ts`) помнит для каждого сериала последнюю открытую серию и все просмотренные: `{ season, episode, updatedAt, watched: { "1": [1, 2, 3] } }`. Ключ — `getFilmIdentity()`, то есть `seena:tv:<id>` для v2, поэтому ID Кинопоиска и TMDB не пересекаются.

- **localStorage** (`hometv:watch-progress`) — работает всегда, в том числе без авторизации.
- **Firestore** (`users/{uid}.watchProgress`) — при входе `hydrate()` сливает локальную историю с облачной: просмотренные серии объединяются, последняя серия берётся из более свежей записи, расхождения отправляются обратно через `safeUpdateUserData`.
- `pruneWatchProgress()` удаляет записи старше года и ограничивает историю 150 сериалами, чтобы не разрастался ни localStorage, ни документ пользователя.
- Просмотренной считается серия, которую пользователь выбрал в селекторе (надёжно определить фактический просмотр для iframe-плееров нельзя).

### Event System
Global event emitter using `mitt` library, provided via `app.provide('emitter', emitter)`. Known events:
- `'isLoading'` — emitted with boolean to show/hide loading overlay on FilmList
- `'clickPage'` — emitted when pagination is clicked, triggers page fetch
- `'searchSubmit'` — emitted on search form submit (consumed by SearchPage)

**Note:** `EventsEmitter` type in `src/types/index.ts` currently only declares `'isLoading' | 'clickPage'` — `searchSubmit` is used at runtime but missing from the type union. Add it when touching the type.

### Keyboard Navigation
`NavigationByKeys.vue` provides arrow-key film grid navigation:
- Arrow keys move focus between film cards
- Column count adapts to breakpoints (5/4/3/2 columns)
- Enter navigates to film detail page
- Focus position is persisted per route in `filmStore.focusIds`
- Disabled on film detail page (`filmPage` route)

### Infinite Scroll
`VIntersection` directive uses `IntersectionObserver` to trigger `getMoreFilms()`. Used on `MainList.vue` for infinite scroll and `SearchPage.vue` for "load more" pagination.

### API Layer
`src/components/api.ts` is the centralized API client:
- Custom `ApiError` class with status code
- `fetchJson()` helper with AbortSignal support
- Endpoints: filters, film info, similars, relations, sequels/prequels, collections, search
- All film data normalized through `getFilmEntity()` mapper

### Environment Variables
7 media-related API keys in `.env` (see `src/stores/types.ts` → `IFilmStoreState` for the corresponding store fields):
- `VITE_API_FILM_LIST_KEY` — Kinopoisk Unofficial API key
- `VITE_API_ALOHA_KEY` — Alloha token (альтернативные ссылки, `AlternativeSearch` и fallback-поиск плеера по названию для карточек v2)
- `VITE_API_HDTV_KEY` — HDVB player token
- `VITE_API_VEOVEO` — VeoVeo player token
- `VITE_API_COLL` — Coll player token
- `VITE_API_VIDEOSEED` — VideoSeeD player token
- `VITE_API_KODI` — Kodi player token

Plus 6 Firebase config variables (`VITE_API_FIREBASE_*`) — see `firebaseConfig.ts`.

Users can override the film API key per-account (stored in Firestore under `api_key` field).

### Path Aliases
Configured in both `vite.config.ts` and `tsconfig.app.json`:
- `@/` → `src/`
- `@/types` → `src/types/`

## Notable Implementation Details

- `index.html` entry script is `/src/main.ts` (TypeScript imported directly).
- `KeepAlive` caches `MainList` component only, other routes re-render on navigation.
- `App.vue` handles click-outside for search popup via `clickOutside` listener, excluding clicks inside `.search-form`.
- Firebase config reads from environment variables (`VITE_API_FIREBASE_*`) in `firebaseConfig.ts`.
- `Firebase Error` handling uses `FirebaseError` type from `firebase/app`.
- `GENRES_IGNORED` filters out 15 genre categories from the Kinopoisk API (adult content, documentaries, talk shows, etc.).
- `copy-404.js` is a post-build script: copies `dist/index.html` to `dist/404.html` for GitHub Pages SPA fallback.
- The project uses **rolldown-vite** (npm alias `npm:rolldown-vite@7.2.5`) instead of standard Vite.
- `.prettierrc`: 2-space tabs, single quotes, semicolons enabled, Vue indent script and style.
- ESLint uses the **flat config** format (`eslint.config.mjs`) with `defineConfig` helper.
- PWA manifest: `public/manifest.json` with `theme_color: #163060` matching the CSS variable `--color-main-dark`.

## Header Buttons (6 items, left to right)

| # | Component | Назначение | Поведение без авторизации |
|---|-----------|-----------|--------------------------|
| 1 | `HomeButton` | Переход на главную `/hometv/` | Работает |
| 2 | `LastViewButton` | Переход на `/hometv/last-views` (последние просмотренные) | Работает |
| 3 | `FavoriteButton` | Переход на `/hometv/favorites`, показывает счётчик избранного | **Disabled** (кнопка `button.disabled`, счётчик "0") |
| 4 | `SearchForm` | Поле ввода + кнопка «Найти», переход на `/hometv/search?q=...` | Работает |
| 5 | `RegistrationWrap` | Открывает popup авторизации/регистрации | Работает |
| 6 | `MenuPopup` | Выпадающее меню со списками пользователя | Работает |

Кнопка `ButtonBlue` (поиск) скрыта на десктопе (`display: none`), показывается только на `@media (max-width: 500px)`.

### SearchForm
- При активном поиске появляется кнопка «×» для очистки поля.
- `SearchForm` видна всегда, когда `route.name === 'searchPage'` или есть `route.query.q`.
- На мобильных устройствах поиск переключается кнопкой `ButtonBlue` (лупа).

### RegistrationWrap (Auth Popup)
- Два режима: **Авторизация** (Email + Password + «Войти») и **Регистрация** (Почта + Имя + Api ключ + Password + «Регистрация»).
- В режиме регистрации есть ссылка «получить ключ API» → `https://kinopoiskapiunofficial.tech/signup`.
- Google-кнопка присутствует в UI, но обработчик — **заглушка** (аутентификация только по email/password).

### MenuPopup
Выпадающее меню с 5 пунктами:
1. «Смотрю сейчас» → `/hometv/watching`
2. «Буду смотреть» → `/hometv/watch-list`
3. «Жду продолжения» → `/hometv/waiting-list`
4. «Просмотренное» → `/hometv/last-views`
5. «Перезагрузить» — перезагрузка страницы (emit-событие)

## FilmPlayerSelect — выбор плеера

`FilmPlayerSelect.vue` — переключение между вкладками плееров:
- **«Плееры»** (`playerNum === 1`):
  - **источник v2 (Seena)** — над плеером в левом верхнем углу висит панель `SelectDropdown`: для сериалов отдельно сезон и серия, затем единый список источников с группами **Seena** (`SeenaPlayers` — фильмы, `SeenaSeriesPlayer` — серии) и **Кинопоиск** (`PlayersList` по `debug.kinopoisk_id`, если он есть). Выбор синхронизирован через ключи `stream:`, `voice:`, `kp:`.
  - **источник v1** — прежнее поведение: `PlayersList` показывает свои кнопки: 11 источников (Alloha, Collaps, Collaps2, VeoVeo, VideoSeeD, Tobaco, Coll, Kodi, HDVB, Kodik, Трейлер).
- **«Kinovibe»** (`playerNum === 2`): рендерит `FilmPlayerKinovibe` — отдельный плеер с сезоном/серией в `SelectDropdown`.

`SeenaPlayers` и `SeenaSeriesPlayer` — управляемые компоненты: индекс источника/сезона/серии/озвучки приходит сверху, сами они только проигрывают поток. `PlayersList` умеет работать в контролируемом режиме (`modelValue` + `hideList`), когда выбор приходит из панели.

Если выбран **iframe-источник** (HDVB от Seena или любой плеер Кинопоиска), панель уезжает из наложения в обычный поток над плеером, а селекты «Сезон/Серия» скрываются: у этих плееров свой выбор серий и озвучки, перекрывать его нельзя.

**Fallback по названию для v2.** Если у карточки Seena нет ни потоков, ни `debug.kinopoisk_id` (частый случай для свежих аниме), `FilmPage.vue` сам ищет фильм по названию в Alloha (`findSeenaFilmInAlloha` в `allohaSearch.ts`). Совпадение проверяется сначала по TMDB/IMDb-ID, затем по нормализованному названию (или оригинальному) с учётом года. Найденный `iframe` показывается источником **«Alloha · по названию»** (группа «По названию»), а найденный `kinopoisk_id` включает остальные плееры Кинопоиска и вкладку Kinovibe. Пока идёт поиск, вместо «Плеер недоступен» выводится «Ищем плеер по названию…».

**Прогресс сериала.** Для сериалов v2 над плеером выводится «Последний раз смотрели: N сезон, M серия», а в списке серий просмотренные помечаются `✓` (через `hint` в `SelectDropdown`). При открытии вкладки «Плееры» сериал автоматически продолжается с последней просмотренной серии; при смене сезона/серии прогресс пишется в `watchProgressStore`. При переходе на другой фильм компонент сбрасывает сезон/серию (экземпляр переиспользуется роутером).

**Тап-зоны перемотки.** У всех Plyr-плееров (`SeenaPlayers`, `SeenaSeriesPlayer`, `FilmPlayerKinovibe`) клик по левой трети видео перематывает на 10 секунд назад, по правой — вперёд, по центру — play/pause. Логика общая — `src/components/FilmPage/plyrTapZones.ts` (+ общий `plyrTapZones.css`); зоны монтируются в `.plyr__video-wrapper` по событию `ready`. У iframe-источников (HDVB, Alloha) таких зон нет — там своя панель плеера.

**Важно:** `playerNum` инициализируется как `ref(0)` намеренно — ни одна вкладка не выбрана при загрузке, плеер не загружается, пока пользователь явно не кликнет по вкладке. Это осознанное поведение, а не баг.

## Known Issues

1. **API-ошибка при загрузке жанров**: `GET https://kinopoiskapiunofficial.tech/api/v2.2/filters` возвращает HTTP 400. Ошибка возникает в `filmStore.getGenreList()` → `GenreList.vue`. Возможно, эндпоинт `/filters` изменился или требует дополнительных параметров.

2. **CDN плееров режется блокировщиками**: домены `api.rstprgapipt.com` / `*.mvapspdmpg.com` (Veoveo) и `*.sevstar933krop.com` (`b-401`, `cdn2221`, `vid*` — HDVB) часто в чёрных списках uBlock/AdGuard/антивирусов. Симптом у Veoveo — ошибка с именем домена, у HDVB — iframe-плеер «крутится» с пустым видео (запросы `stream2/.../index.m3u8` не проходят). Обходной путь: другое качество/озвучка (VK/CDN идёт с `okcdn.ru`), кнопка «Переключиться на …» в `SeenaPlayers` или исключение для домена в блокировщике.

## Project‑Specific Tips

- When adding new store modules, follow the existing pattern: use `defineStore` with Options API style. Register automatically via `createPinia()` in `main.ts`.
- UI components communicate via the global `emitter` (inject with `inject('emitter')`). Use the `EventsEmitter` type in `src/types/index.ts` when adding new events.
- All film data must go through `getFilmEntity()` / `getFilmEntityList()` mappers in `stores/utils.ts` to normalize fields (`kinopoiskId`/`filmId`/`id`, `posterUrlPreview`/`posterUrl`/`image`, etc.).
- After modifying Firebase rules or config, update `src/plugins/firebaseConfig.ts`.
- When adding new user list types, add them to: `IUserListsStoreState`, `IInitializedUserData`, `IFirebaseUserData` (in `stores/types.ts`), `initUserData()` (in `stores/utils.ts`), and `userListsStore` actions.
- The `emit: clickPage` pattern requires components to call `emitter.on('clickPage', handler)` — SearchPage and MainList both listen for this event from `PaginationList`.
- Remember to run `npm run lint` and `npm run type-check` before committing to keep the codebase consistent.
- `@tanstack/vue-query` devtools are not enabled; query caching uses default settings.
