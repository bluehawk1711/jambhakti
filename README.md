# Jambhakti - Jain Bhakti Music App

Full-stack music streaming app for Jain devotional content (bhajans, aartis, mantras, kathas).

---

## Quick Start

### Backend Server

**Prerequisites:** XAMPP (for MySQL only)

```bash
# 1. Start MySQL from XAMPP Control Panel (don't need Apache)

# 2. Create database
# Open phpMyAdmin: http://localhost/phpmyadmin
# Create database: music_db
# Import: D:\side-projects\Apps\jambhakti\backend\install\database.sql

# 3. Start PHP built-in server from project root
cd D:\side-projects\Apps\jambhakti
php -S localhost:8000 -t backend

# 4. Access
# API:       http://localhost:8000/api.php
# Admin:     http://localhost:8000/
# Login:     admin / admin
```

### Mobile App

```bash
cd D:\side-projects\Apps\jambhakti\rn-music-player

# Install dependencies
npm install

# Start development
npx expo start

# Android
npx expo run:android
```

---

## Project Structure

```
jambhakti/
├── backend/              PHP backend + admin panel
│   ├── api.php           Main API endpoint (32 methods)
│   ├── install/          database.sql schema
│   ├── includes/         connection, functions, helpers
│   └── ...               Admin CRUD pages
│
├── rn-music-player/      React Native app (BASE PROJECT)
│   ├── app/              Expo Router screens (27 screens)
│   ├── components/       UI components (23+)
│   ├── tools/            Zustand stores, utils, DB
│   └── types/            TypeScript definitions
│
├── mobile/               (Reference project - not used)
├── api.md                API documentation
├── security.md           Security audit
├── comparison.md         Project comparison
├── plan.md               Implementation plan
└── PROJECT_LOCK.md       Decision lock file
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
| **User** | `user_register`, `user_login`, `user_profile`, `user_profile_update`, `forgot_pass` |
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

### Mobile App
- React Native 0.79.6
- Expo SDK 53
- TypeScript
- Expo Router 5
- Zustand 5 (state)
- SQLite (database)
- react-native-track-player (audio)
- NativeWind (styling)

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
| Phase 1: Core Integration | Pending | Week 1-2 |
| Phase 2: User Features | Pending | Week 3-4 |
| Phase 3: AdMob | Pending | Week 5 |
| Phase 4: Polish & Launch | Pending | Week 6 |

Base project: `rn-music-player` (locked - see `PROJECT_LOCK.md`)

---

## Backend Configuration

### Database Connection

File: `backend/includes/connection.php`

```php
DEFINE ('DB_USER', 'root');
DEFINE ('DB_PASSWORD', '');
DEFINE ('DB_HOST', 'localhost');
DEFINE ('DB_NAME', 'music_db');
```

### API Configuration

File: `rn-music-player/src/config/api.ts` (to be created)

```typescript
export const API_CONFIG = {
  baseUrl: 'http://localhost:8000/api.php',  // Local dev
  saltKey: 'viaviweb',
  packageName: 'com.Jambh.bhakti',
};
```

---

## License

Private project. All rights reserved.
