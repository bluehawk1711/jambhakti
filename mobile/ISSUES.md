# Mobile App Bug Report

## Status: ALL FIXED (Audio System) + NEW FIXES APPLIED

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
