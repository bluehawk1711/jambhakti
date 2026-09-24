# Jambhakti — Full Review & Remediation Plan

**Status:** Phase 0 in progress
**Baseline commit:** `30617b1`
**Scope:** entire `backend/` (PHP 7.4 + MariaDB 10.4) and `mobile/` (Expo SDK 57 / RN 0.86 / TS strict)
**Evidence:** every source file read; `tsc --noEmit` = 0 errors; scoped ESLint = 0 errors / ~96 warnings; live DB introspection against `online_mp3_app_buyer`.

> Prior plan preserved as `plan-legacy.md`.

---

## 1. Executive summary

The app is structurally sound — the API layer, player controller, theming and routing are all in place, and `tsc` is clean. What is broken is not the architecture but a set of **unwired seams**: features that exist in code but are never called, hooks called illegally, a database with **no secondary indexes at all**, and a config layer that ignores `.env` entirely.

Highest-value findings:

| Finding | Evidence |
|---|---|
| **Database has zero secondary indexes** — only PRIMARY keys | `information_schema.STATISTICS` on `online_mp3_app_buyer` |
| **`tbl_push_tokens` does not exist** — migration never run | `SHOW TABLES` (16 tables, no push tokens) |
| **`.env` is dead config** — `grep process.env` in `mobile/` = 0 hits | `lib/api/apiConfig.ts` reads only `Constants.expoConfig.extra` |
| **Recent Plays can never show data** | `recent_plays` INNER JOINs `songs`, but `addSong()` has 0 callers |
| **AdMob provider calls a React hook inside `useEffect`**, swallow by `try/catch` | `providers/admob-provider.tsx:111-127` |
| **OneSignal never initialises** — backend never returns `onesignal_app_id` | `grep -i onesignal backend/api.php` = 0 hits |
| **~11 of 32 API methods are dead code** on the client | grep counts = 1 (definition only) |
| **9 components re-render ~4×/second** from full-store subscriptions | `usePlayerStore()` with no selector |

---

## 2. Findings

### 2.1 Critical bugs (P0 — visibly broken)

| # | Bug | Location | Impact |
|---|-----|----------|--------|
| A1 | Recent Plays permanently empty — `getRecentPlays` INNER JOINs `songs`, but `addSong()` is never called | `lib/db/database.ts:268`, `:82` | "Recent" screen + Library "Recent" tab always empty |
| A2 | Interstitial hook called inside `useEffect` → React "Invalid hook call", swallowed | `providers/admob-provider.tsx:111-127` | Ads never load; failure invisible |
| A3 | AdMob provider never consumed — `useAdMob` has 0 external callers, `BannerAd` never rendered | grep `useAdMob` = 1 | No banner, no interstitial, no N-play cadence |
| A4 | Backend never emits `onesignal_app_id`; provider bails on empty | `api.php:2335-2392`, `configSlice.ts:69`, `onesignal-provider.tsx:18` | Push 100% dead; `savePushToken` never called |
| A5 | `.env` unused — no `process.env` reads anywhere | `lib/api/apiConfig.ts` | Documented env config does nothing |
| A6 | Force-update "Later" button has no `onPress` | `components/ForceUpdateModal.tsx:56` | Users permanently blocked |
| A7 | End-of-queue with repeat off replays the last track forever | `queueSlice.ts:73-106` + `playbackController.ts:160-169` | Queue never finishes |
| A8 | `muted: '#78788033'` identical in light **and** dark, used as text colour | `theme/colors.ts:23,109`; `PlayerBar.tsx:18`, `QueueSheet.tsx:22` | Unreadable mini-player/queue text |
| A9 | `SongContextMenu` (absolute `bottom:0`) rendered inside a `ScrollView` child | `MusicList.tsx:217`, `(home)/index.tsx:128` | Song options menu renders off-screen |
| A10 | `FlatList` nested inside `ScrollView` on Home | `MusicList.tsx:204` inside `(home)/index.tsx:128` | RN error + broken virtualisation |
| A11 | Playlists always 0 songs — UI reads `songIds`, `SELECT *` has no such column | `playlists/index.tsx:52,54`, `database.ts:239` | Playlist counts always 0 |
| A12 | Context-menu Add-to-Playlist / Favorite / Report are empty closures | `MusicList.tsx:223-225` | 3 features silently no-op |
| A13 | False "No trending songs yet" while banner batch is in flight | `(home)/index.tsx:59,255` | Visual glitch |
| A14 | Search fires **3** API calls per query regardless of selected tab | `search/index.tsx:54-56` | 3× network + backend cost |
| A15 | `debouncedQuery` never cleared below 2 chars | `search/index.tsx:44-52` | Stale results after clearing input |
| A16 | Malformed SQL in album-search COUNT | `api.php:1214` | Wrong pagination totals |
| A17 | `<Directory>` block in `.htaccess` (illegal outside server config) | `backend/.htaccess` | HTTP 500 on some hosts |
| A18 | Unknown `method_name` returns empty body → client `SyntaxError` | `api.php:2428-2430` | Garbage error messages |
| A19 | **`tbl_push_tokens` table missing** — `save_push_token` silently fails | `migrations/001…sql` never applied | Push tokens never stored |

### 2.2 Incomplete features (P1)

1. Local playlists: create/delete only — **add song, rename, reorder, cover art missing** (`addSongToPlaylist` defined, 0 callers).
2. Song options menu: Play Next + Add to Queue work; the other three are stubs (A12).
3. `rateSong`, `reportSong`, `suggestSong`, `trackDownload` implemented, **0 callers**.
4. `savePushToken` implemented, 0 callers (A4/A19).
5. Server playlists (`usePlaylists`, `getPlaylistSongs`) — implemented, never used by a screen.
6. Backend `get_recent_songs` — implemented + hardened, never called.
7. Dead client methods: `getRecentSongs`, `getArtistAlbums`, `getRecentArtists`, `getHomeNew`, `getHomeTrending`, `getHomeLatestAlbums`, `getHomeLatestArtists`, `api.getHome`, `api.search`, `useSong`.
8. Lyrics: plain `mp3_description` only; `syncedLyrics` + timestamp highlighting unimplemented.
9. Pagination: `MusicList` supports `onEndReached`; **no screen passes it**.
10. SQLite `api_cache` layer (`getCached`/`setCache`) is dead code — 0 callers.
11. `useOffline` only gates the splash screen; no runtime offline handling.
12. `components/CustomTabBar.tsx` still present (plan said delete).
13. Web tabs broken — `_layout.web.tsx:18` declares `name='index'`, no such route.
14. `album/[id].tsx:42`, `artist/[name].tsx:38` use `void user;` instead of removing imports.
15. `(home)/artists.tsx` has 8 unused imports.
16. **No tests at all**; no `test` script in `package.json`.

### 2.3 Performance, speed & caching

| # | Issue | Location |
|---|-------|----------|
| C1 | **9 components subscribe to the whole player store** (`usePlayerStore()`) and re-render on every position tick (~4 Hz) | `MusicList.tsx:55`, `FeaturedCard.tsx:20`, `PlaylistCard.tsx:21`, `search/index.tsx:33`, `favorites/index.tsx:34`, `recent.tsx:32`, `playlists/[id].tsx:36`, `album/[id].tsx:36`, `artist/[name].tsx:32` |
| C2 | **N+1 favourites**: `build_song_row()` calls `is_favourite()` per row → 1 extra SELECT per song | `api.php:113,135`; `function.php:11` |
| C3 | Home = heaviest endpoint: 1 query **per banner** (loop), `DISTINCT` trending scan, second full `SELECT *`, `get_user_favourites()` called **twice** (160 + 279) | `api.php:148-329` |
| C4 | `SELECT *` + `LEFT JOIN tbl_category` on hot paths drags category blobs into every row | `api.php:281,489,525,569,646,776,849,2314` |
| C5 | `getRecentPlays` `DISTINCT` is a no-op (selects `s.*` **plus** `rp.playedAt`) | `database.ts:268-278` |
| C6 | `logRecentPlay` runs a full-table `DELETE … NOT IN (…LIMIT 100)` on **every play**, with no index | `database.ts:263-265` |
| C7 | Migration references non-existent `tbl_banner_songs`; missing `tbl_mp3_views(mp3_id,date)`, `tbl_mp3(status,cat_id)`, `tbl_album(status,aid)`, etc. | `migrations/add_indexes.sql` |
| C8 | Custom `playerPersistStorage` (~40 lines) redundant — `partialize` already pins `position:0`/`state:'idle'` | `usePlayerStore.ts:56-71,123-133` |
| C9 | Rate limiter: read-modify-write JSON in `sys_get_temp_dir()`, race-prone, files never pruned | `api.php:35-55` |
| C10 | No HTTP caching (no ETag/Cache-Control) and `api_cache` unused → cold start always waits on network | `api.php`, `database.ts:287,305` |
| C11 | `apiRequest` has no timeout/abort; React Query `signal` not forwarded | `lib/api/api.ts:60-70` |
| C12 | AdMob SDK `require()`d 4× into module-level `any` globals | `admob-provider.tsx:6-9,52,60` |
| C13 | `getRecentPlays` on Library mount has no cancellation | `library/index.tsx:47-49` |

### 2.4 Data-fetching correctness & compactness

- **`single_song` mutates on read** — increments `total_views` + writes `tbl_mp3_views` (`api.php:1060-1085`). `trackRefresh.getFreshTrackUrl()` calls it on every signed-URL refresh → **view counts inflated by URL refreshes**.
- **Signed-URL secret hardcoded and duplicated** (`api.php:99`, `stream.php:36` = `'jambhakti_stream_secret_2024'`), never read from `.env`. 1 h expiry forces a queue-wide URL rewrite at every launch (`AudioProvider.tsx:26-43`).
- **Duplicate-email check can never fire for self-update** — `$row` is the requesting user, so `$row['id'] != $user_id_safe` is false (`api.php:2090`).
- **`apiMethods.ts` is 34 `as unknown as` casts** — the API layer claims type safety it does not have.
- **`extractSection` silently returns `[]`** on a renamed backend key → "empty home", no telemetry (`api.ts:127-137`).
- `useToggleFavorite.onSettled` flips the queue flag from a pre-mutation snapshot → desync on rapid double-tap (`queries.ts:166-185`).
- Home renders `latestAlbums` with hardcoded `songCount={0}` and ignores `*_thumb` fields (`(home)/index.tsx:232`).
- Two sources of truth for identity: `queryKeys.home(currentUserId())` in `useHome` vs `queryKeys.home(user?.id)` in `onRefresh` (`queries.ts:44`, `(home)/index.tsx:65`).

### 2.5 Type safety — `any` / `unknown` audit

`tsc` passes, but **37 explicit `any` + ~40 `as unknown as` casts** remain (AGENTS.md: "No `any` types - use proper typing").

| File | Lines |
|---|---|
| `lib/db/database.ts` | 117, 125, 177, 187, 237, 318 (`getAllAsync<any>`, `Promise<any[]>`, `rowToSong(row: any)`) |
| `providers/admob-provider.tsx` | 6, 7, 8, 9, 99 |
| `components/ui/input.tsx` | 113, 118, 321, 427, 432 |
| `components/ui/button.tsx` | 213, 234 |
| `components/ui/input-otp.tsx` | 150, 159 |
| `components/ui/link.tsx` | 64 |
| `components/ui/progress.tsx` | 139 |
| `components/ui/sheet.tsx` | 98 |
| `components/ui/audio-player.tsx` | 20 |
| `app/onboarding.tsx` | 45, 71 |
| `app/(tabs)/search/index.tsx` | 267, 272, 273, 275 |
| `app/(tabs)/(home)/playlists/index.tsx` | 49 |
| `app/auth/login.tsx` | 138 |
| `app/(tabs)/library/index.tsx` | 143, 150, 157 |
| `components/CustomTabBar.tsx` | 44 |
| `lib/api/apiMethods.ts` | 34 cast sites |
| `lib/store/usePlayerStore.ts` | 171, 174 |
| `lib/api/queries.ts` | 116 |

### 2.6 Backend review

**Already hardened (verified by reading):** `checkSignSalt` uses prepared statements + package/sign validation + live user status check (`function.php:287`); `getData.php` / `processData.php` use prepared statements and table whitelists; `login_db.php` uses `password_verify` + `session_regenerate_id` + per-username throttle; `stream.php` has HMAC + `hash_equals` + Range + 416 + 50 MB cap; CORS is origin-whitelisted (`includes/cors.php`).

**Remaining backend issues:**

| # | Issue | Location |
|---|---|---|
| F1 | N+1 favourites per song row | `api.php:135`, `function.php:11` |
| F2 | Malformed `WHERE` in album search | `api.php:1214` |
| F3 | `single_song` mutates views on read | `api.php:1060-1085` |
| F4 | Duplicate-email check never triggers | `api.php:2090` |
| F5 | Hardcoded duplicated stream secret | `api.php:99`, `stream.php:36` |
| F6 | Unknown `method_name` → empty body | `api.php:2428` |
| F7 | Double `checkSignSalt` for unknown methods | `api.php:2429` |
| F8 | `addslashes()` instead of prepared statements | `api.php:1411,1426,1427,1446,1453` |
| F9 | `$column` not whitelisted in `toggle_status` | `processData.php:69` |
| F10 | Illegal `<Directory>` in `.htaccess` | `backend/.htaccess` |
| F11 | Migration broken + unwired into setup docs | `migrations/` |
| F12 | `install/` tracked in git and shipped | `backend/install/` |
| F13 | Dev artifacts in deployable root incl. unauthenticated DB probe | `check_count.php`, `verification.php`, `seed.php`, `import_*`, `TESTING.md` |
| F14 | `error_reporting(0)` globally hides real SQL failures | `connection.php:2-3` |
| F15 | `session.cookie_secure=1` breaks local HTTP admin login | `connection.php:7` |
| F16 | 88 raw `mysqli_query`; ~12 interpolate request data | `api.php` |
| F17 | No caching/ETag; no `LIMIT` on `tbl_banner` | `api.php:154` |
| F18 | **No secondary indexes anywhere** | live DB introspection |
| F19 | **`tbl_push_tokens` missing** → `save_push_token` fails silently | `SHOW TABLES` |

---

## 3. Decisions taken

| Decision | Choice |
|---|---|
| AdMob unit IDs | **Keep Google test IDs** in `app.json` + `.env` for testing; still resolve from backend `app_details` at runtime when present |
| Config source of truth | **`process.env.EXPO_PUBLIC_*` first**, `Constants.expoConfig.extra` as fallback |
| Package manager | `npm` (locked) |
| Verification gate | `node node_modules/typescript/lib/tsc.js --noEmit` + scoped `eslint` after each phase |

---

## 4. Phases

### Phase 0 — Baseline & database (current)

1. Preserve prior plan as `plan-legacy.md`.
2. Rewrite `backend/migrations/add_indexes.sql`:
   - remove the non-existent `tbl_banner_songs` index;
   - add every missing hot-path index (users, favourites, mp3, mp3_views, album, rating, reports, active_log, playlist, push_tokens);
   - keep `CREATE INDEX IF NOT EXISTS` (supported by MariaDB ≥ 10.1.4).
3. Create `backend/migrations/002_create_tbl_push_tokens.sql` and **apply it** — A19/F19.
4. Apply migration to `online_mp3_app_buyer`, verify via `information_schema.STATISTICS`.
5. Re-check `tsc` + ESLint to confirm the baseline is unchanged.
6. Document the migration step in `README.md` and `backend/TESTING.md`.

### Phase 1 — P0 bug fixes (mobile + backend)

| Fix | Files |
|---|---|
| A1 + A11 | `lib/db/database.ts` — `getAllPlaylists` returns `songCount` via `LEFT JOIN playlist_songs`; persist `Song` before `logRecentPlay`; `getRecentPlays` → `GROUP BY s.id` (`MAX(rp.playedAt)`); index `recent_plays(playedAt)` |
| A2 + A3 | Rewrite `providers/admob-provider.tsx` — typed top-level `useInterstitialAd`, real `<BannerAd>` rendering, play-counter honouring `interstitialClickInterval`. **Test IDs retained.** |
| A4 + A19 | Add `onesignal_app_id` to backend `app_details`; call `api.savePushToken()` after OneSignal login |
| A5 | `lib/api/apiConfig.ts` — read `process.env.EXPO_PUBLIC_*` first, `extra` fallback |
| A6 | `ForceUpdateModal` — working dismiss + persisted dismissed-version |
| A7 | `queueSlice.skipToNext` reports "no next"; `playbackController.playNextTrack` honours `ended` |
| A8 | Replace text/icon `useColor('muted')` with `mutedForeground` in `PlayerBar`, `QueueSheet`, `ui/tabs.tsx` |
| A9 + A10 | Move `SongContextMenu` to a viewport-anchored `Modal`; convert Home to a single `FlatList` with `ListHeaderComponent` |
| A12 | Wire favourite toggle, add-to-playlist sheet, and report dialog |
| A13 | Include `bannerSongsQuery.isPending` in the empty-state guard |
| A14 + A15 | Gate search queries on `selectedTab`; clear `debouncedQuery` below 2 chars |
| A16 + F3 | Fix `api.php:1214`; make view tracking opt-in via `track_view=1` |
| A17 + F10 | Replace `<Directory>` with `<FilesMatch "install/">` |
| A18 + F6 + F7 | Proper JSON error for unknown methods; drop the second `checkSignSalt` |
| F4 | Fix the duplicate-email comparison |

### Phase 2 — Performance & caching

1. **C1** — convert all 9 full-store subscriptions to selectors / module-level helpers.
2. **C2** — `build_song_row()` takes the pre-fetched `$favourites` map; remove per-row `is_favourite()`.
3. **C3** — home → ≤6 queries: one batched banner-song query, single favourites fetch, explicit columns, drop `mp3_description` from list rows.
4. **C4 + F16** — explicit column lists + prepared statements on remaining interpolated queries.
5. **C6** — `recent_plays(playedAt)` index + prune on cold start instead of every play.
6. **C8** — delete the redundant custom persist storage.
7. **C10 + C11** — `AbortController` timeout + React Query `signal`; `ETag`/`Cache-Control` on list responses; wire `api_cache` as persisted cache for the home payload.
8. **C12** — single typed SDK import, no `require()`.
9. **C13** — cancel `getRecentPlays` on unmount; shared `useRecentPlays` hook.
10. **C9** — bounded, self-pruning rate-limit store.
11. **F17** — `LIMIT` on banner query.

### Phase 3 — Type safety (0 `any`, no unknown leakage)

1. `lib/api/validators.ts` with narrowing guards → remove all 34 `as unknown as` casts.
2. `lib/db/types.ts` (`SongRow`, `PlaylistRow`, `ApiCacheRow`) → typed `rowToSong`, `getAllPlaylists`.
3. Typed AdMob SDK surface → remove 4 module-level `any`.
4. Replace `(e: any)` with proper RN event types across `components/ui/*`; `useRef<FlatList<OnboardingStep>>`; `ViewToken[]`.
5. Remove router `as any` casts after regenerating typed routes.
6. `eslint.config.js` → `@typescript-eslint/no-explicit-any: 'error'`.

### Phase 4 — Completeness & polish

1. Pagination via `useInfiniteQuery` + `onEndReached` on Home / Library / Favorites / Albums / Artists / Search.
2. Wire unused APIs: server playlists screen, rating UI, report dialog, download counter.
3. Delete dead code: `CustomTabBar.tsx`, `ui/audio-player.tsx`, `ui/audio-waveform.tsx`, `ui/parallax-scrollview.tsx`, `ui/avoid-keyboard.tsx`, `ui/alert-dialog.tsx` (after final usage check), `lib/player/useAudioService.ts`, 8 deprecated `apiMethods` entries, `useSong`.
4. Fix or delete `app/(tabs)/_layout.web.tsx`.
5. Clear all 96 lint warnings; add `mobile/.env.example`; correct `README.md`.
6. Backend hygiene: relocate dev artifacts out of the deployable root; read stream secret from `.env`.
7. Add `jest-expo` + tests for `apiAdapter`, `database.ts` mappers, `queueSlice` end-of-queue, `queryKeys`.

### Files to create

`lib/api/validators.ts` · `lib/db/types.ts` · `hooks/useRecentPlays.ts` · `components/AddToPlaylistSheet.tsx` · `components/ReportSongDialog.tsx` · `components/AdBanner.tsx` · `mobile/.env.example` · `__tests__/*` · `backend/migrations/002_*.sql`

### Files to delete

`components/CustomTabBar.tsx` · `lib/player/useAudioService.ts` · `components/ui/audio-player.tsx` · `components/ui/audio-waveform.tsx` · `components/ui/parallax-scrollview.tsx` · `components/ui/avoid-keyboard.tsx` · `components/ui/alert-dialog.tsx` (pending usage check)

---

## 5. Verification log

| Step | Result |
|---|---|
| `tsc --noEmit` (baseline) | 0 errors |
| ESLint `app components lib providers hooks widgets` (baseline) | 0 errors, ~96 warnings |
| DB index introspection (baseline) | PRIMARY keys only — **no secondary indexes** |
| `SHOW TABLES` (baseline) | 16 tables — **`tbl_push_tokens` missing** |
| Phase 0: `add_indexes.sql` rewritten | ✅ done (idempotent, EXPLAIN-verified) |
| Phase 0: migration applied + verified | ✅ 28 indexes live; `SHOW INDEX` verified |
| Phase 0: `tsc` + ESLint re-check | ✅ tsc 0 errors; ESLint 0 errors / 9 real warnings |
| Smoke test (baseline) | ✅ 26 passed / 0 failed / exit 0 (A19 fixed, A18 known-issue) |
| Migration `002` | duplicates `001` — superseded by `add_indexes.sql` |
| **Dev API failure (user-reported)** | ✅ ROOT CAUSE: `apiConfig.ts` never read `process.env.EXPO_PUBLIC_*` → fell back to `app.json` `http://localhost:8000` (unreachable from device). Fixed: env vars first, `extra` fallback. Added `mobile/.env.example` (LAN IP + emulator `10.0.2.2` guidance). Backend verified healthy over LAN (smoke 26/0 via `http://10.107.19.4:8000`). CORS updated for Metro 8081 + private-LAN wildcard origins (verified 204 preflights). `api.ts` fetch now has a 15s `AbortController` timeout with clear error messages. |
| Lint cleanup (home + search) | ✅ home: stable module-level `EMPTY_*` constants replace unstable `?? []` fallbacks (memo-dep churn gone); removed unused `useEffect` import; search: removed unused `user`/`useAuthStore` import. Scoped ESLint: 0 errors / 0 warnings |
| **A18 (unknown method)** | ✅ FIXED in `api.php` (~line 2428): returns JSON error envelope `{ONLINE_MP3:[{msg,success:'-1'}]}` with HTTP 400 instead of falling through to second `checkSignSalt()` (HTTP 200, empty body). `$A18_KNOWN_ISSUE=false` → smoke **27 passed / 0 failed / exit 0 (ALL GREEN)** |
| React Query migration (working tree) | ✅ verified — queries/queryClient/queryKeys/provider wired, ~10 screens migrated, no dangling `useApiStore` refs, `getHomeAll` single-request, tsc 0 errors |

### Next (Phase 1 P0)
1. F1 — N+1 `is_favourite` (batch via single query)
2. F2 — album search COUNT invalid WHERE at `api.php:1214`
3. F3 — `single_song` view inflation
