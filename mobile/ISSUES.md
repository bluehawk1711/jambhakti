# Mobile App Bug Report

## Status: ALL FIXED (Audio System) + Double Headers + Full Audit (2026-09-26)

Verification for the 2026-09-26 wave: `tsc --noEmit` clean, `eslint app components lib` clean (0 errors, 0 warnings).

---

## Audio System Issues (FIXED)

### 1. ExpoAudioService.getPlaybackStatus() returns didJustFinish: false always — FIXED
**File:** `lib/player/ExpoAudioService.ts`  
**Fix:** Added `didJustFinish` tracking via `addListener('playbackStatusUpdate')` callback.

### 2. Song end detection logic is dead code — FIXED
**File:** `lib/player/AudioProvider.tsx`  
**Fix:** Rewrote to use `expoAudioService.addListener()` callback for `didJustFinish` detection.

### 3. Skip buttons don't load audio — FIXED
**File:** `app/player/index.tsx`  
**Fix:** Added `expoAudioService.load(nextTrack.uri)` and `expoAudioService.play()` calls after skip.

### 4. Play/pause race condition (Player Screen) — FIXED
**File:** `app/player/index.tsx`  
**Fix:** Read state from `usePlayerStore.getState()` AFTER toggle.

### 5. Play/pause race condition (Player Bar) — FIXED
**File:** `components/PlayerBar.tsx`  
**Fix:** Same approach — read state after toggle, call service based on new state.

### 6. Widget control buttons non-functional — FIXED
**Files:** `widgets/NowPlayingWidget.tsx`, `widgets/QuickPlayWidget.tsx`  
**Fix:** Replaced emoji `Text` with `<Button target="prev/toggle/next">` components.

### 7. Duplicate import of expoAudioService — FIXED
**File:** `lib/player/AudioProvider.tsx`  
**Fix:** Removed duplicate import.

### 8. Sleep timer not restored in store — FIXED
**File:** `lib/player/sleepTimer.ts`  
**Fix:** Added `store.setSleepTimer(remaining)` call before creating setTimeout.

### 9. getCurrentTrack() as selector defeats memoization — FIXED
**Files:** `app/player/index.tsx`, `components/PlayerBar.tsx`  
**Fix:** Changed to `usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null)`.

### 10. Shuffle can pick same track — FIXED
**File:** `lib/store/slices/queueSlice.ts`  
**Fix:** Added `do...while` loop that ensures `nextIndex !== queue.currentIndex`.

### 11. KeyExtractor uses index in QueueSheet — FIXED
**File:** `components/QueueSheet.tsx`  
**Fix:** Changed to `keyExtractor={(item) => item.id}`.

### 12. Fake hook violates rules of hooks — FIXED
**File:** `lib/player/useAudioService.ts`  
**Fix:** Renamed to `getAudioService()`.

### 13. Dead variable in player screen — FIXED
**File:** `app/player/index.tsx`  
**Fix:** Removed dead variable.

### 14. Dead import in tabs layout — FIXED
**File:** `app/(tabs)/_layout.tsx`  
**Fix:** Removed `Badge` from destructuring. Changed `red` to alias for `primary`.

### 15. Dead import in QueueSheet — FIXED
**File:** `components/QueueSheet.tsx`  
**Fix:** `destructive` is now used in the Clear button's text color.

### 16. Empty OneSignal app ID — CONFIG ISSUE
**File:** `app.json`  
**Status:** Config issue only — user must provide their own OneSignal App ID.

---

## New Fixes Applied (2026-09-10)

### 17. Cover art not displaying — FIXED
**File:** `components/MusicList.tsx`  
**Problem:** Songs showed gradient placeholder instead of actual cover art.  
**Fix:** Changed from gradient `<View>` to `<Image source={{ uri: song.artwork }}>` with fallback.

### 18. Player heart button not working — FIXED
**File:** `app/player/index.tsx`  
**Problem:** Heart button showed outline always, never toggled favorites.  
**Fix:** Added `onPress={toggleFavorite}` with `filled` prop based on `isFavorite` state.

### 19. Home screen dead buttons — FIXED
**File:** `app/(tabs)/(home)/index.tsx`  
**Problem:** Liked Songs, Playlists, Albums, Artists buttons had no navigation.  
**Fix:** Liked Songs → `/favorites`, others show "Coming Soon" alert.

### 20. Library screen showing mock data — FIXED
**File:** `app/(tabs)/library/index.tsx`  
**Problem:** Hardcoded categories and stats instead of real data.  
**Fix:** Dynamic stats from Zustand stores (favorites, allSongs, recent plays).

### 21. Missing layout files — FIXED
**Files:** `app/(tabs)/albums/_layout.tsx`, `app/(tabs)/favorites/_layout.tsx`, `app/(tabs)/profile/_layout.tsx`  
**Problem:** Missing layout files caused Expo Router errors.  
**Fix:** Added minimal Stack layout for each tab.

### 22. Theme system not adopted — FIXED
**Files:** All 15+ screens + shared components  
**Problem:** Hardcoded colors (`#000`, `#fff`) instead of theme system.  
**Fix:** Converted all screens to use `useColor()` hook from BNA UI theme.

### 23. Search no debounce — FIXED
**File:** `app/(tabs)/search/index.tsx`  
**Problem:** API called on every keystroke.  
**Fix:** Added 400ms debounce with min 2 chars.

### 24. iOS widgets data bridge missing — FIXED
**File:** `lib/widgetBridge.ts`  
**Problem:** Widgets had no data source.  
**Fix:** Created bridge that subscribes to player store, pushes track info to widgets, handles button interactions.

### 25. AdMob not integrated — FIXED
**File:** `providers/admob-provider.tsx`  
**Problem:** No ad integration.  
**Fix:** Created AdMobProvider with interstitial ads + consent flow.

### 26. Push notifications not integrated — FIXED
**File:** `providers/onesignal-provider.tsx`  
**Problem:** No push notification support.  
**Fix:** Created OneSignalProvider with auto-login by userId.

### 27. Forgot password screen missing — FIXED
**File:** `app/auth/forgot-password.tsx`  
**Problem:** No way to reset password.  
**Fix:** New screen with email input, linked from login screen.

---

## Remaining Config Issues

| Issue | Status |
|-------|--------|
| OneSignal App ID empty | User must provide in `.env` |
| AdMob App ID | User must provide in `.env` |
| API URL | User must configure in `.env` |

---

## Double-Header Fixes (2026-09-26)

### 28. Settings screen rendered two headers — FIXED
**File:** `app/settings/_layout.tsx`
**Problem:** Native large-title header shown *on top of* the screen's own `ScreenHeader`.
**Fix:** Layout now uses `headerShown: false`; the custom header is the only one.

### 29. Search screen rendered two headers — FIXED
**File:** `app/(tabs)/search/_layout.tsx`
**Problem:** Native header (with native search bar) stacked above the screen's `ScreenHeader`.
**Fix:** Native header hidden; `SearchProvider` kept in the layout.

### 30. Search input missing on Android/iOS — FIXED
**File:** `app/(tabs)/search/index.tsx`
**Problem:** The in-page search input was web-only because native relied on the (now removed) header search bar.
**Fix:** In-page input renders on all platforms; unused `Platform` import removed.

---

## Full Audit Fixes (2026-09-26)

### 31. Expired signed stream URLs permanently killed playback — FIXED
**Files:** `lib/player/playbackController.ts`, `lib/player/AudioProvider.tsx`
**Problem:** `trackRefresh.ts` existed but was only used at app launch. A signed URL (`stream.php?token=`) expiring mid-session surfaced an unrecoverable error state.
**Fix:** Error path now attempts one URL refresh per failure (`recoverWithFreshUrl`) before showing the retryable error. `playbackController.retry()` and `togglePlay()` share the same recovery path. A re-entrancy guard prevents concurrent recovery attempts.

### 32. Lock screen: no ±10s seek + redundant media-session re-activation — FIXED
**Files:** `lib/player/ExpoAudioService.ts`
**Problem:** expo-audio's `showSeekForward/showSeekBackward` options were unused; notification/lock screen only had play/pause/next/prev.
**Fix:** Lock screen now exposes seek buttons matching in-app controls. Added `updateLockScreenMetadata()` for metadata-only refresh; lock-screen cleanup now also fires when the queue ends or is cleared (notification no longer lingers after playback stops).

### 33. Playback speed + sleep timer were dead code — FIXED
**Files:** `app/player/index.tsx`, `lib/player/sleepTimer.ts`, `components/ui/option-sheet.tsx` (new)
**Problem:** `setPlaybackRate` and the full sleep-timer module had zero UI.
**Fix:** Player screen bottom row now has speed (Gauge) and sleep-timer (Moon) buttons opening a reusable `OptionSheet` picker. Sleep timer shows a live countdown and toast feedback; selection persists via the store.

### 34. Auth validation hardcoded English, duplicated per screen — FIXED
**Files:** `lib/validation.ts` (new), `app/auth/login.tsx`, `app/auth/register.tsx`, `lib/i18n/*`
**Problem:** Login/register/forgot each hand-rolled regexes and English-only messages.
**Fix:** Shared `validateEmail/validatePassword/validateName` + `translateError` helper; all auth strings moved to i18n (EN + HI). `t()` gained `{param}` interpolation.

### 35. No password strength feedback — FIXED
**Files:** `lib/validation.ts`, `app/auth/register.tsx`
**Fix:** Heuristic 0–3 strength score (length + character classes) rendered as a 4-bar meter with localized labels.

### 36. Change password impossible from the app — FIXED
**Files:** `app/(tabs)/profile/edit.tsx`, `components/ui/input/input.tsx`
**Problem:** `api.updateProfile` accepts an optional password param but no screen exposed it.
**Fix:** Optional "New password" field in Edit Profile (validated, i18n'd, distinct success toast). `Input` gained a backwards-compatible `sublabel` prop for the helper line.

### 37. Report-a-song API unreachable — FIXED
**Files:** `components/SongContextMenu.tsx`
**Problem:** `api.reportSong` existed; the context menu's report item was never rendered.
**Fix:** Report item now renders when the song has a server id and the user is signed in; opens an `OptionSheet` reason picker and submits via `api.reportSong` with toast feedback.

### 38. `formatTime` duplicated in 3 files — FIXED
**Files:** `lib/formatTime.ts` (new), `app/player/index.tsx`, `components/MusicListItem.tsx`
**Fix:** Single implementation; also handles hours and non-finite input (the copies did not).

### 39. Dangerous dead `CompatSlice` in the player store — REMOVED
**Files:** `lib/store/usePlayerStore.ts`, `lib/store/slices/playbackSlice.ts`
**Problem:** `togglePlayPause/seekTo/next/previous` mutated store state without touching audio — calling them would desync UI from the player. `playSong` moved into `playbackSlice` where it belongs.

### 40. Dead code removed
- `useSong` hook (`lib/api/queries.ts`) — unused
- `components/ui/audio-player.tsx`, `components/ui/audio-waveform.tsx` — unreferenced

### 41. Hardcoded colors breaking dark-mode consistency — PARTIALLY FIXED
**Files:** `theme/colors.ts`, `components/ui/option-sheet.tsx`, `components/SongContextMenu.tsx`, `components/QueueSheet.tsx`, `components/PlayerBar.tsx`, `app/player/index.tsx`
**Fix:** Added a themed `overlay` scrim token; migrated context-menu/option-sheet scrims, QueueSheet clear-button text, player error card (`#ef4444` → `error` token), PlayerBar elevation shadows (foreground-tinted instead of pure black).
**Remaining:** `rgba(0,0,0,0.5)` scrims in `app/settings/index.tsx`, `components/AddToPlaylistSheet.tsx`, `components/ApiUrlButton.tsx`; `borderColor: '#fff'` play-dot in `PlayerBar.tsx` (intentional contrast on artwork).

---

## Player Polish & Queue Fixes (2026-09-28)

### 42. Waveform seek bar was static — no motion — FIXED
**File:** `components/player/WaveformSeekBar.tsx`
**Problem:** The player's waveform seek bar was a static graphic — it felt dead next to an otherwise animated player.
**Fix:** A single shared-value clock loops 0→1 (1600ms linear, seamless sine wrap); each memoized `WaveBar` derives `scaleY = 1 + 0.09 · sin(clock·2π + i·0.6)` for a GPU-composited travelling pulse. Pulses ONLY while playing (new optional `isPlaying` prop), settles to resting heights over 400ms on pause, fully disabled under reduced-motion. Position ticks re-render only the bars whose played-color flips.

### 43. Background blur halo clipped to a lens shape and sat too low — FIXED
**File:** `app/player/index.tsx`
**Problem:** The halo behind the album art was a circle (`borderRadius: ALBUM_SIZE * 0.9`) with a −20px offset — it clipped to a lens shape and covered too little area, sitting too close to the artwork.
**Fix:** Rounded square (`borderRadius: 36`) on the same `ALBUM_SIZE * 1.8` box so the corners fill more area, lifted to −64px (44px higher than before).

### 44. No repeat button in the player UI + no mode feedback — FIXED
**Files:** `app/player/index.tsx`, `lib/i18n/en.ts`, `lib/i18n/hi.ts`
**Problem:** `settingsSlice.toggleRepeat` was dead code — no UI button existed to trigger it — and neither shuffle nor repeat told the user the resulting mode. (Shuffle/repeat mutual exclusivity was already store-enforced in `lib/store/slices/settingsSlice.ts`, just unreachable.)
**Fix:** Repeat button added to the control row (shuffle · prev · PLAY · next · repeat) using lucide `Repeat`/`Repeat1` (`Repeat1` when mode = 'one', primary when active); the lyrics mic moved to the secondary row (speed · sleep · lyrics · queue · share). New `handleRepeat` + updated `handleShuffle` call `triggerHaptic('selection')`, fire the store toggle, read the result via `usePlayerStore.getState()` and show a **bottom-positioned** toast (1500ms): "Shuffle on"/"Shuffle off", "Repeat all"/"Repeat one"/"Repeat off". New i18n keys `player.shuffleOn/shuffleOff/repeatAll/repeatOne/repeatOff` (EN + HI).

### 45. Toast system was top-position only — FIXED
**File:** `components/ui/toast.tsx`
**Problem:** Every toast stacked under the status bar; there was no way to show feedback near the bottom of the screen (e.g. player mode toggles).
**Fix:** `ToastData` gained `position?: 'top' | 'bottom'`. `'bottom'` pins the pill at 80% of screen height and slides it UP into place (top keeps the under-status-bar stack sliding down). Stack indices are grouped per position so top and bottom toasts never offset each other. Variants, swipe-dismiss, max 2, reduce-motion and no-spring behavior unchanged.

### 46. Queue reordering was chevron-only — FIXED
**Files:** `components/QueueSheet.tsx`, `components/ui/sortable-list/` (new: `SortableList.tsx`, `SortableItem.tsx`, `types.ts`), `lib/store/slices/queueSlice.ts`
**Problem:** Reordering the queue required tapping move-up/move-down chevrons (an "reorder mode") — slow and clunky for long queues.
**Fix:** Full drag-to-sort via a new worklet-driven `SortableList`: long-press 500ms lifts a row, drag to reorder with edge auto-scroll, `triggerHaptic` on lift/drop (`scheduleOnRN` from react-native-worklets). `onDragEnd` → new `queueSlice.reorderQueue(order)` validates the permutation, calls `resetShuffleHistory()`, rebuilds tracks and remaps `currentIndex` so the SAME track keeps playing (no audio reload). `ArrowUpDown`/`ChevronUp`/`ChevronDown` and `moveTrack` removed; QueueSheet also gained a header X dismiss button (`router.back()` + haptic) and a centered empty state.
