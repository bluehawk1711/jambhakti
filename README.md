# Jambh Bhakti - Bhakti Music App

Full-stack music streaming app for devotional content (bhajans, aartis, mantras, kathas).

> **Setting everything up?** See **[SETUP.md](SETUP.md)** — the complete guide:
> Google OAuth clients, Firebase + service account → OneSignal push, AdMob &
> ads.txt, database migration for an existing DB, and every GitHub Actions
> secret / environment variable.

---

## Quick Start

### Backend Server

**Prerequisites:** XAMPP (for MySQL only)

```bash
# 1. Start MySQL from XAMPP Control Panel (don't need Apache)

# 2. Configure database — copy backend/.env.example to backend/.env and edit:
#    DB_HOST=localhost
#    DB_USER=root
#    DB_PASSWORD=
#    DB_NAME=online_mp3_app_buyer

# 3. Create database
# Open phpMyAdmin: http://localhost/phpmyadmin
# Create database: online_mp3_app_buyer
# Import: backend/install/database.sql

# 4. MANDATORY: apply migrations
#    install/database.sql ships PRIMARY KEYs only — every WHERE/ORDER BY was a
#    full table scan until these indexes exist. add_indexes.sql also creates
#    tbl_push_tokens, which the save_push_token API needs.
mysql -u root --default-character-set=utf8mb4 online_mp3_app_buyer < backend/migrations/add_indexes.sql
mysql -u root online_mp3_app_buyer < backend/migrations/001_create_tbl_push_tokens.sql

# 5. Start PHP + ngrok tunnel from project root (double-click or run):
start-backend.bat
# Equivalent long form (if .ps1 opens in Notepad, use the .bat instead):
# powershell -NoProfile -ExecutionPolicy Bypass -File .\start-backend.ps1

# 6. Verify the API (expect "ALL GREEN", exit code 0)
php backend/tests/api_smoke.php

# 7. Access
# API:       http://localhost:8000/api.php
# Public:    https://countdown-rocket-hatred.ngrok-free.dev/api.php
# Health:    http://localhost:8000/api.php?health=1
# Admin:     http://localhost:8000/
# Login:     admin / admin (will be changed in the production)
```

### Mobile App (ACTIVE PROJECT)

```bash
cd mobile

# Install dependencies
npm install

# Start development
npm start

# Android
npm run android
```

---

## Project Structure

```
jambhakti/
├── backend/              PHP backend + admin panel
│   ├── api.php           Main API endpoint (32 methods)
│   ├── install/          database.sql schema
│   ├── includes/         connection, env, functions, helpers
│   └── ...               Admin CRUD pages (Admin Panel is kept and not deleted for now )
│
├── mobile/               React Native app (ACTIVE PROJECT)
│   ├── app/              Expo Router screens
│   ├── components/       UI components + components/ui (BNA UI)
│   ├── lib/api/          API layer (config, signing, methods, adapter)
│   ├── lib/store/        Zustand stores (auth, player, api)
│   ├── lib/db/           SQLite database layer
│   ├── hooks/            BNA UI hooks (useColor, useOffline)
│   ├── theme/            BNA UI theme (colors, globals)
│   └── types/            TypeScript definitions
│
├── web/                  Next.js web ( admin + web)
├── api.md                API documentation
├── plan.md               Implementation plan

```

---

## API Endpoints

| Category | Methods |
|----------|---------|
| **Home** | `home`, `home_new`, `app_details` |
| **Songs** | `all_songs`, `latest`, `single_song`, `song_download`, `get_recent_songs` |
| **Categories** | `cat_list`, `cat_songs` |
| **Artists** | `recent_artist_list`, `artist_list`, `artist_album_list`, `artist_name_songs` |
| **Albums** | `album_list`, `album_songs`, `banner_songs` |
| **Playlists** | `playlist`, `playlist_songs` |
| **User** | `user_register`, `user_login`, `user_profile`, `user_profile_update`, `forgot_pass`, `reset_password` |
| **Search** | `song_search` |
| **Favorites** | `favourite_post`, `get_favourite_post` |
| **Rating** | `song_rating`, `song_report`, `song_suggest` |

Full documentation: `api.md`

---

## Tech Stack

### Backend
- PHP 7.4
- MySQL/MariaDB
- PHPMailer 6.0.7

### Mobile App (Active)
- Expo SDK 57
- React Native 0.86
- React 19.2.3
- TypeScript (strict)
- Expo Router 57 (Native Tabs)
- Zustand 5 (state)
- expo-sqlite (database)
- expo-audio (playback)
- BNA UI + StyleSheet (styling — no NativeWind)
- lucide-react-native icons
- npm (locked package manager)

---

## Security Notes

See `security.md` for full audit. Critical issues:

1. SQL injection in 50+ locations
2. Hardcoded API token in source
3. Plaintext/MD5 password storage
4. Exposed file manager with weak key
5. No CSRF protection

**Action required before production deployment.**

---

## Implementation Status

| Phase | Status | Duration |
|-------|--------|----------|
| Phase 1: Mobile App Foundation | **Done** | — |
| Phase 2: API Integration | **In Progress** | Week 1-2 |
| Phase 3: User Features | Pending | Week 3-4 |
| Phase 4: AdMob | Pending | Week 5 |
| Phase 5: Polish & Launch | Pending | Week 6 |

Active project: `mobile/` (locked — see `AGENTS.md` and `PROJECT_LOCK.md`)

---

## Backend Configuration

### Database Connection
Loaded from `backend/.env` (via `includes/env.php`):

```
DB_USER=root
DB_PASSWORD=
DB_HOST=localhost
DB_NAME=music_db
```

### API Configuration
File: `mobile/lib/api/apiConfig.ts` (reads from `mobile/app.json` `extra`)

```typescript
export const API_CONFIG = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL,   // mobile/.env
  saltKey: process.env.EXPO_PUBLIC_SALT_KEY,  // NOT a secret — see below
  packageName: 'com.jambhbhakti.app',
};
```

> **`saltKey` is not a secret.** `EXPO_PUBLIC_*` values are inlined into the
> JS bundle at build time, so it ships inside the APK. It is an app marker,
> not authentication. Per-user auth is the session token returned by
> `user_login`/`user_register` and validated against `tbl_user_tokens`.

---

## License

Private project. All rights reserved. 

Developed BY Gaurav Dadhich (https://gaurav-dadhich-portfolio.vercel.app)
