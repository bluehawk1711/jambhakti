# Database Seed Script

Seeds the local MySQL database with test data for development.

## Usage

```bash
cd backend
php seed.php
```

## What it seeds

| Table | Count | Description |
|-------|-------|-------------|
| `tbl_category` | 10 | Devotional genres (Jambheshwar, Aarti, Guru Mahima, Hanuman, Krishna, Ram, Chetawani, Katha, Mayra, Nonstop) |
| `tbl_artist` | 10 | Bhajan singers (must match song `mp3_artist` values) |
| `tbl_album` | 10 | One collection per genre |
| `tbl_mp3` | 148 | Every unique audio file in `uploads/`, with real durations |
| `tbl_banner` | 6 | Home rails built from real song ids |
| `tbl_playlist` | 10 | One curated playlist per genre |
| `tbl_users` | 5 | Test accounts |
| `tbl_favourite` | 10 | User 1 favourites |
| `tbl_mp3_views` | 50 | View counts |
| `tbl_rating` | 20 | Song ratings |
| `tbl_song_suggest` | 3 | Song suggestions |
| `tbl_push_tokens` | 2 | Push notification tokens |

## Test Accounts

| Email | Password | Type |
|-------|----------|------|
| test@example.com | password | Normal |
| john@example.com | password | Normal |
| jane@example.com | password | Normal |
| google@example.com | password | Google |
| fb@example.com | password | Facebook |

## Admin Account

The seed creates one admin-panel administrator (bcrypt hash). It is inserted by
username, so re-running the seed never duplicates it or overwrites a password
you changed later.

| Username | Password | Notes |
|----------|----------|-------|
| `admin` | `Jambh Bhakti@2026` | Change it after the first sign-in |

Reset paths:

1. **Settings → Security** in the panel — change it while signed in; every other
   admin session is signed out.
2. **Forgot password?** on `/login` — emails a temporary password and signs out
   all sessions. Requires SMTP to be configured (Settings → SMTP).
3. **Server CLI**, when email is unavailable:

   ```bash
   cd backend
   php reset_admin_password.php admin 'a-new-strong-password'
   ```

   CLI-only; writes a bcrypt hash and revokes every existing admin session.

## Local File URLs

Songs use local file URLs pattern:
```
http://localhost:8000/uploads/{filename}
```

The catalogue is curated in `install/seed_catalogue.php` and shared by
`seed.php` and `install/seed.sql`, so both produce the same library. Titles
come from the uploaded file names (e.g. `10429_dhaam-laalasar-chala.mp3` →
"Dhaam Lalasar Chala") and fall back to a devotional name when a file name has
no usable hint. Duplicate audio files are detected by content hash, so each
song appears once.

Example songs:
- `http://localhost:8000/uploads/10429_dhaam-laalasar-chala.mp3` — Dhaam Lalasar Chala
- `http://localhost:8000/uploads/43777_Aarti_Jai_Jambheshwar_Ki(256k).mp3` — Aarti Jai Jambheshwar Ki

`seed.php` also applies `install/database.sql` and the SQL files in
`migrations/`, so a fresh database gets the push/admin token tables too.

## Starting the Server

```bash
cd D:\side-projects\Apps\jambhakti
php -S localhost:8000 -t backend
```

## Requirements

- MySQL/MariaDB running on localhost
- PHP 7.4+ with mysqli extension
- Database `online_mp3_app_buyer` (created automatically if not exists)
