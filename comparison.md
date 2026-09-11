# Mobile App Comparison: `mobile` vs `rn-music-player`

**Date:** 2026-09-08
**Status:** HISTORICAL — Decision made, `mobile/` is active project
**Purpose:** Determine which project to use for building the full Jambhakti music streaming app

---

## Executive Summary

| Aspect | `mobile` (Expo Managed) | `rn-music-player` (Expo + Native) |
|--------|------------------------|-------------------------------------|
| **Overall Score** | 8/10 | 8/10 |
| **Recommended** | **Yes (WINNER)** | No |
| **Reason** | Fresh start, BNA UI, SDK 57, TypeScript | Legacy project, kept as reference |

---

## Final Decision

**Decision:** Use `mobile/` as the active project (fresh scaffold with BNA UI).
**Date:** 2026-09-08
**See:** `PROJECT_LOCK.md` for confirmation

**Reasons:**
1. BNA UI components (19 pre-installed, owned code)
2. Expo SDK 57 (latest)
3. React Native 0.86
4. TypeScript strict from day one
5. Fresh scaffold, no legacy code to rip out
6. expo-audio is the Expo-native future
7. All new development happens in `mobile/`

---

## What Was Built in `mobile/`

### Phase 1: Foundation
- [x] BNA UI scaffold (19 components)
- [x] API layer (`lib/api/` — config, MD5-signed requests, 30+ methods, adapter)
- [x] Zustand stores (auth, player, api)
- [x] SQLite database layer (`lib/db/database.ts`)
- [x] Auth screens (login/register)
- [x] Home screen with featured/playlist/trending sections
- [x] Search screen
- [x] Player screen + mini PlayerBar
- [x] Offline detection (`useOffline` + `OfflineScreen`)
- [x] Onboarding (once per device)

### Phase 2: Features
- [x] Fixed cover art display
- [x] Fixed player heart button
- [x] Fixed home screen dead buttons
- [x] Library screen with real store data
- [x] Forgot password screen
- [x] AdMob integration (interstitial ads + consent flow)
- [x] Push notifications (OneSignal)
- [x] Search debounce (400ms)
- [x] Missing layout files
- [x] Theme system adoption (all screens)
- [x] iOS widgets data bridge

---

## What to Keep from `rn-music-player` (reference only)

- Synced lyrics system (LRC format) — port if lyrics feature is added
- Queue management UX patterns
- Playlist management flows

---

## Remaining Work

### Backend
- [ ] Delete duplicate `is_favourite()` in api.php
- [ ] Fix `song_suggest` upload validation
- [ ] Fix N+1 queries
- [ ] Batch `is_favourite()` checks
- [ ] Remove `JSON_PRETTY_PRINT`
- [ ] Add session hardening

### Mobile
- [ ] SQLite caching layer
- [ ] Playlist/artist/rating screens
- [ ] Offline handling improvements

---

**Document Generated:** 2026-09-08
**Last Updated:** 2026-09-10
