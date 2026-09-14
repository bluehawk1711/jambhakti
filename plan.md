# JAMBHAKTI MOBILE APP - FULL REVIEW & PLAN

## Current State Summary

**28 screens**, **10 shared components**, **32 API methods**, **3 Zustand stores**. Core features work: auth, streaming, player, search, favorites, albums, theme. But there are **17 missing features**, **60+ hardcoded values**, and **6 architecture issues**.

---

## PHASE 1: Dynamic Configuration (Critical)

### 1A. AdMob IDs from Backend

**Problem**: All 6 AdMob IDs are hardcoded in `app.json` and `.env`. Changing them requires a new build.

**Solution**: The backend `app_details` already returns `interstital_ad_id`, `banner_ad_id`, `native_ad_id`, and enable/disable flags — but the mobile app ignores them.

**Changes needed**:
- `lib/api/apiConfig.ts` — keep App IDs only (required at build time by the plugin)
- `providers/admob-provider.tsx` — after `app_details` loads, use the ad unit IDs from the API response instead of hardcoded values
- `lib/store/useApiStore.ts` — add an `appConfig` slice to hold dynamic ad settings
- `lib/api/apiMethods.ts` — already has `getAppDetails()`, just needs to store and expose the ad fields

**Backend already returns these fields** (no backend changes needed):
```
publisher_id, interstital_ad, interstital_ad_id, interstital_ad_click,
banner_ad, banner_ad_id, native_ad, native_ad_id, native_position
```

### 1B. OneSignal App ID from Backend

**Problem**: `onesignal-provider.tsx` calls `OneSignal.initialize()` at module import time (line 6), before any API call can fetch the ID.

**Solution**: Defer OneSignal initialization. Create a Zustand store for app config, fetch `app_details` early, then initialize OneSignal with the dynamic ID.

**Changes needed**:
- `providers/onesignal-provider.tsx` — remove top-level `OneSignal.initialize()`, move to a `useEffect` that waits for config
- `lib/store/useApiStore.ts` — add `oneSignalAppId` to app config slice
- `app/_layout.tsx` — ensure `app_details` is fetched before OneSignal provider mounts

### 1C. Force-Update Check on Launch

**Problem**: Settings screen shows a toast for updates but doesn't enforce them. Backend has `app_update_status`, `app_new_version`, `app_update_desc`, `app_redirect_url`, `cancel_update_status`.

**Solution**: Check version on app launch. If force-update is enabled and current version < new version, show a blocking modal that redirects to app store.

**Changes needed**:
- `app/_layout.tsx` or a new `useForceUpdate` hook — fetch `app_details`, compare `app_version` with `app_new_version`
- New component `ForceUpdateModal.tsx` — blocking modal with "Update" button that opens `app_redirect_url`
- `app.json` `version` — used as the current version for comparison

---

## PHASE 2: Missing Features

### 2A. Artists Screen (from Home "Artists" button)

**Problem**: Home screen "Artists" button shows "Coming Soon". Backend has `getArtists()` and `getRecentArtists()` methods.

**Changes needed**:
- New screen `app/(tabs)/(home)/artists.tsx` — grid/list of artists with avatar, name, song count
- `app/(tabs)/(home)/_layout.tsx` — add route for artists screen
- `(home)/index.tsx` — wire "Artists" button to `router.push`

### 2B. Recent Plays (persistent history)

**Problem**: Home "Recent" button shows "Coming Soon". Library "Recent" tab only shows in-memory queue, not persistent history.

**Changes needed**:
- `lib/db/database.ts` — add `recent_plays` table (song_id, played_at) and CRUD methods
- `lib/player/ExpoAudioService.ts` or `AudioProvider.tsx` — log each song play to SQLite
- New screen `app/(tabs)/(home)/recent.tsx` — shows persistent listening history
- `app/(tabs)/(home)/_layout.tsx` — add route
- `(home)/index.tsx` — wire "Recent" button

### 2C. Playlist Management

**Problem**: Backend has playlist APIs but no UI. `useApiStore.fetchPlaylists()` exists but is never called.

**Changes needed**:
- New screen `app/(tabs)/playlists/index.tsx` — list of user's playlists
- New screen `app/(tabs)/playlists/[id].tsx` — playlist detail with song list
- `app/(tabs)/_layout.tsx` — add Playlists tab (or make it accessible from Library)
- `app/(tabs)/library/index.tsx` — add Playlists section
- Wire `useApiStore.fetchPlaylists()` to actually be called

### 2D. Song Context Menu (Long-Press)

**Problem**: `MusicList.tsx` has a "more" button per song but it does nothing.

**Changes needed**:
- `components/MusicList.tsx` — add `onPress` to the ellipsis button
- New component `SongContextMenu.tsx` or use BNA Sheet — options: Add to Playlist, Add to Queue, Rate, Report, Suggest, Share
- Wire to existing API methods: `rateSong()`, `reportSong()`, `suggestSong()`

### 2E. FeaturedCard Action Buttons

**Problem**: Heart, add, and ellipsis buttons on `FeaturedCard.tsx` have no handlers.

**Changes needed**:
- `components/FeaturedCard.tsx` — wire heart to `toggleFavorite()`, add to queue, ellipsis to context menu

### 2F. Search by Artist/Album

**Problem**: Search screen only searches songs. API supports `search_type` parameter.

**Changes needed**:
- `app/(tabs)/search/index.tsx` — add tab pills: Songs | Artists | Albums
- `lib/store/useApiStore.ts` — add `searchArtists()`, `searchAlbums()` methods
- `app/(tabs)/search/_layout.tsx` — pass search_type through context

### 2G. Lyrics Display

**Problem**: `Song` type has `lyrics` and `syncedLyrics` fields but no UI.

**Changes needed**:
- New component `LyricsDisplay.tsx` — scrollable lyrics view, highlight current line if synced
- `app/player/index.tsx` — add lyrics tab or swipe-up panel
- Sync lyrics highlighting with current playback position

---

## PHASE 3: Hardcoded Colors → Theme System

### 3A. Components with Hardcoded Colors

**60+ hardcoded color instances** across these files need to use `useColor()`:

| File | Issue |
|------|-------|
| `HomeHeader.tsx` | `#1A1A1A`, `#2A2A2A`, `#A0A0A0` hardcoded |
| `CustomTabBar.tsx` | `#1A1A1A`, `#2A2A2A`, `#FF6B00` hardcoded |
| `CategoryTabs.tsx` | `#1A1A1A`, `#2A2A2A`, `#A0A0A0`, `#FF6B00` hardcoded |
| `PlaylistCard.tsx` | `#1A1A1A`, `#A0A0A0`, `#FF6B00` hardcoded |
| `FeaturedCard.tsx` | `#FF6B00` in shadow |
| `MusicList.tsx` | `#FF6B00` hardcoded |
| `PlayerBar.tsx` | `#FF6B00` via direct color |
| `onboarding.tsx` | `#FF6B00`, `#FFFFFF` hardcoded |
| `login.tsx` | `#FF6B00`, `#FFFFFF`, `#000000` hardcoded |
| `register.tsx` | Same as login |
| `forgot-password.tsx` | Same |
| `favorites/index.tsx` | `#30D158`, `#007AFF`, `#FF6B00` hardcoded |
| `profile/index.tsx` | `#30D158`, `#007AFF` hardcoded |
| `settings/index.tsx` | `#30D158`, `#007AFF` hardcoded |
| `albums/index.tsx` | `#30D158` hardcoded |
| `artist/[name].tsx` | `#AF52DE` (purple) entirely hardcoded |
| `album/[id].tsx` | `#FF6B00` shadow hardcoded |
| `Toast` (ui/toast.tsx) | `#1C1C1E`, `#8E8E93` hardcoded dark-only |

**Approach**: Replace all hardcoded colors with `useColor('primary')`, `useColor('card')`, `useColor('muted')`, etc. Add missing semantic colors to `theme/colors.ts` if needed (e.g., `green`, `blue`, `purple`).

### 3B. Missing Semantic Colors in Theme

Add to `theme/colors.ts`:
```typescript
green: '#30D158',
blue: '#007AFF',
purple: '#AF52DE',
```

---

## PHASE 4: Architecture Fixes

### 4A. Remove Duplicate Tab System

**Problem**: NativeTabs layout AND CustomTabBar both exist. Conflicting.

**Solution**: Remove `CustomTabBar` component entirely. The NativeTabs layout already provides tab navigation. The Library tab should be added to NativeTabs.

**Changes needed**:
- `app/(tabs)/_layout.tsx` — add Library as a 7th tab (or replace Settings with a "More" tab)
- `(home)/index.tsx` — remove `<CustomTabBar />` render
- Delete `components/CustomTabBar.tsx`

### 4B. Fix Double PlayerBar

**Problem**: PlayerBar is in tabs layout AND positioned at `bottom: 80` assuming a tab bar.

**Solution**: Single PlayerBar in tabs layout, positioned above the native tab bar.

**Changes needed**:
- `app/(tabs)/_layout.tsx` — keep PlayerBar, adjust positioning
- Remove any PlayerBar from individual screens

### 4C. Fix Search Context Disconnect

**Problem**: SearchProvider holds text, search screen maintains separate local state.

**Solution**: Search screen should read/write from SearchProvider exclusively.

**Changes needed**:
- `app/(tabs)/search/index.tsx` — use `useSearch()` context for query state
- Remove local `query` state

### 4D. Split Oversized Components

| File | Lines | Action |
|------|-------|--------|
| `profile/index.tsx` | 610 | Split into `ProfileScreen.tsx`, `ProfileEditModal.tsx`, `ProfileMenu.tsx` |
| `favorites/index.tsx` | 461 | Extract `FavoriteItem` to separate file |
| `MusicList.tsx` | 494 | Extract `SongItem` to separate file |

### 4E. Add Error Boundaries

**Problem**: No error boundaries. Uncaught errors crash the app.

**Changes needed**:
- New component `ErrorBoundary.tsx` — class component with fallback UI
- `app/_layout.tsx` — wrap Stack in ErrorBoundary
- Each tab screen — wrap in ErrorBoundary

### 4F. SQLite Database Usage

**Problem**: `lib/db/database.ts` (267 lines) is never imported anywhere.

**Solution**: Use SQLite for:
- Recent plays history (Phase 2B)
- Cache API responses for faster cold starts
- Store user preferences locally

---

## PHASE 5: Polish & Quality

### 5A. Fix Random Play Counts

**Problem**: `MusicList.tsx:341` — `Math.floor(Math.random() * 1000)` changes on every render.

**Solution**: Generate stable random counts based on song ID (seeded random), or remove if not real data.

### 5B. Fix Onboarding Text

**Problem**: `app/onboarding.tsx` uses raw RN `Text` instead of BNA `Text`.

**Solution**: Replace `import { Text } from 'react-native'` with `import { Text } from '@/components/ui/text'`.

### 5C. Consistent Image Usage

**Problem**: Some files use `expo-image`, others use RN `Image`.

**Solution**: Standardize on `expo-image` everywhere for caching and performance.

### 5D. Input Validation

**Problem**: Login/register only check for empty fields.

**Solution**:
- Email format validation with regex
- Password minimum 6 characters
- Name minimum 2 characters

### 5E. Home Header Heart Button

**Problem**: Heart icon in `HomeHeader.tsx` has no handler.

**Solution**: Wire to navigate to Favorites tab.

### 5F. Banner Songs Loading

**Problem**: Home banners only show songs embedded in `getHome()` response.

**Solution**: Call `api.getBannerSongs()` for each banner and display the songs.

### 5G. Pagination / Infinite Scroll

**Problem**: All lists show only page 1.

**Solution**: Add `onEndReached` handler to FlatLists in:
- Home trending songs
- Favorites list
- Albums grid
- Search results
- Artist songs

---

## Implementation Order

| Priority | Phase | Effort | Impact |
|----------|-------|--------|--------|
| 1 | 1A: Dynamic AdMob IDs | Medium | High — change ads without rebuild |
| 2 | 1B: Dynamic OneSignal | Medium | High — change push config without rebuild |
| 3 | 3A: Fix hardcoded colors | Low | Medium — light mode currently broken |
| 4 | 4A: Remove duplicate tabs | Low | Medium — cleaner navigation |
| 5 | 4B: Fix double PlayerBar | Low | Medium — UI overlap fix |
| 6 | 2A: Artists screen | Medium | Medium — fill "Coming Soon" gap |
| 7 | 2B: Recent plays | Medium | Medium — persistent history |
| 8 | 2D: Song context menu | Low | Medium — unlock existing API methods |
| 9 | 1C: Force update | Low | Medium — version management |
| 10 | 4D: Split oversized files | Low | Low — code quality |
| 11 | 4E: Error boundaries | Low | Low — crash resilience |
| 12 | 2C: Playlists | High | Medium — new feature |
| 13 | 2F: Search by type | Low | Low — enhanced search |
| 14 | 2G: Lyrics | High | Low — nice to have |
| 15 | 5A-5G: Polish items | Low | Low — quality |

---

## Files to Create

| File | Purpose |
|------|---------|
| `app/(tabs)/(home)/artists.tsx` | Artists browse screen |
| `app/(tabs)/(home)/recent.tsx` | Persistent recent plays |
| `app/(tabs)/playlists/_layout.tsx` | Playlists tab layout |
| `app/(tabs)/playlists/index.tsx` | Playlists list |
| `app/(tabs)/playlists/[id].tsx` | Playlist detail |
| `components/SongContextMenu.tsx` | Song long-press menu |
| `components/LyricsDisplay.tsx` | Lyrics view |
| `components/ErrorBoundary.tsx` | Crash boundary |
| `components/ForceUpdateModal.tsx` | Force update dialog |
| `lib/store/slices/configSlice.ts` | Dynamic app config store |

## Files to Modify

| File | Changes |
|------|---------|
| `providers/admob-provider.tsx` | Use dynamic ad IDs from config store |
| `providers/onesignal-provider.tsx` | Defer init, use dynamic App ID |
| `app/_layout.tsx` | Fetch config early, add ErrorBoundary |
| `app/(tabs)/_layout.tsx` | Add Library tab, remove duplicate PlayerBar |
| `app/(tabs)/settings/index.tsx` | Remove hardcoded `APP_VERSION`, use config |
| `app/(tabs)/(home)/index.tsx` | Wire Artists/Recent buttons, remove CustomTabBar |
| `app/(tabs)/search/index.tsx` | Add search type tabs, fix context disconnect |
| `app/(tabs)/favorites/index.tsx` | Use theme colors |
| `app/(tabs)/profile/index.tsx` | Split into smaller files, fix stats |
| `app/(tabs)/albums/index.tsx` | Use theme colors, add pagination |
| `app/player/index.tsx` | Add lyrics panel |
| `app/auth/login.tsx` | Add input validation, fix hardcoded colors |
| `app/auth/register.tsx` | Add input validation, fix hardcoded colors |
| `app/onboarding.tsx` | Use BNA Text, fix hardcoded colors |
| `components/MusicList.tsx` | Fix play count, wire context menu, add pagination |
| `components/HomeHeader.tsx` | Use theme colors, wire heart button |
| `components/FeaturedCard.tsx` | Wire action buttons, fix colors |
| `components/PlaylistCard.tsx` | Use theme colors |
| `components/PlayerBar.tsx` | Fix positioning |
| `components/QueueSheet.tsx` | Minor fixes |
| `lib/api/apiConfig.ts` | Add dynamic config fields |
| `lib/store/useApiStore.ts` | Add appConfig slice, playlist fetch, search variants |
| `lib/player/ExpoAudioService.ts` | Log recent plays to SQLite |
| `lib/db/database.ts` | Add recent_plays table |
| `theme/colors.ts` | Add green, blue, purple semantic colors |
| `app.json` | Keep AdMob App IDs only, remove unit IDs from extra |
| `.env` | Simplify to only build-time values |
