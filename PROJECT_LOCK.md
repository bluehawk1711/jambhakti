# Project Lock Decision

**Locked:** 2026-09-08
**Active Project:** `mobile/`
**Decision:** CONFIRMED (supersedes the original `rn-music-player` lock)

---

## Decision History

1. **2026-09-08 (initial):** `rn-music-player` was locked as base project based on the comparison in `comparison.md`.
2. **2026-09-08 (final):** Decision **reversed** — a fresh `mobile/` project was scaffolded with BNA UI + Expo SDK 57 + TypeScript. All new development happens in `mobile/`. The `rn-music-player` folder is kept only as a code reference (TrackPlayer patterns, lyrics system).

---

## Rationale (Final)

| Factor | Winner |
|--------|--------|
| UI Components | `mobile` (BNA UI, 19 pre-installed, owned code) |
| Expo SDK | `mobile` (SDK 57 vs SDK 53) |
| React Native | `mobile` (0.86 vs 0.79.6) |
| Type Safety | `mobile` (TypeScript strict from day one) |
| Maintenance | `mobile` (fresh scaffold, no legacy SAF/local-file code to rip out) |
| Upgrade Path | `mobile` (expo-audio is the Expo-native future vs react-native-track-player) |

---

## Stack (Locked)

| Decision | Choice |
|----------|--------|
| Active project | `mobile/` |
| UI library | BNA UI + StyleSheet (no NativeWind) |
| Navigation | Expo Router 57 (Native Tabs) |
| State | Zustand 5 (persisted to AsyncStorage) |
| Database | SQLite (expo-sqlite) |
| Audio | expo-audio |
| Package manager | pnpm |
| Push notifications | OneSignal |
| Ads | AdMob |
| Auth | Mandatory login/register (BNA Tabs) |
| Component size | No file > 500 lines |

---

## What to Keep from `rn-music-player` (reference only)

- [ ] Synced lyrics system (LRC format) — port if lyrics feature is added
- [ ] Queue management UX patterns
- [ ] Playlist management flows

---

## What Was Built in `mobile/`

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

---

## Project Commands

```bash
# Mobile app (ACTIVE)
cd mobile
pnpm install
pnpm start
pnpm run typecheck
pnpm expo run:android
pnpm expo run:ios

# Backend
php -S localhost:8000 -t backend
```

---

## Backend API Base URL

```
Production: https://app.jambhbhakti.com/api.php
Local:      http://localhost:8000/api.php
```

---

**Status: LOCKED — `mobile/` is the single source of truth. No changes to this decision without explicit approval.**
