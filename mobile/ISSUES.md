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

---

## Full Review: Performance, Speed & UI/UX (2026-10-02) — FOR REVIEW

**Method:** deep code sweep applying the loaded UI/UX skills (`bna-ui`, `app-ui-design`, `mobile-app-ui-design`, `vercel-react-native-skills`) + `npx expo-doctor`. Baseline verified: `npx tsc --noEmit` clean, `npx eslint app components lib hooks providers` clean.

**Numbering continues from 46. Status legend: OPEN = found not yet fixed, DONE = fixed/completed this wave (2026-10-02).**

### A. Performance & Speed

### 47. PlayerBar re-renders on every position tick — OPEN
**File:** `components/PlayerBar.tsx:58` (also `components/QueueSheet.tsx:36`, `app/player/index.tsx:46`)
**Problem:** Subscribes to the whole `s.playback` object. Position updates ~4×/sec flow through the selector and re-render these heavy components even though only the progress bar needs them. `MusicListItem` does this correctly with primitive selectors.
**Fix direction:** select primitives (`s.playback.state`, bucketed position) or isolate the ticking value into a shared value consumed only by the seek/waveform components.

### 48. Lists nested in ScrollViews are not virtualized — OPEN (known backlog)
**Files:** `components/MusicList.tsx` (`nestedInScroll` branch uses `songs.map()`), `app/(tabs)/favorites/index.tsx` (maps ALL favorites), home maps/slices inside `ParallaxScrollView`.
**Problem:** Unbounded row count in a plain ScrollView — jank risk for large favorites/library sets. Deliberate (nested ScrollView can't host a FlatList), but needs the planned `FlatList evaluation (FlashList)` fix from plan.md backlog.

### 49. Per-row entering animations on the full favorites list — OPEN
**File:** `app/(tabs)/favorites/index.tsx` — every row mounts with `FadeInDown.delay(min(index,8)*50)`.
**Problem:** Animations beyond index 8 all fire at delay 400ms simultaneously; for long lists this is a burst of JS/UI work on mount. 27 `entering={Fade*}` animations app-wide in total.
**Fix direction:** cap entering animations to the first ~8 visible rows (index guard), rest render plain.

### 50. Module-scope `Dimensions.get('window')` — stale on rotation/split-screen — OPEN
**Files:** `components/player/layout.ts:4`, `components/ui/bottom-sheet.tsx:24`, `components/ui/parallax-carousel.tsx:21`, `components/ui/toast.tsx:55`, `app/(tabs)/(home)/artists.tsx:23`, `app/(tabs)/albums/index.tsx:35`, `app/onboarding.tsx:22`
**Problem:** Captured once at import — wrong values after rotate/fold/split-screen. Should use `useWindowDimensions()` or `Dimensions` listeners.

### 51. ParallaxCarousel autoplay interval recreated every tick — OPEN (minor)
**File:** `components/ui/parallax-carousel.tsx`
**Problem:** `setInterval` is keyed on `activeIndex`, so it tears down/re-creates on every page change (carries an eslint-disable for it).

### 52. Mixed legacy RN `Animated` + Reanimated — OPEN (low priority)
**Files:** `AnimatedTabBar`, `CategoryTabs`, `MenuItem`, `MusicList/Item`, `player/*`, `PlayerBar`, `PlaylistCard/Row`, `ui/alert-dialog`, `ui/bottom-sheet`, `ui/button`, `ui/onboarding` use JS-thread RN `Animated` (spring press scale etc.) while the rest is Reanimated 4.
**Problem:** JS-driven animations compete with the JS thread (lists, API). Not a bug — a consistency/perf migration candidate.

### 53. Unconditional console logs — OPEN (minor)
**Files:** `components/ui/link.tsx`, `components/ui/onboarding.tsx`
**Problem:** Log in production builds. (admob-provider + AdBanner logs are correctly `__DEV__`-gated ✅.)

### B. UI/UX (skills-applied)

### 54. Zero Dynamic Type support — `allowFontScaling` never set — OPEN
**Problem:** 0 occurrences app-wide. `app-ui-design` hard rule: text must scale with the OS font-size setting. Combined with fixed row heights, large system text will clip.
**Fix direction:** decide a policy (respect scaling everywhere vs. `maxFontSizeMultiplier` on fixed-height rows like the mini player/toolbar).

### 55. Search empty state has no recents/trending strip — OPEN (backlog item)
**File:** `app/(tabs)/search/index.tsx`, `lib/store/search-context.tsx` (holds only `searchText`)
**Problem:** Empty search is a dead end — `mobile-app-ui-design` wants recent searches (and/or trending) as the zero state.

### 56. Bare `ActivityIndicator` instead of skeletons on 8+ screens — OPEN
**Files:** `artists.tsx`, `recent.tsx`, `playlists/index.tsx`, `favorites/index.tsx`, `search`, `album/[id]`, `profile/edit`, `settings`
**Problem:** `bna-ui` rule: content lists show Skeletons (perceived speed). albums/home/library already do this ✅.

### 57. Pull-to-refresh exists on only 3 screens — OPEN
**Have it:** home, albums, favorites. **Missing:** library, profile, search, recent, artists, playlists.

### 58. Accessibility gaps — OPEN
- 9 files with lucide icons and ZERO `accessibilityLabel`: `MusicList.tsx`, `ArtworkDisc`, `ui/icon`, `ui/share`, `profile/edit`, `_layout.web`, `player/index`, `privacy`, `terms` — some decorative (should then be `accessibilityElementsHidden`/`importantForAccessibility="no"`), player controls genuinely need labels.
- `hitSlop` used only 17 times app-wide — icon-only buttons under 44pt (e.g. PlayerBar small controls) need slop.
- Related to #54: no text-scaling = no real a11y story.

### 59. Hardcoded `rgba(0,0,0,0.5)` scrims — OPEN (known from #41)
**Files:** `app/settings/index.tsx` (`modalOverlay`), `components/AddToPlaylistSheet.tsx`, `components/ApiUrlButton.tsx` — themed `overlay` token exists in `theme/colors.ts`.

### 60. Files at/over the 500-line lock — OPEN
| File | Lines |
|------|-------|
| `components/ui/tabs.tsx` | 555 ⚠️ over |
| `app/(tabs)/(home)/index.tsx` | 488 ✅ (was 503 — Load-more removal brought it under) |
| `lib/db/database.ts` | 542 (non-component, but flagged) |
| `components/ui/file-picker.tsx` | 528 ⚠️ over |
| `app/settings/index.tsx` | 449 ✅ (was 479 — SettingRow extracted) |
| `components/ui/spinner.tsx` | 477 (near) |
| `components/QueueSheet.tsx` | 459 (near) |
**Fix direction:** split into component + hooks + utils per AGENTS.md (settings will grow again this wave — keep under 500).

### 61. OfflineScreen only mounted at the splash gate — OPEN (design question)
**File:** `app/index.tsx` only. Other screens use `useOffline()` for copy but never block; AGENTS.md says "when device is offline show OfflineScreen".

### 62. Duplicated tab implementations — OPEN (minor)
**File:** `app/(tabs)/search/index.tsx` — hand-rolled underline tabs while BNA `Tabs` exists (auth screen uses it).

### 63. `SettingRow` takes 6 manual color/text props — FIXED
**File:** `components/SettingRow.tsx` (extracted from `app/settings/index.tsx` this wave)
**Fix:** Row now reads `foreground`/`muted`/`border` via `useColor()`; call sites pass content props only (`icon/color/label/value/onPress/chevron/last`). The extraction also kept the settings screen under the 500-line lock (479 → 449) while making room for the new Player section.

### C. Tooling — `npx expo-doctor` (17/21 pass, 4 fail)

### 64. Dual lockfiles — OPEN
`pnpm-lock.yaml` + `package-lock.json` both present (project is npm-LOCKED; the pnpm layout is also what breaks `npm install`).

### 65. `adaptiveIcon` points at a non-square splash image — OPEN
**File:** `app.json` — `foregroundImage`/`backgroundImage`/`monochromeImage` all → `./assets/images/splash.png` (1284×2778). Must be square assets; also `backgroundColor: #E6F4FE` clashes with the dark theme.

### 66. `expo-dev-menu` installed as a direct dependency — OPEN
Should be removed from `package.json` (it ships with `expo-dev-client`).

### 67. 13 packages patch-behind SDK 57 — BLOCKED
`expo ~57.0.23` (doctor wants .26), `expo-router`, `expo-notifications`, etc. **Blocked:** `npm install` is broken (pnpm-layout node_modules + arborist crash), so version bumps can't be applied this wave — noted only.

### D. Ads diagnosis — "inventory empty" despite test IDs (DONE — diagnostics added)

**Config verified so far ✅:**
- Test IDs wired in 3 places: `mobile/.env.example` (all 6 keys), `app.json` `extra.admob*`, and the `react-native-google-mobile-ads` config-plugin (`androidAppId`/`iosAppId` = Google test app IDs).
- `withAdMobCompat` plugin only patches Kotlin versions — harmless.
- Consent flow fails OPEN (8s watchdog) by design.

**Suspects (ranked), to confirm:**
1. **Running in Expo Go / web** → `adsSdk` lazy-require fails → `null` → `AdBanner` renders nothing *silently* (no error at all). AdMob needs a dev client/EAS build.
2. **Backend remote config overrides** (`configSlice`): `interstitialAdUnitId` prefers the server id **even in __DEV__**, and `interstitialAdEnabled` defaults `false` — so interstitials never mount unless `tbl_settings.interstital_ad = true`. Banner: server `banner_ad=false` is special-cased for test ids, but a *real* `banner_ad_id` on the server replaces the test id in production builds and can return no-fill. DB query of `tbl_settings` pending.
3. **Consent `canRequestAds === false`** → `settle(false)` skips `mobileAds().initialize()` for the session → every request is silently rejected.
4. **Emulator/device without Google Play Services** → classic code-3 no-fill even for test units.
5. Interstitial interval logic: `interstitialEnabled=false` (server default) → `shouldMountInterstitial` false → no interstitial requests at all (not an error — just nothing).

**Outcome:** the config chain is provably correct at every layer, so "inventory empty" is a runtime condition, not a bad ID:
- All 6 `mobile/.env` AdMob vars use Google's public test-ID prefix (verified 6/6); `app.json` `extra.admob*` and the config-plugin App IDs are the matching test IDs (manifest `GADApplicationIdentifier` = Google test app; note the *env* App ID is decorative — JS never passes it to the SDK, only the manifest value matters); the lib's `TestIds` are platform-correct for v16.5; seeded `tbl_settings` ships `banner_ad=true` / `interstital_ad=true` with Google test unit ids (live DB query pending — MySQL not running).
- Code bugs ruled out: consent fails open (8s watchdog), banner has the test-id special case, interstitial mounts when the server flag is on.
- Remaining runtime suspects: (1) **Expo Go / web** → `adsSdk` null — was fully silent, now logs a warning; (2) **EEA consent `canRequestAds=false`** → SDK init skipped for the session — now logged; (3) **device/emulator without Google Play Services** — now logged as `code=N` + message; (4) **live DB override** — a real `banner_ad_id` replaces the test id in release builds (dev builds force Google's test banner).
- **Diagnostics added (dev console):** `[ads] config:` snapshot (resolved unit ids, enabled flags, `adsReady`, remoteConfig), `[ads] SDK initialized/failed`, `[ads] AdMob App ID missing`, `[ads] banner not mounted: <reason>`, `[ads] banner failed to load: code=N <message>`. Run once in a dev build — the console now names the exact gate.
- Still open (needs running services): live `tbl_settings` query once MySQL is up; rebuild note if the installed dev client predates `@expo/ui`/ads native code.

### E. "Load more" → automatic infinite loading (DONE)

**Inventory (grep-verified):**
- Manual buttons: `app/(tabs)/(home)/index.tsx` (category songs, line 281) and `app/(tabs)/favorites/index.tsx` (line 237) — both inside `ParallaxScrollView`, where a FlatList's `onEndReached` can never fire (documented in-code), hence the buttons.
- Already automatic (top-level FlatLists, `onEndReached` + `threshold 0.5`): `search/index.tsx:329`, `albums/index.tsx:189`, `artists.tsx:117` — no button, nothing to replace.

**Implemented:** `useTabBarScrollSync` gained optional `{ onEndReached }` — the scroll worklet computes `contentSize.height − layoutMeasurement.height − y` and fires `runOnJS(dispatch)` once per approach to the bottom (armed flag re-arms as soon as scroll/content moves ≥600px away; the dispatch reads the latest callback through a ref, so query-identity changes can't go stale — mirrors the hook's existing UI-thread design). Home (`loadMoreSongs`) and favorites (`loadMore`) pass their existing guarded callbacks; **both Load-more buttons removed**, spinner footers remain. Albums/search/artists verified already-automatic (top-level FlatList `onEndReached`, not nested in a ScrollView). Other screens pass nothing → tab-bar sync behavior unchanged. Unused `styles.loadMore` removed from both screens; `common.loadMore` i18n key left in place (harmless).

### F. Mini-player auto-extend on tab-hide + Settings toggle (DONE)
- **New `hooks/useAutoExpandMiniPlayer.ts` (120 lines):** `useAnimatedReaction` on the tab-bar `visible` shared value → `runOnJS` per threshold crossing (initial run skipped — only real crossings steer the player). Hidden → `setExpanded(true)`; shown → collapse, but **only what auto mode extended itself** (`autoExtendedRef`). Gated by the persisted `settings.autoExpandMiniPlayer` pref (new `settingsSlice` key + `setAutoExpandMiniPlayer`, default `true`, `?? true` read guards installs persisted before the key existed); flipping the pref off mid-session also releases an auto-extended bar.
- **Manual ownership (spec):** disc tap, chevron minimize and dismiss call `notifyManualInteraction()` → auto mode stays out of the way until the next route/track change (same trigger as the existing per-screen `expanded` reset).
- **`PlayerBar` keeps only the wiring:** hook call + three one-line calls — 448 lines total (it would have been 517 inline; the extraction holds the 500-line lock).
- **Settings:** new **Player** section with an `@expo/ui` `Switch` row (first `@expo/ui` import in the app — universal Switch = SwiftUI Toggle on iOS / Compose Switch on Android / DOM input on web), wrapped in a `role="switch"` View with `accessibilityState.checked` + label, `toggle-on/off` haptic. `SettingRow` extracted to `components/SettingRow.tsx` (fixes #63) and 5 call sites slimmed.
- **i18n:** `settings.player`, `settings.miniPlayerAuto`, `settings.miniPlayerAutoSub` (EN + HI).
- **Note:** needs a dev-client rebuild if the installed binary predates `@expo/ui` (first native usage of that package).
