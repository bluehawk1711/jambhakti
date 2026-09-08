# Memory.md - Project State & Work Log

**Last Updated:** 2026-09-08

---

## Project State

```
Jambhakti/
├── backend/              PHP backend (Viaviwebtech template, pirated)
│   ├── api.php           Main API (32 methods)
│   ├── install/          database.sql schema
│   └── ...
├── rn-music-player/      React Native app (BASE PROJECT - LOCKED)
│   ├── tools/services/   API layer (NEW - Phase 1)
│   ├── types/api.ts      API interfaces (NEW - Phase 1)
│   └── ...
└── mobile/               (Reference project - not used)
```

---

## Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Base project | `rn-music-player` | Better architecture (TrackPlayer, SQLite, Zustand, TypeScript) |
| Package manager | pnpm | Faster, stricter dependency resolution |
| Push notifications | FCM (Firebase Cloud Messaging) | Free, reliable, Expo-supported |
| Ads | AdMob (react-native-google-mobile-ads) | Industry standard, better payouts |
| State management | Zustand | Already in rn-music-player, lightweight |
| Navigation | Expo Router | Already in rn-music-player, file-based |
| Styling | NativeWind | Already in rn-music-player, Tailwind CSS |
| Database | SQLite | Already in rn-music-player, persistent |

---

## Work Completed

### Phase 0: Research & Planning (2026-09-08)
- [x] Full backend structure review (~2,139 files, ~2.5GB)
- [x] Created `api.md` - Complete API documentation (32 methods)
- [x] Created `security.md` - Critical security audit
- [x] Created `comparison.md` - mobile vs rn-music-player comparison
- [x] Created `plan.md` - 6-week implementation plan
- [x] Created `PROJECT_LOCK.md` - Decision lock file
- [x] Updated `README.md` - Backend start guide

### Phase 1: API Layer (2026-09-08)
- [x] Created `types/api.ts` - 25+ TypeScript interfaces for API responses
- [x] Created `tools/services/apiConfig.ts` - API configuration (base URL, salt, package name)
- [x] Created `tools/services/api.ts` - Request signing (MD5), POST encoding, retry logic
- [x] Created `tools/services/apiMethods.ts` - All 32 API method functions
- [x] Created `tools/services/apiAdapter.ts` - Convert ApiSong → Song type
- [x] Created `tools/services/migrations.ts` - DB migration helper for online fields
- [x] Updated `types/types.ts` - Added 12 online fields to Song interface
- [x] Updated `tools/db.ts` - Added online columns to schema
- [x] Verified: 0 new TypeScript errors

### Documentation (2026-09-08)
- [x] Created `AGENTS.md` - Project rules, conventions, lock status
- [x] Created `memory.md` - This file
- [x] Updated `.gitignore` - Backend uploads/images excluded
- [x] Updated `rn-music-player/.gitignore` - pnpm locked, yarn/npm excluded
- [x] Updated `api.md` - Added 10 compulsory API changes with SQL and PHP code

---

## Phase 1 Files Created/Modified

| File | Action | Purpose |
|------|--------|---------|
| `types/api.ts` | CREATED | API response interfaces |
| `types/types.ts` | MODIFIED | Added online fields to Song |
| `tools/db.ts` | MODIFIED | Added online columns + restored all functions |
| `tools/services/apiConfig.ts` | CREATED | API config |
| `tools/services/api.ts` | CREATED | Request signing + HTTP client |
| `tools/services/apiMethods.ts` | CREATED | 32 API method functions |
| `tools/services/apiAdapter.ts` | CREATED | ApiSong → Song converter |
| `tools/services/migrations.ts` | CREATED | DB migration helper |

---

## Backend Required Changes (from api.md)

| # | Change | Priority | Status |
|---|--------|----------|--------|
| 1 | Save push token endpoint | CRITICAL | Pending |
| 2 | FCM notification helper | CRITICAL | Pending |
| 3 | AdMob config fields | CRITICAL | Pending |
| 4 | Fix search parameter (`search` vs `search_text`) | CRITICAL | Pending |
| 5 | Add CORS headers | CRITICAL | Pending |
| 6 | Device tracking endpoint | Important | Pending |
| 7 | Song streaming endpoint | Important | Pending |
| 8 | Batch song details endpoint | Important | Pending |
| 9 | Replace MD5 password hashing | Security | Pending |
| 10 | Add rate limiting | Security | Pending |

---

## Tech Stack Summary

### Backend
- PHP 7.4 + MySQL/MariaDB
- PHPMailer 6.0.7
- Base URL: `http://localhost:8000/api.php`
- API Key: `viaviweb` (MD5 signing)
- Package: `com.Jambh.bhakti`

### Mobile App
- React Native 0.79.6 + Expo SDK 53
- TypeScript (strict)
- Expo Router 5 (navigation)
- Zustand 5 (state management)
- SQLite (database)
- react-native-track-player (audio playback)
- NativeWind (Tailwind CSS styling)

### New Dependencies (to be added)
- `react-native-google-mobile-ads` - AdMob ads
- `expo-notifications` - Push notifications
- `@react-native-firebase/app` - Firebase core
- `@react-native-firebase/messaging` - FCM

---

## Next Steps

### Immediate (Phase 2)
1. Create Zustand store for API data (`useApiStore.ts`)
2. Update `_layout.tsx` to run migrations on startup
3. Build Home screen with API data
4. Build Search screen
5. Build Category/Artist/Album browsing

### Backend Required
1. Implement the 10 compulsory API changes
2. Set up MySQL database with `install/database.sql`
3. Add new tables (`tbl_push_tokens`, `tbl_devices`, `tbl_rate_limits`)
4. Configure FCM server key in settings

### Testing
1. Start backend: `php -S localhost:8000 -t backend`
2. Test API: `curl -X POST http://localhost:8000/api.php -d "data=..."`
3. Run app: `cd rn-music-player; pnpm install; pnpm expo start`

---

## Known Issues

1. **Pre-existing TypeScript errors (5)** - Not introduced by our changes:
   - `addToPlaylist.tsx:149` - overflowY not in ViewStyle
   - `LayoutScreen.tsx:234,242` - Props mismatch
   - `SyncedLyrics.tsx:50` - Timeout type
   - `constants/layouts.ts:1` - Missing module declaration

2. **Backend security vulnerabilities** - Documented in `security.md`:
   - SQL injection in 50+ locations
   - Hardcoded API token
   - Plaintext/MD5 passwords
   - Exposed file manager

---

## Key Commands

```bash
# Backend
cd D:\side-projects\Apps\jambhakti
php -S localhost:8000 -t backend

# Mobile App
cd D:\side-projects\Apps\jambhakti\rn-music-player
pnpm install
pnpm expo start

# Typecheck
pnpm run typecheck

# Build Android
pnpm expo run:android

# Build iOS
pnpm expo run:ios
```
