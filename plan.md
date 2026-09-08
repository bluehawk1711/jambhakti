# Jambhakti Mobile App - Implementation Plan

**Project:** Jambhakti (Jain Bhakti Music Streaming App)  
**Base Project:** `rn-music-player`  
**Date:** 2026-09-08  
**Estimated Duration:** 6 weeks

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Current State Analysis](#current-state-analysis)
3. [Architecture Decision](#architecture-decision)
4. [Implementation Phases](#implementation-phases)
5. [Phase 1: Core Integration](#phase-1-core-integration-week-1-2)
6. [Phase 2: User Features](#phase-2-user-features-week-3-4)
7. [Phase 3: Monetization](#phase-3-monetization-week-5)
8. [Phase 4: Polish & Launch](#phase-4-polish--launch-week-6)
9. [Technical Specifications](#technical-specifications)
10. [File Structure](#file-structure)
11. [Risk Mitigation](#risk-mitigation)
12. [Success Metrics](#success-metrics)

---

## Project Overview

### Goal
Build a complete music streaming app for Jain Bhakti content (bhajans, aartis, mantras, kathas) with:
- Online streaming from backend API
- Offline downloads
- User authentication
- AdMob monetization
- Background playback
- Notification controls
- Synced lyrics

### Key Features
1. **Music Streaming** - Stream songs from server
2. **Offline Downloads** - Download songs for offline play
3. **User System** - Register, login, profile management
4. **Playlists** - Create and manage playlists
5. **Favorites** - Save favorite songs
6. **Search** - Search songs, artists, albums
7. **Categories** - Browse by category (Bhajans, Aartis, etc.)
8. **AdMob** - Banner and interstitial ads
9. **Background Play** - Continue playing when app is closed
10. **Notification Controls** - Control playback from notification

---

## Current State Analysis

### `rn-music-player` (Base Project)
**Status:** Complete local music player

**What Works:**
- Full audio playback with react-native-track-player
- Background playback with notification controls
- SQLite database for local storage
- Zustand state management
- Synced lyrics (LRC format)
- Playlist management
- Artist/Album browsing
- Download manager
- NativeWind styling
- TypeScript

**What Needs Change:**
- Currently reads from device file system (SAF)
- No API integration
- No user authentication
- No AdMob
- No online streaming
- No server-side downloads

### `mobile` (Reference Project)
**Status:** Basic API-connected player

**What Works:**
- API service with signed requests
- Basic music player with expo-av
- Home screen with banners
- Search functionality
- Downloads screen

**What's Limited:**
- expo-av (no background, no notification controls)
- React Context (prop drilling)
- AsyncStorage (no relational data)
- JavaScript (no type safety)

---

## Architecture Decision

### Decision: Use `rn-music-player` + Add API Layer

**Why:**
1. TrackPlayer > expo-av for music apps
2. SQLite > AsyncStorage for complex data
3. Zustand > Context for state management
4. TypeScript > JavaScript for maintainability
5. Less work overall (27-42 days vs 33-50 days)

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    Mobile App                            │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────┐ │
│  │   UI Layer   │    │  State Layer │    │ Data Layer │ │
│  │              │    │              │    │            │ │
│  │  Components  │◄──►│   Zustand    │◄──►│  SQLite   │ │
│  │  Screens     │    │   Stores     │    │  Database  │ │
│  └──────────────┘    └──────────────┘    └────────────┘ │
│         │                   │                   │        │
│         ▼                   ▼                   ▼        │
│  ┌──────────────┐    ┌──────────────┐    ┌────────────┐ │
│  │  Navigation  │    │  API Service │    │ File System│ │
│  │ Expo Router  │    │              │    │  (Cache)   │ │
│  └──────────────┘    └──────┬───────┘    └────────────┘ │
│                              │                           │
└──────────────────────────────┼───────────────────────────┘
                               │
                               ▼
                    ┌──────────────────┐
                    │   Backend API    │
                    │   api.php        │
                    └──────────────────┘
```

---

## Implementation Phases

### Phase 1: Core Integration (Week 1-2)
**Goal:** Connect to backend API and enable online streaming

### Phase 2: User Features (Week 3-4)
**Goal:** Add user authentication and profile features

### Phase 3: Monetization (Week 5)
**Goal:** Integrate AdMob for revenue

### Phase 4: Polish & Launch (Week 6)
**Goal:** Final testing and optimization

---

## Phase 1: Core Integration (Week 1-2)

### Day 1-2: API Service Layer

**Create:** `src/services/api.ts`

```typescript
// API Configuration
export const API_CONFIG = {
  baseUrl: 'https://app.jambhbhakti.com/api.php',
  saltKey: 'viaviweb',
  packageName: 'com.Jambh.bhakti',
};

// API Service
export class ApiService {
  // Request signing
  static signRequest(data: any): string {
    const salt = this.generateSalt();
    const sign = md5(API_CONFIG.saltKey + salt);
    return { ...data, sign, salt, package_name: API_CONFIG.packageName };
  }

  // API Methods
  static async getHome(userId?: number): Promise<HomeResponse>
  static async getHomeNew(userId?: number): Promise<HomeResponse>
  static async getAllSongs(page: number): Promise<SongsResponse>
  static async getLatestSongs(page: number): Promise<SongsResponse>
  static async getCatSongs(catId: number, page: number): Promise<SongsResponse>
  static async getAlbumSongs(albumId: number, page: number): Promise<SongsResponse>
  static async search(text: string, type: string, page: number): Promise<SearchResponse>
  static async getSong(songId: number, userId?: number): Promise<SongResponse>
  static async login(email: string, password: string): Promise<LoginResponse>
  static async register(data: RegisterData): Promise<RegisterResponse>
  static async getProfile(userId: number): Promise<ProfileResponse>
  static async updateProfile(userId: number, data: UpdateData): Promise<UpdateResponse>
  static async toggleFavorite(postId: number, userId: number, type: string): Promise<FavoriteResponse>
  static async rateSong(postId: number, userId: number, rate: number): Promise<RateResponse>
}
```

**Tasks:**
- [ ] Create API service with all endpoints
- [ ] Implement request signing (md5 + salt)
- [ ] Add error handling and retry logic
- [ ] Add response caching
- [ ] Test with Postman first

### Day 3-4: Data Models

**Create:** `src/types/api.ts`

```typescript
// Song
interface Song {
  id: number;
  cat_id: number;
  mp3_type: 'local' | 'url';
  mp3_title: string;
  mp3_url: string;
  mp3_thumbnail_b: string;
  mp3_thumbnail_s: string;
  mp3_artist: string;
  mp3_description: string;
  total_rate: number;
  rate_avg: number;
  total_views: number;
  total_download: number;
  is_favourite: boolean;
  cid: number;
  category_name: string;
  category_image: string;
}

// Category
interface Category {
  cid: number;
  category_name: string;
  category_image: string;
}

// Artist
interface Artist {
  id: number;
  artist_name: string;
  artist_image: string;
}

// Album
interface Album {
  aid: number;
  album_name: string;
  album_image: string;
  artist_ids: string;
}

// Banner
interface Banner {
  bid: number;
  banner_title: string;
  banner_sort_info: string;
  banner_image: string;
  total_songs: number;
  songs_list: Song[];
}

// User
interface User {
  user_id: number;
  name: string;
  email: string;
  phone: string;
}
```

**Tasks:**
- [ ] Define TypeScript interfaces for all API responses
- [ ] Create type guards for response validation
- [ ] Add JSDoc comments

### Day 5-7: Database Migration

**Modify:** `src/db/database.ts`

**Current Tables:**
- songs (local files)
- playlists
- playlist_songs

**New Tables:**
```sql
-- Online songs (from API)
CREATE TABLE online_songs (
  id INTEGER PRIMARY KEY,
  cat_id INTEGER,
  mp3_type TEXT,
  mp3_title TEXT,
  mp3_url TEXT,
  mp3_thumbnail_b TEXT,
  mp3_thumbnail_s TEXT,
  mp3_artist TEXT,
  mp3_description TEXT,
  total_rate INTEGER,
  rate_avg INTEGER,
  total_views INTEGER,
  total_download INTEGER,
  cid INTEGER,
  category_name TEXT,
  category_image TEXT,
  is_favourite BOOLEAN DEFAULT 0,
  is_downloaded BOOLEAN DEFAULT 0,
  local_uri TEXT,
  last_synced_at INTEGER
);

-- Categories
CREATE TABLE categories (
  cid INTEGER PRIMARY KEY,
  category_name TEXT,
  category_image TEXT
);

-- Artists
CREATE TABLE artists (
  id INTEGER PRIMARY KEY,
  artist_name TEXT,
  artist_image TEXT
);

-- Albums
CREATE TABLE albums (
  aid INTEGER PRIMARY KEY,
  album_name TEXT,
  album_image TEXT,
  artist_ids TEXT
);

-- Banners
CREATE TABLE banners (
  bid INTEGER PRIMARY KEY,
  banner_title TEXT,
  banner_sort_info TEXT,
  banner_image TEXT,
  banner_songs TEXT
);

-- User
CREATE TABLE user (
  id INTEGER PRIMARY KEY,
  name TEXT,
  email TEXT,
  phone TEXT,
  auth_id TEXT,
  user_type TEXT
);

-- Search history
CREATE TABLE search_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query TEXT,
  searched_at INTEGER
);
```

**Tasks:**
- [ ] Add new tables for online content
- [ ] Create migration scripts
- [ ] Add sync functions
- [ ] Test migrations

### Day 8-10: Replace Local File Browsing

**Modify:** `src/stores/playerStore.ts`

**Current Flow:**
```
SAF Directory → Read Files → Metadata → Store → Play
```

**New Flow:**
```
API → Database → Store → Play
```

**Tasks:**
- [ ] Remove SAF directory picker
- [ ] Add API data fetching
- [ ] Update `loadLibrary()` to fetch from API
- [ ] Update `playSong()` to handle streaming URLs
- [ ] Add caching for streaming
- [ ] Test streaming playback

### Day 11-12: Home Screen Integration

**Modify:** `app/(tabs)/songs/index.tsx`

**Current:** Shows local songs
**New:** Shows online content from API

**Tasks:**
- [ ] Create HomeScreen component
- [ ] Add banner carousel
- [ ] Add category sections
- [ ] Add trending songs
- [ ] Add latest albums
- [ ] Add popular artists
- [ ] Implement pull-to-refresh

### Day 13-14: Search Integration

**Modify:** `src/components/MusicList.tsx`

**Current:** Filters local songs
**New:** Searches via API

**Tasks:**
- [ ] Add API search endpoint
- [ ] Update search component
- [ ] Add search history
- [ ] Add search suggestions
- [ ] Test search performance

---

## Phase 2: User Features (Week 3-4)

### Day 15-17: Authentication System

**Create:** `src/services/auth.ts`

```typescript
export class AuthService {
  static async login(email: string, password: string): Promise<User>
  static async register(data: RegisterData): Promise<User>
  static async logout(): Promise<void>
  static async getProfile(): Promise<User>
  static async updateProfile(data: UpdateData): Promise<User>
  static async forgotPassword(email: string): Promise<void>
  static async isLoggedIn(): Promise<boolean>
  static async getToken(): Promise<string | null>
}
```

**Create:** `src/stores/authStore.ts`

```typescript
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: UpdateData) => Promise<void>;
}
```

**Tasks:**
- [ ] Create auth service
- [ ] Create auth store
- [ ] Add token persistence
- [ ] Add auto-login on app start
- [ ] Create login screen
- [ ] Create register screen
- [ ] Create forgot password screen
- [ ] Add auth guards to protected routes

### Day 18-19: User Profile

**Create:** `app/(tabs)/profile.tsx`

**Features:**
- User avatar
- Name, email, phone
- Edit profile button
- Stats (songs played, favorites, downloads)
- Settings section
- Logout button

**Tasks:**
- [ ] Create profile screen
- [ ] Add edit profile modal
- [ ] Add stats display
- [ ] Add settings toggles
- [ ] Test profile updates

### Day 20-21: Favorites Sync

**Modify:** `src/stores/playerStore.ts`

**Current:** Local favorites only
**New:** Sync with server

**Tasks:**
- [ ] Add API favorite toggle
- [ ] Sync favorites on login
- [ ] Update favorite UI
- [ ] Add favorite notification
- [ ] Test sync

### Day 22-24: Playlist Sync

**Modify:** `src/stores/playlistStore.ts`

**Current:** Local playlists only
**New:** Sync with server (optional)

**Tasks:**
- [ ] Add API playlist endpoints
- [ ] Sync playlists on login
- [ ] Create playlist from API data
- [ ] Add shared playlists (future)
- [ ] Test sync

### Day 25-26: Download from Server

**Modify:** `src/utils/downloadManager.ts`

**Current:** Downloads from local files
**New:** Downloads from API URLs

**Tasks:**
- [ ] Add server download function
- [ ] Add progress tracking
- [ ] Add download queue
- [ ] Add download notifications
- [ ] Test downloads

### Day 27-28: Push Notifications

**Add:** `expo-notifications`

**Tasks:**
- [ ] Add push notification setup
- [ ] Register device token
- [ ] Handle notification taps
- [ ] Add notification preferences
- [ ] Test notifications

---

## Phase 3: Monetization (Week 5)

### Day 29-31: AdMob Integration

**Add:** `react-native-google-mobile-ads`

**Configuration:**
```json
// app.json
{
  "expo": {
    "plugins": [
      [
        "react-native-google-mobile-ads",
        {
          "android_app_id": "ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX",
          "ios_app_id": "ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX"
        }
      ]
    ]
  }
}
```

**Ad Types:**
1. **Banner Ads** - Bottom of home screen, search results
2. **Interstitial Ads** - Between songs (every N songs)
3. **Rewarded Ads** - Optional (for extra features)

**Tasks:**
- [ ] Install and configure AdMob
- [ ] Create ad components
- [ ] Add banner ads to home screen
- [ ] Add interstitial ads between songs
- [ ] Add ad frequency controls
- [ ] Test ad loading and display
- [ ] Configure ad placement

### Day 32-33: Ad Placement Strategy

**Banner Ads:**
- Home screen bottom
- Search results bottom
- Library screen bottom

**Interstitial Ads:**
- After every 3 songs
- On app open (once per session)
- After download complete

**Tasks:**
- [ ] Implement ad frequency logic
- [ ] Add ad disable for premium (future)
- [ ] Track ad performance
- [ ] Optimize ad loading

### Day 34-35: Premium Features (Future)

**Optional:** Remove ads for premium users

**Tasks:**
- [ ] Add in-app purchases (future)
- [ ] Add premium state to user
- [ ] Conditionally show ads
- [ ] Add premium badge

---

## Phase 4: Polish & Launch (Week 6)

### Day 36-37: UI Polish

**Tasks:**
- [ ] Add loading skeletons
- [ ] Add error boundaries
- [ ] Add empty states
- [ ] Add pull-to-refresh everywhere
- [ ] Add haptic feedback
- [ ] Test on multiple devices

### Day 38-39: Performance Optimization

**Tasks:**
- [ ] Optimize image loading
- [ ] Add lazy loading
- [ ] Optimize database queries
- [ ] Add caching strategy
- [ ] Reduce bundle size
- [ ] Test performance

### Day 40-41: Testing

**Tasks:**
- [ ] Unit tests for services
- [ ] Integration tests
- [ ] E2E testing
- [ ] Beta testing
- [ ] Bug fixes

### Day 42: Launch Preparation

**Tasks:**
- [ ] Update app.json
- [ ] Generate production build
- [ ] Prepare store listing
- [ ] Create screenshots
- [ ] Write app description
- [ ] Submit to stores

---

## Technical Specifications

### API Integration

**Base URL:** `https://app.jambhbhakti.com/api.php`

**Request Format:**
```
POST /api.php
Content-Type: application/x-www-form-urlencoded

data=BASE64_ENCODED_JSON
```

**Signing:**
```typescript
const salt = generateRandomSalt();
const sign = md5('viaviweb' + salt);
const payload = {
  method_name: 'home',
  sign,
  salt,
  package_name: 'com.Jambh.bhakti',
  user_id: userId,
  ...params
};
const encoded = btoa(JSON.stringify(payload));
```

### Database Schema

**SQLite Tables:**
- online_songs (API songs)
- categories (from API)
- artists (from API)
- albums (from API)
- banners (from API)
- user (logged in user)
- playlists (local + synced)
- playlist_songs (junction)
- favorites (local + synced)
- downloads (downloaded songs)
- search_history (recent searches)

### State Management

**Zustand Stores:**
- `usePlayerStore` - Playback state
- `usePlaylistStore` - Playlists and favorites
- `useAuthStore` - Authentication
- `useSettingsStore` - User preferences

### File Structure

```
src/
├── config/
│   └── api.ts
├── db/
│   └── database.ts
├── services/
│   ├── api.ts
│   ├── auth.ts
│   ├── download.ts
│   └── notification.ts
├── stores/
│   ├── playerStore.ts
│   ├── playlistStore.ts
│   ├── authStore.ts
│   └── settingsStore.ts
├── types/
│   └── api.ts
├── utils/
│   ├── helpers.ts
│   └── cache.ts
└── components/
    ├── ads/
    │   ├── BannerAd.tsx
    │   └── InterstitialAd.tsx
    ├── auth/
    │   ├── LoginForm.tsx
    │   └── RegisterForm.tsx
    └── ui/
        └── ... (existing components)
```

---

## Risk Mitigation

### Technical Risks

| Risk | Mitigation |
|------|------------|
| API changes | Version API, add fallbacks |
| Network errors | Add retry logic, offline cache |
| Audio buffering | Pre-buffer, show loading state |
| Storage limits | Implement cleanup strategy |
| Ad load failures | Fallback to no ad |

### Schedule Risks

| Risk | Mitigation |
|------|------------|
| Scope creep | Stick to MVP features |
| Technical debt | Code review, refactoring |
| Testing delays | Start testing early |
| Store rejection | Follow guidelines strictly |

---

## Success Metrics

### Performance
- App startup: < 2 seconds
- Song play start: < 3 seconds
- API response: < 500ms
- Smooth scrolling: 60fps

### User Engagement
- Daily active users
- Sessions per day
- Songs played per session
- Download rate
- Favorite rate

### Revenue
- Ad impressions
- Click-through rate
- Revenue per user

### Quality
- Crash rate: < 1%
- ANR rate: < 0.5%
- User rating: > 4.0
- Store approval: First submission

---

## Appendix: API Endpoints Reference

### Home
- `home` - Get home data (banners, trending, albums, artists)
- `home_new` - Get home data (lightweight)
- `app_details` - Get app settings

### Songs
- `all_songs` - Get all songs (paginated)
- `latest` - Get latest songs
- `single_song` - Get single song details
- `song_download` - Track download
- `get_recent_songs` - Get songs by IDs

### Categories
- `cat_list` - Get all categories
- `cat_songs` - Get songs by category

### Artists
- `recent_artist_list` - Get recent artists
- `artist_list` - Get all artists
- `artist_album_list` - Get artist's albums
- `artist_name_songs` - Get songs by artist

### Albums
- `album_list` - Get all albums
- `album_songs` - Get album songs
- `banner_songs` - Get banner songs

### Playlists
- `playlist` - Get all playlists
- `playlist_songs` - Get playlist songs

### User
- `user_register` - Register new user
- `user_login` - Login user
- `user_profile` - Get user profile
- `user_profile_update` - Update profile
- `forgot_pass` - Reset password

### Search
- `song_search` - Search songs, artists, albums

### Favorites
- `favourite_post` - Toggle favorite
- `get_favourite_post` - Get favorites

### Rating
- `song_rating` - Rate a song

### Reports
- `song_report` - Report a song
- `song_suggest` - Suggest a song

---

**Decision:** `rn-music-player` is LOCKED as the base project  
**Locked:** 2026-09-08  
**See:** `PROJECT_LOCK.md` for confirmation

---

**Document Generated:** 2026-09-08  
**Next Step:** Begin Phase 1 - Core Integration
