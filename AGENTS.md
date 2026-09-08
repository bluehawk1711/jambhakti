# AGENTS.md - Project Guidelines

## Project Overview

**Jambhakti** is a full-stack Jain devotional music streaming app.

- **Backend:** PHP 7.4 + MySQL (Viaviwebtech template, pirated)
- **Mobile:** React Native 0.79.6 + Expo SDK 53 (TypeScript)
- **Base Project:** `rn-music-player` (LOCKED)

---

## Package Manager

**LOCKED: pnpm**

```bash
# Install dependencies
pnpm install

# Add dependency
pnpm add <package>

# Add dev dependency
pnpm add -D <package>

# Run scripts
pnpm run dev
pnpm run build

# Do NOT use npm or yarn
```

---

## Code Style

### TypeScript
- Strict mode enabled
- Use interfaces over types for objects
- No `any` types - use proper typing
- Use `as const` for literal types

### React Native / Expo
- Expo Router for navigation
- Zustand for state management (not Context)
- SQLite for persistent data
- NativeWind for styling (Tailwind classes)
- Functional components only (no class components)

### Naming Conventions
- Files: `camelCase.ts` for utils, `PascalCase.tsx` for components
- Components: `PascalCase` (e.g., `SongCard.tsx`)
- Hooks: `use` prefix (e.g., `usePlayerStore.ts`)
- Types: `PascalCase` (e.g., `ApiSong`, `Song`)
- Constants: `UPPER_SNAKE_CASE`

### File Structure
```
rn-music-player/
├── app/              Expo Router pages
├── components/       Reusable UI components
├── constants/        Theme, layouts
├── hooks/            Custom React hooks
├── tools/            Utilities, DB, stores, services
│   ├── services/     API layer, config
│   ├── store/        Zustand stores
│   ├── db.ts         SQLite database
│   └── ...
├── types/            TypeScript interfaces
└── assets/           Images, fonts
```

---

## API Integration

### Base Config
```typescript
// tools/services/apiConfig.ts
API_CONFIG.baseUrl = "http://localhost:8000/api.php";
API_CONFIG.saltKey = "viaviweb";
API_CONFIG.packageName = "com.Jambh.bhakti";
```

### Request Format
- POST with Base64-encoded JSON in `data` field
- Signed with MD5: `md5("viaviweb" + salt)`
- All responses wrapped in `ONLINE_MP3` key

### Making API Calls
```typescript
import { api } from "@/tools/services/apiMethods";

// Get home data
const homeData = await api.getHome(userId);

// Search songs
const results = await api.searchSongs("ganesh");

// Get category songs
const songs = await api.getCategorySongs(1, userId);
```

---

## Git Workflow

### Branch Strategy
- `main` - Production ready
- `develop` - Integration branch
- `feature/*` - Feature branches
- `fix/*` - Bug fixes

### Commit Messages
```
feat: add push notification support
fix: resolve search parameter mismatch
chore: update dependencies
refactor: extract API service layer
```

### Before Committing
1. Run typecheck: `pnpm run typecheck`
2. Run linter: `pnpm run lint`
3. Ensure no console errors

---

## Testing

### Manual Testing Checklist
- [ ] App loads without crash
- [ ] Home screen displays API data
- [ ] Songs play from streaming URLs
- [ ] Search returns results
- [ ] Favorites sync with server
- [ ] Push notifications received
- [ ] Ads display correctly
- [ ] Offline mode works

### Test Ad Unit IDs (Development)
```
Android App ID: ca-app-pub-3940256099942544~3347511713
Android Banner: ca-app-pub-3940256099942544/6300978111
Android Interstitial: ca-app-pub-3940256099942544/1033173712
iOS App ID: ca-app-pub-3940256099942544~1458002511
iOS Banner: ca-app-pub-3940256099942544/2934735716
iOS Interstitial: ca-app-pub-3940256099942544/4411468910
```

---

## Environment Variables

Create `.env` in `rn-music-player/`:
```
EXPO_PUBLIC_API_URL=http://localhost:8000/api.php
EXPO_PUBLIC_ADMOB_ANDROID_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
EXPO_PUBLIC_ADMOB_IOS_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
EXPO_PUBLIC_FCM_SENDER_ID=your_sender_id
```

---

## Authentication

**MANDATORY: All users must be authenticated to use the app.**

- No guest mode or anonymous access
- Login/Register screen is the first screen shown
- `user_id` must be passed to ALL API calls
- Favorites, playlists, downloads require auth
- Unauthenticated users see login prompt

### Auth Flow
```
App Launch → Check stored token
  → Has token? → Validate with server → Valid? → Home Screen
  → No token / Invalid? → Login/Register Screen
  → Login Success → Store token → Home Screen
```

### Auth Storage
- Store `user_id`, `user_name`, `user_email` in Zustand (persisted to AsyncStorage)
- Store FCM token on server after login
- Clear all data on logout

---

## Security Rules

1. **Never commit** `.env` files, API keys, or secrets
2. **Never commit** `google-services.json` or `GoogleService-Info.plist`
3. **Never commit** `node_modules/` or build artifacts
4. **Always use** test ad IDs in development
5. **Always use** test FCM credentials in development
6. **Rotate** any exposed keys immediately

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `tools/services/apiConfig.ts` | API base URL, salt key |
| `tools/services/api.ts` | Request signing, HTTP client |
| `tools/services/apiMethods.ts` | All 32 API methods |
| `tools/services/apiAdapter.ts` | Convert API songs to app Song type |
| `tools/db.ts` | SQLite database layer |
| `tools/store/usePlayerStore.ts` | Player state + playlist store |
| `types/types.ts` | Core Song, Playlist, Album types |
| `types/api.ts` | API response interfaces |
| `app/_layout.tsx` | Root layout, DB init |

---

## Debugging

### Common Issues

**TypeScript errors after editing db.ts:**
- Ensure all functions are exported
- Check Song type has all required fields

**API request fails:**
- Check backend is running: `php -S localhost:8000 -t backend`
- Check CORS headers in `api.php`
- Check network permissions in `app.json`

**Push notifications not working:**
- Ensure `google-services.json` is in place
- Check FCM server key in backend settings
- Test with Expo push notification tool

---

## Lock Status

| Decision | Status | Date |
|----------|--------|------|
| Base project: `rn-music-player` | LOCKED | 2026-09-08 |
| Package manager: `pnpm` | LOCKED | 2026-09-08 |
| Push notifications: FCM | LOCKED | 2026-09-08 |
| Ads: AdMob | LOCKED | 2026-09-08 |
| State management: Zustand | LOCKED | 2026-09-08 |
| Navigation: Expo Router | LOCKED | 2026-09-08 |
| Styling: NativeWind | LOCKED | 2026-09-08 |
| Database: SQLite | LOCKED | 2026-09-08 |
