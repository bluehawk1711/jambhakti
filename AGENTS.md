# AGENTS.md - Project Guidelines

## Project Overview

**Jambh Bhakti** is a full-stack devotional music streaming app.

- **Backend:** PHP 7.4 + MySQL + OneSignal 
- **Mobile:** React Native 0.86 + Expo SDK 57 (TypeScript)
- **Active Project:** `mobile/` (BNA UI)

---

## Package Manager

**LOCKED: npm**

```bash
# Install dependencies
npm install

# Add dependency
npm install <package>

# Add dev dependency
npm install --save-dev <package>

# Run scripts
npm run dev
npm run build

# Do NOT use pnpm or yarn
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
- Zustand for state management
- SQLite for persistent data
- BNA UI + StyleSheet for styling (NOT NativeWind)
- Functional components only (no class components)

### Naming Conventions
- Files: `camelCase.ts` for utils, `PascalCase.tsx` for components
- Components: `PascalCase` (e.g., `SongCard.tsx`)
- Hooks: `use` prefix (e.g., `usePlayerStore.ts`)
- Types: `PascalCase` (e.g., `ApiSong`, `Song`)
- Constants: `UPPER_SNAKE_CASE`

### File Structure
```
mobile/
├── app/              Expo Router pages
├── components/       Reusable UI components
│   └── ui/           BNA UI components
├── hooks/            BNA UI hooks (useColor, etc.)
├── lib/              App logic
│   ├── api/          API layer (config, methods, adapter)
│   ├── store/        Zustand stores
│   ├── db/           SQLite database
│   └── player/       Player service
├── providers/        Theme providers
├── theme/            BNA UI theme (colors, globals)
├── types/            TypeScript interfaces
└── assets/           Images, fonts
```

---

## Skills

Skills live in `.agents/skills/`. **Project AGENTS.md locks always override any skill.**

### Precedence (highest first)
1. This AGENTS.md (BNA UI + StyleSheet, Expo Router, npm, no NativeWind, no offline downloads, 500-line components)
2. `bna-ui` — project-native design system, tokens, music patterns, RN a11y
3. `app-ui-design` — hard rules: contrast, touch targets, tokens, platform guidelines
4. `mobile-app-ui-design` — product/emotional patterns, thumb zone, peak-end, anti-patterns
5. `vercel-react-native-skills` — RN engineering (lists, animation, images)
6. `expo-ui` — only for native controls BNA lacks (picker, Switch, List); BNA is default
7. `frontend-design` — taste overlay (restraint, anti-slop copy/aesthetics)

### Do not load for mobile screens
- `design-taste-frontend` — web landing pages only
- `high-end-visual-design` — web/HTML/Tailwind only
- `stitch` — only when converting Stitch HTML designs

### Golden rules
- Design skills never emit Tailwind/HTML/CSS for this repo — always StyleSheet + BNA UI.
- Icons: lucide-react-native only (do not introduce Ionicons in new code).
- Prefer `components/ui/*` (BNA) over hand-rolled modals/tabs/inputs.

---

## API Integration

### Base Config
```typescript
// lib/api/apiConfig.ts
API_CONFIG.baseUrl = process.env.EXPO_PUBLIC_API_URL;
API_CONFIG.saltKey = process.env.EXPO_PUBLIC_SALT_KEY;
API_CONFIG.packageName = "com.jambhbhakti.app";
```

### Request Format
- POST with Base64-encoded JSON in `data` field
- "Signed" with MD5: `md5(saltKey + salt)`
- All responses wrapped in `ONLINE_MP3` key

### Authentication — IMPORTANT
`saltKey` is **not a secret**. `EXPO_PUBLIC_*` values are inlined into the
JS bundle at build time, so anyone who unzips the APK can read it and sign
requests. It only distinguishes "our app" from stray traffic.

Real per-user auth is the **session token** from `user_login` /
`user_register` (`tbl_user_tokens`):

- Store it via `useAuthStore.login(user, token)` — pass `result.token`,
  never `result.user_id`.
- `lib/api/api.ts` attaches it automatically to any call carrying a `user_id`.
- The backend rejects a `user_id` that has no matching token
  (`success: -3` → clear the session and show login).

Never reintroduce code that trusts `user_id` from the request body alone.

### Making API Calls
```typescript
import { api } from "@/lib/api/apiMethods";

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
1. Run typecheck: `npm run typecheck`
2. Run linter: `npm run lint`
3. Ensure no console errors

---

## Testing

### Manual Testing Checklist
- [x] App loads without crash
- [x] Home screen displays API data
- [x] Songs play from streaming URLs
- [x] Search returns results
- [x] Favorites sync with server
- [x] Push notifications received 
- [x] Ads display correctly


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

Create `.env` in `mobile/`:
```
EXPO_PUBLIC_API_URL=http://localhost:8000/api.php
EXPO_PUBLIC_ADMOB_ANDROID_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
EXPO_PUBLIC_ADMOB_IOS_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
EXPO_PUBLIC_ONESIGNAL_APP_ID=your_onesignal_app_id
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
- Store OneSignal push token on server after login
- Clear all data on logout

---

## Security Rules

1. **Never commit** `.env` files, API keys, or secrets
2. **Never commit** `google-services.json` or `GoogleService-Info.plist`
3. **Never commit** `node_modules/` or build artifacts
4. **Always use** test ad IDs in development
5. **Always use** test ad IDs in development
6. **Always use** test OneSignal credentials in development
7. **Rotate** any exposed keys immediately

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `lib/api/apiConfig.ts` | API base URL, salt key |
| `lib/api/api.ts` | Request signing, HTTP client |
| `lib/api/apiMethods.ts` | All 32 API methods |
| `lib/api/apiAdapter.ts` | Convert API songs to app Song type |
| `lib/db/database.ts` | SQLite database layer |
| `lib/store/usePlayerStore.ts` | Player state + playback |
| `lib/store/useAuthStore.ts` | Auth state (user, token) |
| `lib/store/useApiStore.ts` | API data cache |
| `types/song.ts` | Core Song, Playlist interfaces |
| `components/PlayerBar.tsx` | Mini player component |
| `components/ui/audio-player.tsx` | BNA AudioPlayer |

---

## Debugging

### Common Issues

**TypeScript errors:**
- Ensure all functions are exported
- Check Song type has all required fields

**API request fails:**
- Check backend is running: `php -S localhost:8000 -t backend`
- Check CORS headers in `api.php`
- Check network permissions in `app.json`

**Push notifications not working:**
- Ensure OneSignal App ID is configured in backend settings
- Check OneSignal REST API key in backend settings
- Test with Expo push notification tool

---

## Component Rules

### File Size Limit
- **NO component file bigger than 500 lines**
- If a component exceeds 500 lines, extract logic into separate files
- Split into: component, hooks, utils, types

### Shared Components
- All API logic shared between components
- Globally managed for reuse across the app
- Use Zustand stores for shared state
- Create reusable UI components in `components/ui/`

### Offline Handling
- **NO offline downloads** - app requires internet
- When device is offline, show `OfflineScreen` component
- Detect offline status using `useOffline` hook (NetInfo)

### Onboarding
- Onboarding shown only **ONCE** per device
- State saved to AsyncStorage via `useOnboarding` hook
- Skip onboarding if already completed

### Auth Screen
- Uses BNA `Tabs` component for Login/Register
- No guest mode - authentication mandatory
- Store user data in Zustand (persisted to AsyncStorage)

### Toast Notifications
- Use BNA `Toast` component globally
- Import from `@/components/ui/toast`
- Use `useToast()` hook for displaying toasts

---

## Build & Deployment

### GitHub Actions
- Workflow: `.github/workflows/build-apk.yml`
- Builds debug APK on push to `main` or `develop`
- Builds release APK on version tags (`v*`)
- Uses `eas build` for APK generation

### APK Build Types
- **Debug**: For testing, includes dev tools
- **Release**: For production, optimized & signed

---

## Lock Status

| Decision | Status | Date |
|----------|--------|------|
| Active project: `mobile/` | LOCKED | 2026-09-08 |
| Package manager: `npm` | LOCKED | 2026-09-08 |
| Push notifications: OneSignal | LOCKED | 2026-09-08 |
| Ads: AdMob | LOCKED | 2026-09-08 |
| State management: Zustand | LOCKED | 2026-09-08 |
| Navigation: Expo Router | LOCKED | 2026-09-08 |
| Styling: BNA UI + StyleSheet | LOCKED | 2026-09-08 |
| Database: SQLite | LOCKED | 2026-09-08 |
| Audio: expo-audio | LOCKED | 2026-09-08 |
| UI Library: BNA UI | LOCKED | 2026-09-08 |
| No component > 500 lines | LOCKED | 2026-09-08 |
| No offline downloads | LOCKED | 2026-09-08 |
| Onboarding: once only | LOCKED | 2026-09-08 |
| Auth: BNA Tabs | LOCKED | 2026-09-08 |
| Toast: BNA Toast | LOCKED | 2026-09-08 |
