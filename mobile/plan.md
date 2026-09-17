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

**Verification gate after each phase:** `pnpm run typecheck` + `pnpm run lint`

---

## Status

- [x] P0.1 playbackController ✅ `lib/player/playbackController.ts` — owns load/play/pause/next/prev/lockscreen/seek/rate/volume; auto-loads on playSong signal (re-tap safe) + track-id change (skip/jump/removal/auto-advance); re-entrancy guarded; armed after persist hydration so restored queues don't auto-play
- [x] P0.2 rewire PlayerBar / PlayerScreen / QueueSheet / widgetBridge ✅ all 4 call playbackController now; AudioProvider inits it and syncs real buffering/error; PlayerBar + QueueSheet + PlayerScreen deleted their duplicated audio logic; PlayerScreen seek uses onLayout-measured width (was hardcoded width-60)
- [x] P0.3 MusicList double-play, dead trackRefresh, real buffering ✅ onSongPress replaces playback (no `||` trap); deleted refreshTrackUrl + loadTrackWithRetry; isBuffering + error now flow from expo-audio status into store ('buffering' state surfaces)
- [x] P0.4 search dead rows + stale guard ✅ server-side searchArtists/searchAlbums added to apiMethods; artist/album rows navigate; debounce effect covers tab switch; monotonic requestSeq guard kills stale responses
- [ ] P1.5 react-query install + provider
- [ ] P1.6 RQ hooks conversion
- [ ] P1.7 optimistic favorites
- [ ] P1.8 perf fixes (ticks, persist, banners, images)
- [ ] P2.9 seek drag + speed + sleep timer UI
- [ ] P2.10 queue reorder + context menu
- [ ] P2.11 search recents + pagination
- [ ] P2.12 remove downloads + rating UI
- [ ] P3.13 icons + colors
- [ ] P3.14 skeletons + toasts + haptics
- [ ] P3.15 tabs 7→5 + a11y

**P0 verification:** `tsc --noEmit` clean ✅ · eslint on all touched files: 0 errors ✅
(pre-existing repo-wide lint debt in BNA UI files + player rotation refs noted for P3)

**Note:** playbackController exposes `setPlaybackRate`/`setVolume` — P2 speed/sleep-timer UI plugs straight in.
