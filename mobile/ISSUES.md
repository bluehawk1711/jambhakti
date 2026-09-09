# Audio System Bug Report

## Status: ALL FIXED

## Critical Issues (Breaking Functionality)

### 1. ExpoAudioService.getPlaybackStatus() returns didJustFinish: false always — FIXED
**File:** `lib/player/ExpoAudioService.ts`  
**Problem:** The method hardcodes `isBuffering: false` and `didJustFinish: false` instead of reading from the actual player status.  
**Fix:** Added `didJustFinish` tracking via `addListener('playbackStatusUpdate')` callback. Added `resetDidJustFinish()` and `checkDidJustFinish()` methods.

### 2. Song end detection logic is dead code — FIXED
**File:** `lib/player/AudioProvider.tsx`  
**Problem:** The `didJustFinish` check relied on `getPlaybackStatus()` which always returned false.  
**Fix:** Rewrote to use `expoAudioService.addListener()` callback for `didJustFinish` detection instead of polling. Listener fires immediately on track end.

### 3. Skip buttons don't load audio — FIXED
**File:** `app/player/index.tsx`  
**Problem:** `handleNext` and `handlePrevious` only updated store index but never called `expoAudioService.load()` or `expoAudioService.play()`.  
**Fix:** Added `expoAudioService.load(nextTrack.uri)` and `expoAudioService.play()` calls after skipToNext/skipToPrevious, plus `setActiveForLockScreen()` for lock screen metadata.

### 4. Play/pause race condition (Player Screen) — FIXED
**File:** `app/player/index.tsx`  
**Problem:** Read `playback.state` from render closure BEFORE calling `togglePlayPause()`, then made service calls based on stale state.  
**Fix:** Read state from `usePlayerStore.getState()` AFTER toggle, then call `expoAudioService.play()` or `expoAudioService.pause()` based on the NEW state.

### 5. Play/pause race condition (Player Bar) — FIXED
**File:** `components/PlayerBar.tsx`  
**Problem:** Same race condition as player screen.  
**Fix:** Same approach — read state after toggle, call service based on new state.

### 6. Widget control buttons non-functional — FIXED
**Files:** 
- `widgets/NowPlayingWidget.tsx`
- `widgets/QuickPlayWidget.tsx`  
**Problem:** Prev/Play/Next buttons were just emoji `Text` elements with no handlers.  
**Fix:** Replaced with `<Button target="prev">`, `<Button target="toggle">`, `<Button target="next">` components that trigger native widget intents.

## High Priority Issues

### 7. Duplicate import of expoAudioService — FIXED
**File:** `lib/player/AudioProvider.tsx`  
**Problem:** Two imports of the same module with different names.  
**Fix:** Removed duplicate import. Single import used throughout.

### 8. Sleep timer not restored in store — FIXED
**File:** `lib/player/sleepTimer.ts`  
**Problem:** `restoreSleepTimer()` created setTimeout but didn't update the store.  
**Fix:** Added `store.setSleepTimer(remaining)` call before creating the setTimeout, so store reflects correct `endsAt` timestamp.

### 9. getCurrentTrack() as selector defeats memoization — FIXED
**Files:**
- `app/player/index.tsx`
- `components/PlayerBar.tsx`  
**Problem:** `usePlayerStore((s) => s.getCurrentTrack())` called function on every render, creating new references.  
**Fix:** Changed to `usePlayerStore((s) => s.queue.tracks[s.queue.currentIndex] || null)` — direct array access, no function call.

### 10. Shuffle can pick same track — FIXED
**File:** `lib/store/slices/queueSlice.ts`  
**Problem:** `Math.floor(Math.random() * queue.tracks.length)` could select current index.  
**Fix:** Added `do...while` loop that ensures `nextIndex !== queue.currentIndex`. Handles single-track queue as edge case.

### 11. KeyExtractor uses index in QueueSheet — FIXED
**File:** `components/QueueSheet.tsx`  
**Problem:** `${item.id}-${index}` caused keys to change on reorder.  
**Fix:** Changed to `keyExtractor={(item) => item.id}` — stable keys.

### 12. Fake hook violates rules of hooks — FIXED
**File:** `lib/player/useAudioService.ts`  
**Problem:** Function named `useAudioService` didn't call any hooks.  
**Fix:** Renamed to `getAudioService()` — no longer violates rules of hooks.

## Low Priority Issues

### 13. Dead variable in player screen — FIXED
**File:** `app/player/index.tsx`  
**Problem:** `const store = usePlayerStore.getState()` assigned but never used.  
**Fix:** Removed dead variable.

### 14. Dead import in tabs layout — FIXED
**File:** `app/(tabs)/_layout.tsx`  
**Problem:** `red` color imported but never used. `Badge` destructured but never used.  
**Fix:** Removed `Badge` from destructuring. Changed `red` to alias for `primary` (used for `badgeBackgroundColor`).

### 15. Dead import in QueueSheet — FIXED
**File:** `components/QueueSheet.tsx`  
**Problem:** `destructive` color imported but never used in render.  
**Fix:** `destructive` is now used in the Clear button's text color.

### 16. Empty OneSignal app ID
**File:** `app.json`  
**Problem:** `onesignalAppId` is empty string.  
**Status:** Config issue only — user must provide their own OneSignal App ID.
