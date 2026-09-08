# Project Lock: rn-music-player

**Locked:** 2026-09-08  
**Base Project:** `rn-music-player`  
**Decision:** CONFIRMED

---

## Rationale

| Factor | Winner |
|--------|--------|
| Audio Player | `rn-music-player` (TrackPlayer) |
| Database | `rn-music-player` (SQLite) |
| State Management | `rn-music-player` (Zustand) |
| Type Safety | `rn-music-player` (TypeScript) |
| Features | `rn-music-player` (27 screens) |
| Code Quality | `rn-music-player` (8000+ lines) |
| Total Work | `rn-music-player` (27-42 days) |

---

## What to Keep from `rn-music-player`

- [x] TrackPlayer setup and playback service
- [x] SQLite database layer
- [x] Zustand stores (playerStore, playlistStore)
- [x] All UI components (23+)
- [x] Synced lyrics system
- [x] Playlist management
- [x] Artist/Album browsing
- [x] NativeWind styling
- [x] Expo Router navigation

---

## What to Add

- [ ] API service layer (`src/services/api.ts`)
- [ ] User authentication (`src/services/auth.ts`)
- [ ] AdMob integration
- [ ] Online streaming support
- [ ] Server-side downloads
- [ ] Push notifications
- [ ] User profile screen
- [ ] Banner/carousel components

---

## What to Remove/Replace

- [ ] Remove SAF directory picker (local file browsing)
- [ ] Replace with API data fetching
- [ ] Update database schema for online content

---

## Project Commands

```bash
# Navigate to project
cd D:\side-projects\Apps\jambhakti\rn-music-player

# Install dependencies
npm install

# Start development
npx expo start

# Start for Android
npx expo run:android

# Start for iOS
npx expo run:ios

# Build for production
eas build --platform android
eas build --platform ios
```

---

## Backend API Base URL

```
Production: https://app.jambhbhakti.com/api.php
Local:      http://localhost:8000/api.php
```

---

**Status: LOCKED - No changes to this decision without explicit approval**
