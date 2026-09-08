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
├── mobile/               React Native app (ACTIVE PROJECT - BNA UI)
│   ├── components/ui/    BNA UI components (19 pre-installed)
│   ├── lib/api/          API layer (config, methods, adapter)
│   ├── lib/store/        Zustand stores (auth, player, api)
│   ├── lib/db/           SQLite database layer
│   ├── app/              Expo Router screens
│   ├── hooks/            BNA UI hooks (useColor, etc.)
│   ├── theme/            BNA UI theme (colors, globals)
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

---

## Tech Stack

### Backend
- PHP 7.4 + MySQL/MariaDB
- Base URL: `http://localhost:8000/api.php`
- API Key: `viaviweb` (MD5 signing)
- Package: `com.Jambh.bhakti`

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

---

## Work Completed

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

### Documentation (2026-09-08)
- [x] Created `AGENTS.md` - Project rules, conventions
- [x] Created `memory.md` - This file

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
| `mobile/components/PlayerBar.tsx` | Mini player component |
| `mobile/types/song.ts` | Song, Playlist interfaces |
| `mobile/components/ui/audio-player.tsx` | BNA AudioPlayer |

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

## Next Steps

### Immediate
1. Add authentication screens (Login/Register)
2. Add library/favorites screen
3. Add category browsing
4. Add player queue management
5. Test with live backend

### Backend Required
1. Implement the 10 compulsory API changes (from api.md)
2. Set up MySQL database with `install/database.sql`
3. Configure push notification endpoints

### Future
1. Add AdMob integration
2. Add OneSignal push notifications
3. Add offline downloads
4. Add lyrics feature (currently hidden in rn-music-player)
