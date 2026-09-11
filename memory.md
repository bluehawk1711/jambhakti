# Memory.md - Project State & Work Log

**Last Updated:** 2026-09-10

---

## Project State

```
jambhakti/
├── backend/              PHP backend (Viaviwebtech template, pirated)
│   ├── api.php           Main API (32 methods)
│   ├── install/          database.sql schema
│   ├── migrations/       Database indexes
│   └── ...
├── mobile/               React Native app (ACTIVE PROJECT - BNA UI)
│   ├── components/ui/    BNA UI components (19 pre-installed)
│   ├── lib/api/          API layer (config, methods, adapter)
│   ├── lib/store/        Zustand stores (auth, player, api)
│   ├── lib/db/           SQLite database layer
│   ├── app/              Expo Router screens
│   ├── hooks/            BNA UI hooks (useColor, etc.)
│   ├── theme/            BNA UI theme (colors, globals)
│   ├── providers/        AdMob + OneSignal providers
│   ├── widgets/          iOS widgets
│   └── types/            TypeScript interfaces
├── rn-music-player/      React Native app (LEGACY - Code reference only)
└── web/                  Web app (Not active)
```

---

## Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Active project | `mobile` | Fresh start with BNA UI, Expo SDK 57 |
| UI library | BNA UI + Expo UI | Better components, shadcn-inspired, owned code |
| Package manager | pnpm | Faster, stricter dependency resolution |
| Push notifications | OneSignal | Already configured in backend |
| Ads | AdMob | Industry standard, test IDs configured |
| State management | Zustand | Lightweight, persistent with AsyncStorage |
| Navigation | Expo Router | File-based, already in BNA scaffold |
| Styling | StyleSheet (BNA theme) | No NativeWind - using BNA's useColor hook |
| Database | SQLite | expo-sqlite, persistent |
| Audio playback | expo-audio + BNA AudioPlayer | Modern, Expo-native, background playback |
| Authentication | Mandatory | All users must login/register |
| Backend framework | PHP (fix existing) | Fixed 5 bugs + added save_push_token + bcrypt migration. Admin panel stays PHP. No need to maintain two backends. |
| Password hashing | bcrypt (12 rounds) w/ hybrid MD5 migration | New users get bcrypt, legacy users silently upgraded on first successful login (`includes/bcrypt.php`). |

---

## Tech Stack

### Backend
- PHP 7.4 + MySQL/MariaDB
- Base URL: `http://localhost:8000/api.php`
- API Key: `viaviweb` (MD5 signing)
- Package: `com.Jambh.bhakti`
- Rate limiting: 60 req/min/IP (API), 5 attempts/15min (admin login)
- Bcrypt password hashing with MD5 migration

### Mobile App (Active)
- Expo SDK 57
- React Native 0.86
- React 19.2.3
- TypeScript (strict)
- Expo Router 57
- Zustand 5
- expo-sqlite
- expo-audio (replaces react-native-track-player)
- BNA UI components (shadcn-inspired)
- Lucide React Native icons
- react-native-google-mobile-ads (AdMob)
- react-native-onesignal (Push notifications)

---

## Work Completed

### PHP backend fixes (2026-09-10)
- [x] Fixed htmlentities login bug (api.php:1886-1887)
- [x] Added save_push_token endpoint (#31)
- [x] Created `backend/migrations/001_create_tbl_push_tokens.sql`
- [x] Added bcrypt password hashing (`includes/bcrypt.php`)
- [x] Fixed SQL injection vulnerabilities — added intval() for numeric IDs
- [x] Restored `checkSignSalt()` with prepared statements
- [x] Restored `cleanInput()` 
- [x] Restored `create_thumb_image()` with MIME validation
- [x] Fixed `profile.php` — bcrypt + prepared statements
- [x] Migrated `forgot_pass` to bcrypt + prepared statements
- [x] Added API-wide rate limiting (60 req/min/IP)
- [x] Added database indexes (`migrations/add_indexes.sql`)

### Security hardening (2026-09-10)
- [x] Deleted: lb_helper_andriod.php, lb_helper_bundle.php, .lic, filemanager/, install/*
- [x] Rewrote: function.php, connection.php, login_db.php, processData.php
- [x] Fixed: api.php — 69 sanitization calls, bcrypt, rate limiting
- [x] Fixed: index.php — removed default admin/admin pre-filled values
- [x] Created: includes/bcrypt.php, .htaccess, migrations/add_indexes.sql

### Mobile app features (2026-09-10)
- [x] Fixed cover art display (MusicList.tsx)
- [x] Fixed player heart button (toggleFavorite with filled/outlined state)
- [x] Fixed home screen dead buttons (Liked Songs → /favorites, others → "Coming Soon")
- [x] Library screen with real store data (favorites, allSongs, recent plays)
- [x] Forgot password screen (app/auth/forgot-password.tsx)
- [x] AdMob integration (react-native-google-mobile-ads)
- [x] Push notifications (react-native-onesignal)
- [x] Search debounce (400ms, min 2 chars)
- [x] Missing layout files (albums, favorites, profile)
- [x] Theme system adoption (15+ screens + shared components)
- [x] iOS widgets data bridge (lib/widgetBridge.ts)

### Phase 0: Research & Planning (2026-09-08)
- [x] Full backend structure review (~2,139 files, ~2.5GB)
- [x] Created `api.md` - Complete API documentation (32 methods)
- [x] Created `security.md` - Critical security audit
- [x] Created `comparison.md` - Project comparison
- [x] Created `plan.md` - 6-week implementation plan
- [x] Created `PROJECT_LOCK.md` - Decision lock file

### Phase 1: Mobile App Foundation (2026-09-08)
- [x] Created new `mobile/` project with BNA CLI
- [x] Expo SDK 57 + React Native 0.86
- [x] BNA UI components pre-installed (19 components)
- [x] expo-audio configured for background playback
- [x] Zustand stores (auth, player, api)
- [x] SQLite database layer
- [x] API layer (config, signing, methods, adapter)
- [x] Home screen with song list
- [x] Search screen with search functionality
- [x] Player screen with BNA AudioPlayer
- [x] PlayerBar component (mini player)
- [x] App config (app.json with env vars)

---

## Key Files

| File | Purpose |
|------|---------|
| `mobile/app.json` | App config with env vars |
| `mobile/.env` | Environment variables |
| `mobile/lib/api/apiConfig.ts` | API base URL, salt key |
| `mobile/lib/api/api.ts` | Request signing, HTTP client |
| `mobile/lib/api/apiMethods.ts` | All 32 API methods |
| `mobile/lib/api/apiAdapter.ts` | ApiSong → Song converter |
| `mobile/lib/db/database.ts` | SQLite database layer |
| `mobile/lib/store/useAuthStore.ts` | Auth state (user, token) |
| `mobile/lib/store/usePlayerStore.ts` | Player state + playback |
| `mobile/lib/store/useApiStore.ts` | API data cache |
| `mobile/lib/widgetBridge.ts` | iOS widgets data bridge |
| `mobile/components/PlayerBar.tsx` | Mini player component |
| `mobile/components/MusicList.tsx` | Song list with cover art |
| `mobile/types/song.ts` | Song, Playlist interfaces |
| `mobile/components/ui/audio-player.tsx` | BNA AudioPlayer |
| `mobile/providers/admob-provider.tsx` | AdMob integration |
| `mobile/providers/onesignal-provider.tsx` | Push notifications |
| `backend/includes/bcrypt.php` | Hybrid MD5→bcrypt password scheme |
| `backend/migrations/add_indexes.sql` | Database indexes |

---

## Commands

```bash
# Backend
cd D:\side-projects\Apps\jambhakti
php -S localhost:8000 -t backend

# Mobile App
cd D:\side-projects\Apps\jambhakti\mobile
pnpm install
pnpm start

# Typecheck
pnpm run typecheck

# Build Android
pnpm expo run:android

# Build iOS
pnpm expo run:ios
```

---

## Remaining Work

### Backend
- [ ] Delete duplicate `is_favourite()` in api.php
- [ ] Fix `song_suggest` upload validation
- [ ] Fix N+1 queries in home trending, banner songs, playlist_songs
- [ ] Batch `is_favourite()` checks
- [ ] Remove `JSON_PRETTY_PRINT` for API responses
- [ ] Add session hardening (cookie_httponly, cookie_secure, samesite)
- [ ] Add CSRF tokens to admin forms

### Mobile
- [ ] SQLite caching layer
- [ ] Playlist/artist/rating screens
- [ ] Offline handling improvements

### Documentation
- [x] Updated PLAN.md to reflect completed work
- [x] Updated REVIEW.md with completed fixes
- [x] Updated security.md with all fixes
- [x] Updated memory.md with current state
