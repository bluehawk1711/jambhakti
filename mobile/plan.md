# Jambhakti Mobile — Full Review & Implementation Plan

> Full audit of `mobile/`: 32 screens, 3 stores, 17 lib modules, player system.
> Status tracking at the bottom. Verified with `tsc --noEmit` (clean baseline).

---

## 1. CRITICAL — Playback broken on the main path

**Tapping a song anywhere never loads audio.** `expoAudioService.load(uri)` is only called
from player-screen skip buttons, QueueSheet taps, and widgets. The main flow is:

```
Tap song → playSong() → setQueue + setPlaybackState('loading') → ...nothing.
'loading' is never consumed. play() on a null player is a no-op.
```

Affected: Home, Search, Favorites, Library, FeaturedCard, PlaylistCard, Album, Artist.
Playback only works via queue sheet / skip buttons / widgets. ISSUES.md marked skips
"FIXED" but missed the primary path.

Related defects:
- `MusicList.tsx`: `onSongPress?.(song, index) || playSong(...)` — if a custom handler is
  passed, playSong also fires (double-play trap).
- 4 components (PlayerBar, PlayerScreen, QueueSheet, widgetBridge) hand-roll
  load/play/pause/lockscreen logic — duplicated, divergent, each with its own race.
- `trackRefresh.loadTrackWithRetry()` dead abstraction — body ignores retry.
- Buffering hardcoded `isBuffering: false`.

**Fix:** one `lib/player/playbackController.ts` that subscribes to the store, auto-loads on
current-track change, and owns play/pause/next/prev/lockscreen/seek. All components call it.

---

## 2. React Query: NOT present

Zero matches for `@tanstack/react-query` / `useQuery` / QueryClient. Today:
- `useApiStore` (Zustand) with manual isLoading/error per action
- Ad-hoc useState+useEffect+api calls in albums, artist, album/[id], home banners

No caching, dedup, retry, stale-while-revalidate, or offline awareness.
Worst symptom: **fetchHome() fires 4 identical `home` API requests** (getHome, getHomeTrending,
getHomeLatestAlbums, getHomeLatestArtists each call apiRequest("home")).

**Fix:** @tanstack/react-query v5 — QueryClientProvider in root layout, queryKeys factory,
hooks (useHome, useCategories, useAlbums, useAlbumSongs, useArtistSongs, useSearchDebounced,
useFavorites, usePlaylists), optimistic favorite mutation, onlineManager wired to NetInfo.
Zustand stays for player/auth/config only.

---

## 3. Performance findings

| # | Issue | Impact |
|---|---|---|
| P1 | `persist` writes entire queue to AsyncStorage on every position tick (~4x/sec) — partialized playback object changes identity each tick | Battery/CPU drain, jank |
| P2 | 4x duplicate home API calls | 4x network + parse on launch |
| P3 | Home banner songs fetched in a sequential for-loop with await per banner | Multi-second home load |
| P4 | setPosition on every audio status tick re-renders PlayerBar + PlayerScreen + QueueSheet | Constant re-render pressure |
| P5 | No pagination — onEndReached supported by MusicList but used by zero screens | Thin content |
| P6 | Mixed RN Image vs expo-image, no cache policy / recyclingKey | Memory spikes |
| P7 | Search: no stale-response guard; artist/album search downloads ALL artists/albums and filters client-side | Wrong results, unscalable |
| P8 | FlatList everywhere, no FlashList | List scroll cost |

---

## 4. Player feature gaps (content richness / advanced options)

| Feature | Status |
|---|---|
| Playback speed | Service supports setRate, state persisted — no UI anywhere |
| Sleep timer | Full logic in sleepTimer.ts — dead code, no UI |
| Seek bar | Tap-only with hardcoded barWidth = width - 60 — no drag gesture |
| Queue reorder | Remove only, no drag-to-reorder, no play-next from queue |
| Synced lyrics | DB has syncedLyrics column — display is static text only |
| Song rating | rateSong API exists — no UI |
| Report / suggest | APIs exist — context menu handlers are no-ops |
| Recent/trending searches | Search empty state is bare text |
| Downloads button | Home shows "Coming Soon" Alert — contradicts locked spec "No offline downloads" → remove |

---

## 5. UI/UX audit (design-taste + mobile-app-ui skills)

**Design Read:** devotional music streaming app for consumers, warm orange brand,
Spotify-adjacent patterns — should feel calm, premium, devotional.

1. Mixed icon families in same tree (Ionicons + lucide) — one family per project rule broken
2. Hardcoded colors breaking theming: #FF6B00, rgba(255,107,0,...), #FFFFFF, rgba(0,0,0,0.4)
3. 7 tabs (max 5) — Albums/Library overlap, Profile/Settings can merge
4. Spinner loading everywhere — no skeletons matching layout shape
5. Inconsistent feedback — Alert.alert in some flows, useToast in others
6. No haptics on key moments despite useHaptics hook existing
7. Accessibility: almost no accessibilityLabel/accessibilityRole; borderline contrast on orange
8. Search rows for artists/albums are dead — no onPress, can't navigate

Keep: NativeTabs, glass sheet, rotating vinyl, favorites hero with stats, long-press multi-select.

---

# Implementation Plan

## P0 — Make playback work (fixes before polish)
1. Create `lib/player/playbackController.ts` — single owner of load/play/pause/next/prev/lockscreen; auto-loads on current-track change (fixes tap-to-play)
2. Rewire PlayerBar, PlayerScreen, QueueSheet, widgetBridge through it; delete 4 duplicated copies
3. Fix MusicList double-play trap; delete loadTrackWithRetry dead code; surface real buffering state
4. Search fixes: navigate artist/album rows, stale-response guard

## P1 — React Query + performance
5. Install @tanstack/react-query v5, QueryClientProvider, queryKeys factory, onlineManager ↔ NetInfo
6. Convert data fetching to RQ hooks; home becomes ONE query (kills the 4x calls)
7. Optimistic favorite mutation replacing manual list-juggling in useApiStore
8. Throttle position ticks (500ms) + exclude playback ticks from persist writes; parallel banner fetch; expo-image everywhere with cache policy

## P2 — Advanced player & content richness
9. Draggable seek bar (Pan gesture, measured width); playback speed UI; sleep timer UI
10. Queue drag-to-reorder + play-next; implement context menu (favorite, report, add-to-playlist)
11. Search: recent searches + trending strip; pagination via onEndReached on song lists
12. Remove Downloads quick access (locked spec); rating UI using rateSong

## P3 — UI/UX polish
13. One icon family; purge hardcoded colors → theme tokens
14. Skeleton loaders matching layouts; unify toast feedback; haptics on play/favorite
15. Consolidate 7 tabs → 5; accessibility labels on all touchables

**Verification gate after each phase:** `npm run typecheck` + `npm run lint`

---

## Status

- [x] P0.1 playbackController ✅ `lib/player/playbackController.ts` — owns load/play/pause/next/prev/lockscreen/seek/rate/volume; auto-loads on playSong signal (re-tap safe) + track-id change (skip/jump/removal/auto-advance); re-entrancy guarded; armed after persist hydration so restored queues don't auto-play
- [x] P0.2 rewire PlayerBar / PlayerScreen / QueueSheet / widgetBridge ✅ all 4 call playbackController now; AudioProvider inits it and syncs real buffering/error; PlayerBar + QueueSheet + PlayerScreen deleted their duplicated audio logic; PlayerScreen seek uses onLayout-measured width (was hardcoded width-60)
- [x] P0.3 MusicList double-play, dead trackRefresh, real buffering ✅ onSongPress replaces playback (no `||` trap); deleted refreshTrackUrl + loadTrackWithRetry; isBuffering + error now flow from expo-audio status into store ('buffering' state surfaces)
- [x] P0.4 search dead rows + stale guard ✅ server-side searchArtists/searchAlbums added to apiMethods; artist/album rows navigate; debounce effect covers tab switch; monotonic requestSeq guard kills stale responses
Status below re-verified against the code during the 2026-09-26 audit wave:

- [x] P1.5 react-query install + provider ✅ `lib/api/queryClient.ts` (staleTime/retry/offlineFirst) + `providers/query-provider.tsx` + NetInfo `onlineManager`
- [x] P1.6 RQ hooks conversion ✅ `lib/api/queries.ts` — home is ONE query (`getHomeAll`), all lists paginated infinite queries
- [x] P1.7 optimistic favorites ✅ `useToggleFavorite` — snapshots every cached list, rolls back on error, syncs the player queue flag
- [x] P1.8 perf fixes ✅ persist write-dedupe (`playerPersistStorage`), parallel banner fetch (`useBannerSongsBatch`), expo-image cachePolicy/recyclingKey on list artwork. Position ticks still flow through the store (deliberate: SeekBar needs them).
- [x] P2.9 seek drag + speed + sleep timer UI ✅ gesture `SeekBar` (Pan + tap, a11y adjustable); speed + sleep timer added 2026-09-26 via `OptionSheet`
- [x] P2.10 queue reorder + context menu ✅ drag-to-sort via `components/ui/sortable-list/` + `queueSlice.reorderQueue(order)` (chevrons/`moveTrack` removed 2026-09-28; play-next + remove kept; same track keeps playing after a drop); context menu fully live incl. report (2026-09-26)
- [~] P2.11 search recents + pagination — pagination ✅ (infinite queries + onEndReached everywhere); recents/trending strip still open
- [~] P2.12 remove downloads + rating UI — Downloads quick-access gone (spec: no offline downloads) ✅; rating UI still open
- [x] P3.13 icons + colors ✅ lucide-only; hardcoded-color sweep mostly done, leftovers tracked in ISSUES.md #41
- [x] P3.14 skeletons + toasts + haptics ✅ `ui/skeleton.tsx` used across async screens, BNA Toast everywhere, `useHaptics` on key interactions
- [x] P3.15 tabs 7→5 + a11y ✅ 4 tabs (home/albums/library/profile) + hidden routes; a11y labels/roles/states on interactive controls

**P0 verification:** `tsc --noEmit` clean ✅ · eslint on all touched files: 0 errors ✅
(pre-existing repo-wide lint debt in BNA UI files + player rotation refs noted for P3)

**Note:** playbackController exposes `setPlaybackRate`/`setVolume` — P2 speed/sleep-timer UI plugs straight in.

---

# Audit Wave (2026-09-26) — full codebase review & implementation

Second complete pass over architecture, audio, API, auth, components, theme.
Research artifacts: expo-audio API surface verified against `node_modules/expo-audio/build/*.d.ts`.
Full fix log with file references lives in `ISSUES.md` (items 28–41).

## Implemented

| Area | Change |
|---|---|
| Streaming resilience | Expired signed URLs now auto-recover: error → `recoverWithFreshUrl()` → reload, once per failure, guarded against re-entrancy (`playbackController.ts`, `AudioProvider.tsx`) |
| Media notification | Lock screen gained ±10s seek (`showSeekForward/Backward`); `updateLockScreenMetadata()` added; notification cleared when queue ends/clears (`ExpoAudioService.ts`) |
| Player UI | Playback speed (0.5×–2×) + sleep timer (5/15/30/60 min, live countdown) wired to the previously dead `setPlaybackRate` / `sleepTimer.ts` via new reusable `OptionSheet` (`components/ui/option-sheet.tsx`) |
| Auth | Shared `lib/validation.ts` (email/password/name + `translateError`), full i18n EN+HI, `t()` interpolation support, password strength meter, submit-on-keyboard-done (`app/auth/login.tsx`, `register.tsx`) |
| Profile | Optional change-password field in Edit Profile using the existing `updateProfile` password param; `Input` gained `sublabel` prop |
| Context menu | Report flow live: reason `OptionSheet` → `api.reportSong`, gated on `song.apiId && userId` (`SongContextMenu.tsx`) |
| Dedup | `lib/formatTime.ts` single source (was 3 copies); `CompatSlice` deleted (its store-only seek/toggle would desync audio); `playSong` moved into `playbackSlice`; unused `useSong`, `ui/audio-player.tsx`, `ui/audio-waveform.tsx` removed |
| Theme | New `overlay` scrim token; migrated option-sheet/context-menu scrims, QueueSheet destructive text, player error card, PlayerBar shadows to theme colors |
| Navigation | Double headers removed: `settings/_layout.tsx` and `(tabs)/search/_layout.tsx` now `headerShown: false`; search input restored on native |

## Verification

- `tsc --noEmit` clean ✅
- `eslint app components lib` — 0 errors, 0 warnings ✅ (single remaining `as any` is in BNA `grouped-input.tsx`, untouched vendor-style file)

## Known limits (not implementable client-side)

- **Account verification flow** — backend has no verification endpoints (all 32 api methods audited). Needs `user_verify` / resend endpoints in `api.php` first.
- **Avatar upload** — no upload endpoint; profile edit updates name/email/phone/password only.

## Remaining backlog (post-audit)

- [ ] Search recents + trending strip on empty search state
- [ ] Rating UI (`api.rateSong` still unused)
- [ ] Migrate remaining `rgba(0,0,0,0.5)` scrims to the `overlay` token (`settings/index.tsx`, `AddToPlaylistSheet.tsx`, `ApiUrlButton.tsx`)
- [ ] `grouped-input.tsx` `as any` cleanup
- [ ] FlashList evaluation for large song lists (P8)

---

# Update Wave (2026-09-28) — queue drag-to-sort, toast positions, player polish

- [x] Queue drag-to-sort + QueueSheet dismiss ✅ new `components/ui/sortable-list/` (`SortableList.tsx`, `SortableItem.tsx`, `types.ts`) — long-press 500ms lift, drag to reorder, edge auto-scroll, worklet-driven (`scheduleOnRN`), `triggerHaptic` on lift/drop. `onDragEnd` → new `queueSlice.reorderQueue(order)` validates the permutation, `resetShuffleHistory()`, rebuilds tracks, remaps `currentIndex` so the SAME track keeps playing (no audio reload). Chevron move-up/down "reorder mode" removed from `QueueSheet.tsx` (~370 lines: 66px rows in 76px slots, header X dismiss, centered empty state)
- [x] Toast position API ✅ `components/ui/toast.tsx` — `ToastData.position?: 'top' | 'bottom'`; bottom pins the pill at 80% of screen height and slides UP (top keeps the under-status-bar stack sliding down); stack indices grouped per position so top+bottom never offset each other. Variants, swipe-dismiss, max 2, reduce-motion unchanged
- [x] Player polish batch ✅ `app/player/index.tsx` (~726 lines): animated waveform seek bar (`components/player/WaveformSeekBar.tsx`, 312 lines — shared 1600ms clock, per-bar `scaleY = 1 + 0.09·sin(...)`, playing-only, 400ms settle, reduced-motion off); blur halo circle → rounded square (radius 36, same `ALBUM_SIZE*1.8` box) lifted −20px → −64px; control row reshuffled to shuffle · prev · PLAY · next · **repeat** with lyrics mic moved to the secondary row (speed · sleep · lyrics · queue · share). NEW `handleRepeat` + updated `handleShuffle` → haptic + store toggle + read via `getState()` + bottom toast (1500ms): "Shuffle on/off", "Repeat all/one/off". Note: shuffle/repeat mutual exclusivity was ALREADY enforced in `settingsSlice.ts` — `toggleRepeat` was dead code with no UI until now. New i18n keys (`player.shuffleOn/shuffleOff/repeatAll/repeatOne/repeatOff`) in `lib/i18n/en.ts` + `hi.ts`

---

# Music-Screen Optimization (2026-09-29) — phases 4–6

- [x] Queue/player skip controls ✅ Mini `PlayerBar` expanded row now carries prev · play · next · minimize (was play · minimize only; gap tightened 10→8, ghost buttons 30px to keep the title readable). `QueueSheet` gained a centered transport footer (prev · play/pause-or-spinner · next) shown while the queue has tracks; list `bottomPadding` dropped from `32 + insets.bottom` to `SPACING.md` because the footer owns the home-indicator area now.
- [x] Widget bridge ✅ `lib/widgetBridge.ts`: QuickPlay's `openFavorites` button target was unhandled (dead "Play Favorites" tap) — now routes to `/favorites` (try/catch for cold-start race). Bridge also pushes the CURRENT store snapshot on init so widgets don't show a stale previous-session state until playback first changes.
- [x] Player screen split <500 lines ✅ `app/player/index.tsx` 739 → **220** lines. Extracted to `components/player/`: `PlayerHeader`, `PlayerBackground` (halo + gradient), `ArtworkDisc` (owns the rotation loop), `ControlRow` (shuffle/repeat toasts self-contained), `BottomActions`, `PlaybackSheets` (speed + sleep OptionSheets + countdown tick), `PlaybackErrorCard`, shared `layout.ts` (window width / `ALBUM_SIZE`). Index is now just store subs + transport handlers + JSX shell.
- **Verification:** `tsc --noEmit` clean ✅ · `npx eslint` on all touched files: 0 ✅ · every mobile file ≤ 500 lines ✅

---

# Home Header Glow (2026-10-02) — top "ray" gradient

- [x] Saffron ray gradient behind the home header ✅ new `components/HomeHeaderGlow.tsx` (113 lines) — static 3-layer glow (top wash + angled top-left hot spot + two rotated light streaks) matching the mockup's top gradient but in brand saffron (`primary`/`accent` tokens via `withOpacity`, no hardcoded hex). Alpha scales with theme (1.0 dark / 0.55 light) so light-mode text contrast holds; rays are 160% wide with soft top/bottom fades so no hard edges; `pointerEvents="none"`, reduce-motion safe (no animation). Mounted as first child in `components/HomeHeader.tsx` (+`overflow: 'hidden'` + `flex: 1` on container so rays clip at the parallax header box and scroll away with it).
- **Verification:** `tsc --noEmit` clean ✅ · `npx eslint` on both files: 0 ✅ · both files ≤ 500 lines ✅

---

# Review + Ads Diagnostics + Auto-Loading + Mini-Player Auto-Extend (2026-10-02)

- [x] Full app review → `ISSUES.md` ✅ new section "Full Review: Performance, Speed & UI/UX (2026-10-02)" — items 47–63 (perf: PlayerBar whole-playback subscription, non-virtualized nested lists, module-scope `Dimensions`, mixed RN/Reanimated, unguarded logs; UI/UX: zero `allowFontScaling`, bare ActivityIndicator vs skeletons, 3/9 screens with pull-to-refresh, a11y label/hitSlop gaps, `rgba` scrims, 500-line table) + expo-doctor section 64–67 (4/21 failures: dual lockfiles, non-square adaptiveIcon assets, direct `expo-dev-menu`, 13 patch-behind packages — last one blocked, npm install broken).
- [x] Ads "inventory empty" diagnosis ✅ config chain proven correct at all 4 layers (env 6/6 test IDs, app.json extra, config-plugin manifest App ID, lib TestIds platform-correct; seeded `tbl_settings` uses test unit ids). Added dev diagnostics: `[ads] config:` snapshot, SDK init success/missing-App-ID warnings, `adsSdk === null` warning (Expo Go/web was fully silent), `[ads] banner not mounted: <reason>`, failure log now includes `code=N`. See ISSUES.md §D for ranked runtime suspects (Play Services / consent / Expo Go / live-DB override).
- [x] Load-more → automatic loading ✅ `useTabBarScrollSync({ onEndReached })` — UI-thread near-bottom detection (`contentSize − layoutMeasurement − y < 600`), armed-once-per-approach + `runOnJS` through a ref-stable dispatch. Home + favorites buttons removed (spinner footers kept); albums/search/artists already automatic via top-level FlatList. `PlayerBar` untouched; other screens' tab-bar behavior unchanged.
- [x] Mini-player auto-extend ✅ new `hooks/useAutoExpandMiniPlayer.ts` (120 ln): auto-extends on tab-bar hide, collapses on show (only what it extended), never fights explicit user clicks (`notifyManualInteraction` until route/track change), persisted `settings.autoExpandMiniPlayer` pref (settingsSlice, default true). Settings gained a **Player** section with `@expo/ui` `Switch` (first import of that package) + haptic + a11y wrapper; `SettingRow` extracted to `components/SettingRow.tsx` with `useColor` (fixes ISSUES #63). i18n keys `settings.player/miniPlayerAuto/miniPlayerAutoSub` EN+HI.
- **Verification:** `npx tsc --noEmit` clean ✅ · `npx eslint app components lib hooks providers` 0 problems ✅ · 500-line lock: PlayerBar 448, settings 449, home 488, favorites 414, SettingRow 83, useAutoExpandMiniPlayer 120, useTabBarScrollSync 99 ✅
- **Caveats:** dev-client rebuild needed if the installed binary predates `@expo/ui`; live `tbl_settings` ad-flag check pending (MySQL down); root `.gitignore` `*.zip` still uncommitted.
