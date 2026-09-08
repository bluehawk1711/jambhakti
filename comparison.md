# Mobile App Comparison: `mobile` vs `rn-music-player`

**Date:** 2026-09-08  
**Purpose:** Determine which project to use for building the full Jambhakti music streaming app with AdMob integration

---

## Executive Summary

| Aspect | `mobile` (Expo Managed) | `rn-music-player` (Expo + Native) |
|--------|------------------------|-------------------------------------|
| **Overall Score** | 6/10 | 8/10 |
| **Recommended** | No | **Yes** |
| **Reason** | Limited player, no local DB, basic features | Production-grade player, SQLite, proper architecture |

**Recommendation: Use `rn-music-player` as the base** and adapt it to fetch from the Jambhakti API instead of local files.

---

## 1. Technology Stack Comparison

| Feature | `mobile` | `rn-music-player` |
|---------|----------|---------------------|
| **Framework** | Expo SDK 57 | Expo SDK 53 |
| **React Native** | 0.81.5 | 0.79.6 |
| **Language** | JavaScript | **TypeScript** |
| **Navigation** | React Navigation 7 | **Expo Router 5** |
| **State Management** | React Context | **Zustand 5** |
| **Styling** | StyleSheet (native) | **NativeWind (Tailwind CSS)** |
| **Audio Player** | expo-av | **react-native-track-player** |
| **Database** | AsyncStorage | **SQLite (expo-sqlite)** |
| **File System** | expo-file-system | expo-file-system + SAF |
| **Type Safety** | None | **Full TypeScript** |

---

## 2. Feature Comparison

### Music Player

| Feature | `mobile` | `rn-music-player` |
|---------|----------|---------------------|
| Audio playback | Basic (expo-av) | **Full (TrackPlayer)** |
| Background playback | Partial | **Full** |
| Lock screen controls | No | **Yes** |
| Notification controls | No | **Yes** |
| Queue management | Basic | **Full** |
| Shuffle | Basic | **Full** |
| Repeat modes | 3 modes | **3 modes** |
| Seek/scrub | Basic slider | **Full slider** |
| Volume control | No | **Yes** |
| Lyrics support | No | **Full (synced LRC)** |
| Sleep timer | No | No (can add) |
| Crossfade | No | No (can add) |
| Gapless playback | No | **Yes** |

### Data & Storage

| Feature | `mobile` | `rn-music-player` |
|---------|----------|---------------------|
| Database | AsyncStorage (key-value) | **SQLite (relational)** |
| Data model | Flat objects | **Structured tables** |
| Query capability | None | **Full SQL** |
| Offline support | Partial | **Full** |
| Downloads | Basic | **Full with manager** |
| Favorites | AsyncStorage | **SQLite + system playlist** |
| Playlists | No | **Full CRUD** |
| Play history | No | **Auto-tracked** |
| Most played | No | **Auto-tracked** |

### UI/UX

| Feature | `mobile` | `rn-music-player` |
|---------|----------|---------------------|
| Tab navigation | Custom (animated) | **Expo Router tabs** |
| Mini player | Yes | **Yes** |
| Full player | Yes (modal) | **Yes (modal)** |
| Queue screen | Yes (modal) | **Yes (modal)** |
| Search | Client-side filter | **Full search** |
| Animations | Basic | **Reanimated** |
| Blur effects | Yes | **Yes** |
| Gradients | Yes | **Yes** |
| Loading states | Basic | **Animated** |
| Empty states | Basic | **Full** |
| Error handling | Basic | **Better** |

### Content Management

| Feature | `mobile` | `rn-music-player` |
|---------|----------|---------------------|
| API integration | Yes (basic) | **No (local files only)** |
| Content source | Server API | **Device file system** |
| Metadata extraction | No | **Full (music-metadata-browser)** |
| Cover art | Server images | **From file tags** |
| Artist browsing | Basic | **Full** |
| Album browsing | Basic | **Full** |
| Category filtering | Basic | **Full** |
| Song info/edit | No | **Full** |

---

## 3. Code Quality Comparison

| Metric | `mobile` | `rn-music-player` |
|--------|----------|---------------------|
| **Lines of code** | ~2,500 | ~8,000+ |
| **Components** | 5 | **23** |
| **Screens** | 7 | **27** |
| **Services** | 2 | **12+** |
| **Type safety** | None | **Full TypeScript** |
| **State management** | Context (prop drilling) | **Zustand (clean)** |
| **Code organization** | Flat | **Modular** |
| **Error boundaries** | No | Partial |
| **Testing** | None | None |

---

## 4. Architecture Comparison

### `mobile` Architecture

```
App.js (PlayerProvider + Navigation)
  |
  +-- TabNavigator (5 tabs)
  |    +-- HomeScreen
  |    +-- SearchScreen
  |    +-- LibraryScreen
  |    +-- DownloadsScreen
  |    +-- ProfileScreen
  |
  +-- StackNavigator
       +-- PlayerScreen (modal)
       +-- QueueScreen (modal)
```

**State Flow:** API → Screen → Context → expo-av

### `rn-music-player` Architecture

```
app/_layout.tsx (Root - SQLite init, TrackPlayer setup)
  |
  +-- (tabs)/ (4 tabs)
  |    +-- favorites/
  |    +-- playlists/
  |    +-- songs/
  |    +-- artists/
  |
  +-- (modals)/
  |    +-- addToPlaylist
  |
  +-- Stack screens
       +-- Playing (full player)
       +-- Queue
       +-- album/[name]
       +-- artist/[name]
       +-- info/[id]
       +-- edit/[id]
       +-- lyrics/*
```

**State Flow:** SQLite → Zustand Store → TrackPlayer → UI

---

## 5. What Each Project is Missing

### `mobile` is Missing (for Jambhakti)

| Missing Feature | Priority | Effort |
|----------------|----------|--------|
| SQLite database | High | Medium |
| Proper player (TrackPlayer) | High | **High** |
| Background playback | High | Medium |
| Notification controls | High | Medium |
| Lock screen controls | High | Medium |
| Playlist management | High | Medium |
| Favorites (proper) | High | Low |
| Play history | Medium | Low |
| Most played | Medium | Low |
| Lyrics support | Low | High |
| Type safety | Medium | High |
| Song metadata extraction | Medium | Medium |
| Sleep timer | Low | Low |

### `rn-music-player` is Missing (for Jambhakti)

| Missing Feature | Priority | Effort |
|----------------|----------|--------|
| **API integration** | **High** | **High** |
| **AdMob integration** | **High** | **Medium** |
| User authentication | High | Medium |
| User profile | High | Low |
| Push notifications | Medium | Medium |
| Online streaming | High | High |
| Download from server | High | Medium |
| Banner/carousel | Medium | Low |
| Category browsing from API | High | Low |
| Search from API | High | Low |

---

## 6. Effort Estimation to Build Full Jambhakti App

### Using `mobile` as Base

| Task | Effort | Risk |
|------|--------|------|
| Add SQLite database | 3-5 days | Low |
| Replace expo-av with TrackPlayer | 5-7 days | **High** |
| Add background playback | 2-3 days | Medium |
| Add notification/lock screen | 2-3 days | Medium |
| Build playlist system | 3-5 days | Medium |
| Add user auth | 3-5 days | Low |
| Add AdMob | 2-3 days | Low |
| Add proper state management | 3-5 days | Medium |
| TypeScript migration | 5-7 days | Medium |
| Testing & bug fixes | 5-7 days | Medium |
| **Total** | **33-50 days** | |

### Using `rn-music-player` as Base

| Task | Effort | Risk |
|------|--------|------|
| Add API service layer | 3-5 days | Low |
| Replace local file browsing with API | 5-7 days | Medium |
| Add user auth | 3-5 days | Low |
| Add AdMob | 2-3 days | Low |
| Add user profile | 2-3 days | Low |
| Add banners/carousels | 2-3 days | Low |
| Add push notifications | 2-3 days | Medium |
| Adapt for online streaming | 3-5 days | Medium |
| Add download from server | 2-3 days | Low |
| Testing & bug fixes | 3-5 days | Medium |
| **Total** | **27-42 days** | |

---

## 7. Dependency Comparison

### `mobile` Dependencies (16)

| Package | Purpose | Quality |
|---------|---------|---------|
| expo ~57.0.0 | Framework | Good |
| react-native 0.81.5 | Core | Good |
| expo-av ~16.0.8 | Audio | Basic |
| @react-navigation/stack | Navigation | Good |
| @react-navigation/bottom-tabs | Navigation | Good |
| @react-navigation/native | Navigation | Good |
| @react-native-async-storage/async-storage | Storage | Good |
| @react-native-community/slider | UI | Good |
| expo-file-system | Files | Good |
| expo-blur | UI | Good |
| expo-linear-gradient | UI | Good |
| expo-status-bar | UI | Good |
| react-native-gesture-handler | Gestures | Good |
| react-native-safe-area-context | Safe area | Good |
| react-native-screens | Navigation | Good |
| md5 | Crypto | Good |
| buffer | Data | Good |
| events | Events | Good |

### `rn-music-player` Dependencies (40+)

| Package | Purpose | Quality |
|---------|---------|---------|
| expo ~53.0.27 | Framework | Good |
| react-native 0.79.6 | Core | Good |
| **react-native-track-player** | **Audio** | **Excellent** |
| **zustand 5** | **State** | **Excellent** |
| **expo-sqlite** | **Database** | **Excellent** |
| **nativewind 4** | **Styling** | **Excellent** |
| **expo-router** | **Navigation** | **Excellent** |
| react-native-reanimated | Animations | Excellent |
| react-native-gesture-handler | Gestures | Good |
| expo-image | Images | Good |
| expo-media-library | Media | Good |
| expo-clipboard | Clipboard | Good |
| expo-crypto | Crypto | Good |
| expo-haptics | Haptics | Good |
| expo-font | Fonts | Good |
| expo-splash-screen | Splash | Good |
| expo-system-ui | UI | Good |
| expo-web-browser | Browser | Good |
| expo-navigation-bar | Navigation | Good |
| react-native-edge-to-edge | UI | Good |
| react-native-modal | Modals | Good |
| react-native-svg | SVG | Good |
| react-native-text-ticker | Ticker | Good |
| react-native-webview | WebView | Good |
| sonner-native | Toasts | Good |
| react-native-image-colors | Colors | Good |
| react-native-uuid | UUID | Good |
| music-metadata-browser | Metadata | Good |
| jsmediatags | Metadata | Good |
| base64-js | Data | Good |
| buffer | Data | Good |
| tailwindcss | CSS | Good |
| ts-pattern | Patterns | Good |

---

## 8. Risk Assessment

### Using `mobile` - Risks

| Risk | Impact | Likelihood |
|------|--------|------------|
| expo-av limitations | **High** | **High** |
| No background playback | **High** | **High** |
| Performance issues | Medium | Medium |
| Rewrite needed for player | **High** | **High** |
| No proper state management | Medium | High |

### Using `rn-music-player` - Risks

| Risk | Impact | Likelihood |
|------|--------|------------|
| Expo SDK version difference | Low | Low |
| Local file architecture needs rewrite | Medium | **High** |
| No AdMob integration yet | Low | Low |
| TypeScript learning curve | Low | Low |

---

## 9. Recommendation

### **Use `rn-music-player`**

**Reasons:**
1. **Production-grade audio player** with background playback, notification controls, and lock screen
2. **SQLite database** for proper data management
3. **Zustand state management** - clean, scalable, testable
4. **TypeScript** - better code quality, easier maintenance
5. **Modular architecture** - easier to extend
6. **Better UX** - synced lyrics, proper queue, metadata extraction
7. **Less work** - 27-42 days vs 33-50 days

### What to Keep from `rn-music-player`
- TrackPlayer setup and playback service
- SQLite database layer
- Zustand stores
- All UI components (FloatingPlayer, PlayerControls, etc.)
- Synced lyrics system
- Playlist management
- Artist/Album browsing
- NativeWind styling

### What to Add/Replace
- API service layer (replace local file browsing)
- User authentication
- AdMob integration
- Banners/carousels
- Push notifications
- User profile screen
- Download from server (instead of local files)
- Online streaming support

---

## 10. Migration Strategy

### Phase 1: Core Integration (Week 1-2)
1. Add API service layer to `rn-music-player`
2. Create online song source (fetch from API instead of device)
3. Test basic streaming

### Phase 2: User Features (Week 3-4)
1. Add user authentication
2. Add user profile
3. Add favorites sync with server
4. Add playlist sync with server

### Phase 3: Monetization (Week 5)
1. Add AdMob (banner + interstitial)
2. Configure ad placement

### Phase 4: Polish (Week 6)
1. Add banners/carousels
2. Add push notifications
3. Testing and bug fixes
4. Performance optimization

---

**Decision:** `rn-music-player` is LOCKED as the base project  
**Locked:** 2026-09-08  
**See:** `PROJECT_LOCK.md` for confirmation

---

**Document Generated:** 2026-09-08
