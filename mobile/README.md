# Jambh Bhakti Mobile App

An [Expo](https://expo.dev) app built with [BNA UI](https://ui.ahmedbna.com) —
Expo Router, light/dark theming, and a set of components already wired up.

## Getting started

```bash
npm install
npm start
```

Then press `i` for iOS, `a` for Android, or `w` for web.

## Project Structure

```
app/                 Screens and routing (Expo Router — files become routes)
├── (tabs)/          Tab navigator: home, search, library, favorites, albums, profile, settings
│   ├── (home)/      Home screen with featured/playlist/trending sections
│   ├── search/      Search with debounce
│   ├── library/     Library with real store data
│   ├── favorites/   Favorites list
│   ├── albums/      Albums list
│   ├── profile/     User profile
│   └── settings/    App settings
├── auth/            Login, register, forgot-password
├── player/          Full player screen
├── album/           Album detail
├── artist/          Artist detail
├── onboarding.tsx   Onboarding (once per device)
└── _layout.tsx      Root layout with providers
components/
├── ui/              BNA UI components (toast, option-sheet, sortable-list/, …)
├── player/          WaveformSeekBar, SeekBar, LyricsPreview
├── MusicList.tsx     Song list with cover art
├── PlayerBar.tsx    Global mini player (root layout)
├── QueueSheet.tsx   Queue management (drag-to-sort + header dismiss)
└── LyricsDisplay.tsx Full-screen lyrics
hooks/               useColor, useColorScheme, useKeyboardHeight, useModeToggle
theme/               colors.ts, globals.ts, theme-provider.tsx
providers/
├── admob-provider.tsx    AdMob integration (interstitial ads)
├── push-provider.tsx     FCM/APNs notification registration
└── theme-provider.tsx    Theme provider
lib/
├── api/             API layer (config, signing, methods, adapter)
├── store/           Zustand stores (auth, player, api)
├── db/              SQLite database layer
├── player/          Audio service + sleep timer
└── widgetBridge.ts  iOS widgets data bridge
types/               Song, Playlist, ApiSong interfaces
widgets/             iOS widgets (NowPlaying, QuickPlay)
```

## Key Features

- **Audio Streaming:** expo-audio with background playback
- **API Integration:** 32 methods with MD5 signing
- **State Management:** Zustand 5 with persistence
- **Database:** SQLite for offline caching
- **Ads:** AdMob interstitial ads with consent flow
- **Push Notifications:** FCM HTTP v1 (Android) + APNs (iOS) via `expo-notifications`
- **iOS Widgets:** NowPlaying and QuickPlay widgets
- **Theme System:** BNA UI light/dark theming via `useColor()` hook
- **Search:** 400ms debounce, min 2 characters
- **Authentication:** Mandatory login/register with bcrypt
- **Drag-to-Sort Queue:** long-press 500ms lifts a row, drag to reorder with edge auto-scroll (`components/ui/sortable-list/`); same track keeps playing after a drop
- **Toast System:** BNA `Toast` with `top` **and** `bottom` positions (bottom pins at 80% screen height and slides up), swipe-dismiss, max 2
- **Haptics:** `triggerHaptic` in nearly all press handlers (selection, tick, toggle-on/off, impact-light/medium, success, warning, error)
- **Lyrics:** inline preview on the player plus full-screen `LyricsDisplay`
- **Sleep Timer:** 5/15/30/60 min with live countdown
- **Playback Speed:** 0.5×–2× via `OptionSheet`
- **Animated Waveform Seek Bar:** travelling pulse while playing, settles on pause, reduced-motion aware
- **Shuffle / Repeat:** mutually exclusive modes (store-enforced) with bottom toasts stating the resulting mode
- **Global Mini-Player:** `PlayerBar` rendered from the root layout on every screen

## Theming

Components read colours through `useColor`, so light and dark work everywhere:

```tsx
import { useColor } from '@/hooks/useColor';

const background = useColor('background');
const primary = useColor('primary');
```

Change the palette in `theme/colors.ts` and every component follows.

## Environment Variables

Create `.env` in `mobile/`:
```
EXPO_PUBLIC_API_URL=http://localhost:8000/api.php
EXPO_PUBLIC_ADMOB_ANDROID_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
EXPO_PUBLIC_ADMOB_IOS_APP_ID=ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy
```

## Commands

```bash
npm install          # Install dependencies
npm start            # Start Expo dev server
npm run typecheck    # Run TypeScript checks
npm run lint         # Run linter
npm run android      # Build Android
```

## Adding Components

```bash
npx bna-ui add avatar
npx bna-ui add badge card input
npx bna-ui add            # browse everything interactively
```

Browse the full catalogue at **[ui.ahmedbna.com](https://ui.ahmedbna.com/docs/components)**.

## Learn More

- [BNA UI documentation](https://ui.ahmedbna.com)
- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Expo](https://docs.expo.dev)
