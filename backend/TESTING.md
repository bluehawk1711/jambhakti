# Backend API Testing Documentation

**Date:** 2026-09-12 (updated: migration + smoke-test steps)
**Base URL:** `http://localhost:8000`
**PHP Version:** 7.4.33 (XAMPP)
**Database:** online_mp3_app_buyer (MySQL/MariaDB)

---

## Local Setup

```bash
# 1. Start XAMPP (MySQL + Apache)

# 2. Create database & seed
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS online_mp3_app_buyer;"
C:\xampp\mysql\bin\mysql.exe -u root online_mp3_app_buyer < backend\install\database.sql
C:\xampp\mysql\bin\mysql.exe -u root online_mp3_app_buyer -e "UPDATE tbl_settings SET package_name='com.jambhbhakti.app' WHERE id=1;"

# 3. MANDATORY: apply migrations
#    install/database.sql ships PRIMARY KEYs only, so every WHERE/ORDER BY
#    was a full table scan. add_indexes.sql adds the missing secondary indexes
#    and also creates tbl_push_tokens (required by the save_push_token API).
C:\xampp\mysql\bin\mysql.exe -u root --default-character-set=utf8mb4 online_mp3_app_buyer < backend\migrations\add_indexes.sql
C:\xampp\mysql\bin\mysql.exe -u root online_mp3_app_buyer < backend\migrations\001_create_tbl_push_tokens.sql

# Verify (expect 28 secondary index names):
C:\xampp\mysql\bin\mysql.exe -u root online_mp3_app_buyer -e "SELECT COUNT(DISTINCT INDEX_NAME) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA='online_mp3_app_buyer' AND INDEX_NAME<>'PRIMARY';"

# 4. Seed test data (run from backend dir)
C:\xampp\php\php.exe backend\seed.php

# 5. Start dev server
C:\xampp\php\php.exe -S localhost:8000 -t backend
```

---

## Automated smoke test

`backend/tests/api_smoke.php` exercises every endpoint over real HTTP with
correctly signed payloads and asserts the `ONLINE_MP3` envelope. It is the
regression gate for all backend work.

```bash
# With the dev server running on :8000
C:\xampp\php\php.exe backend\tests\api_smoke.php
C:\xampp\php\php.exe backend\tests\api_smoke.php http://localhost:8000/api.php --verbose
```

It exits `0` only when every check passes. It also covers three negative
cases (bad `package_name`, bad `sign`, unknown `method_name`).

**Note:** `api.php` rate-limits to 60 requests/minute/IP. Repeated runs inside
one minute will report `Rate limit exceeded`. Clear the counters with:

```powershell
Remove-Item "$env:TEMP\api_rate_*" -Force -ErrorAction SilentlyContinue
```

**Known issues tracked by the harness:** the `unknown method` check is currently
reported as `KNOWN-FAIL` (bug A18 in `plan.md`). Flip `$A18_KNOWN_ISSUE` to
`false` in the script once Phase 1 lands.

---

## Admin REST API (Phase A — see `admin-plan.md`)

New JSON surface for the Next.js + shadcn admin panel (`web/`). Separate
from the mobile API: different envelope, bearer-token auth, no PHP sessions.

### Setup

```bash
# One-time migration (idempotent) — creates tbl_admin_tokens
C:\xampp\mysql\bin\mysql.exe -u root online_mp3_app_buyer < backend\migrations\002_create_tbl_admin_tokens.sql
```

`admin_api.php` also auto-creates the table on first use, so the migration is
belt-and-braces.

### Endpoints

| Method | URL | Auth | Body / Returns |
|---|---|---|---|
| POST | `admin_api.php?action=login` | No | `{username, password}` → `{token, expires_at, admin}` |
| POST | `admin_api.php?action=logout` | Bearer | `{revoked: true}` |
| GET | `admin_api.php?action=me` | Bearer | `{admin}` |
| GET | `admin_api.php?action=dashboard` | Bearer | counts, 12-month registration series, top songs, recent users, active users, SMTP + system health |
| GET | `admin_api.php?action=health` | No | `{status, database, php_version}` |

Envelope: `{"success": 1, "data": {...}}` / `{"success": 0, "msg": "..."}`.
Auth: `Authorization: Bearer <token>` (tokens are sha256-hashed at rest,
7-day expiry, revocable).

### Automated smoke test

```bash
# With the dev server running on :8000
C:\xampp\php\php.exe backend\tests\admin_api_smoke.php --verbose
# Non-default credentials:
C:\xampp\php\php.exe backend\tests\admin_api_smoke.php --user=admin --pass=secret
```

13 checks: health, auth negatives (401/422), login, me, dashboard shape,
unknown action (404), logout revocation. Exits `0` only when all pass.

**Rate limits:** failed logins are throttled 5 / 15 min per username+IP;
every login attempt counts 20 / 15 min per IP. Repeated failing runs can 429 —
clear the counters with:

```powershell
Remove-Item "$env:TEMP\admin_login_*" -Force -ErrorAction SilentlyContinue
```

**Admin credentials:** `tbl_admin` must hold a bcrypt or legacy-MD5 hash —
`verify_password()` rejects the vendor's plaintext default (which also breaks
the legacy `login_db.php`). The local dev DB was normalized to bcrypt
(`admin` / `admin`). Change it via the panel's Profile page.

---

## Request Format

All API calls use POST with Base64-encoded JSON in the `data` field:

```json
{
  "method_name": "home",
  "user_id": "1",
  "package_name": "com.jambhbhakti.app",
  "salt": "<random_string>",
  "sign": "<md5('jambhakti' + salt)>"
}
```

---

## Tested Endpoints

### Health Check

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 1 | GET | `/api.php?health=1` | No | PASS | Returns `{"status":"ok","timestamp":...,"php_version":"7.4.33","database":"connected"}` |

### CORS

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 2 | OPTIONS | `/stream.php` | No | PASS | Returns 204 with `Access-Control-Allow-Origin: *` |
| 3 | OPTIONS | `/api.php` | No | PASS | Returns 204 with `Access-Control-Allow-Origin` (whitelisted) |

### Authentication

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 4 | POST | `method_name=home` | Wrong pkg | PASS | Returns `{"success":-1,"msg":"Invalid package name"}` |
| 5 | POST | `method_name=home` | Wrong sign | PASS | Returns `{"success":-1,"msg":"Invalid sign salt"}` |
| 6 | POST | `method_name=user_login` | No | PASS | Login with `email` + `password` params |

### Core Content

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 7 | POST | `method_name=home` | Yes | PASS | Returns banners, trending, latest, new songs (object) |
| 8 | POST | `method_name=home_new` | Yes | PASS | New songs (array) |
| 9 | POST | `method_name=latest` | Yes | PASS | Latest songs (array) |
| 10 | POST | `method_name=get_recent_songs` | Yes | PASS | Trending songs |
| 11 | POST | `method_name=cat_list` | Yes | PASS | All categories |
| 12 | POST | `method_name=cat_songs` | Yes | PASS | Songs by category (param: `cat_id`) |
| 13 | POST | `method_name=song_search` | Yes | PASS | Search songs (param: `search_text`) |
| 14 | POST | `method_name=single_song` | Yes | PASS | Single song details (param: `song_id`) |
| 15 | POST | `method_name=all_songs` | Yes | PASS | All songs |

### Playlists & Artists

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 16 | POST | `method_name=playlist` | Yes | PASS | All playlists |
| 17 | POST | `method_name=playlist_songs` | Yes | PASS | Playlist songs (param: `playlist_id`) |
| 18 | POST | `method_name=artist_list` | Yes | PASS | All artists |
| 19 | POST | `method_name=album_list` | Yes | PASS | All albums |
| 20 | POST | `method_name=banner_songs` | Yes | PASS | Banner songs |

### User Features

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 21 | POST | `method_name=favourite_post` | Yes | PASS | Add/remove favourite (params: `song_id`, `type`) |
| 22 | POST | `method_name=get_favourite_post` | Yes | PASS | Get user favourites |
| 23 | POST | `method_name=song_rating` | Yes | PASS | Rate a song (params: `song_id`, `rate`) |
| 24 | POST | `method_name=song_suggest` | Yes | PASS | Suggest a song |
| 25 | POST | `method_name=song_report` | Yes | PASS | Report a song (params: `song_id`, `msg`) |
| 26 | POST | `method_name=song_download` | Yes | PASS | Download song (increments count) |
| 27 | POST | `method_name=user_register` | Yes | PASS | Register new user (params: `name`, `email`, `password`, `phone`) |
| 28 | POST | `method_name=user_profile` | Yes | PASS | Get user profile |
| 29 | POST | `method_name=user_profile_update` | Yes | PASS | Update user profile (params: `name`, `phone`) |
| 30 | POST | `method_name=forgot_pass` | Yes | PASS | Forgot password (param: `email`) |
| 31 | POST | `method_name=save_push_token` | Yes | PASS | Save native push token (params: `push_token`, `platform`; `token` authenticates the user) |
| 32 | POST | `method_name=app_details` | Yes | PASS | App settings/details |

### Artists & Albums

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 33 | POST | `method_name=recent_artist_list` | Yes | PASS | Recent artists |
| 34 | POST | `method_name=artist_album_list` | Yes | PASS | Albums by artist (param: `artist_id`) |
| 35 | POST | `method_name=artist_name_songs` | Yes | PASS | Songs by artist name (param: `artist_name`) |
| 36 | POST | `method_name=album_songs` | Yes | PASS | Songs in album (param: `album_id`) |

### Streaming

| # | Method | URL | Auth | Status | Notes |
|---|--------|-----|------|--------|-------|
| 37 | GET | `/stream.php?token=...` | HMAC | PASS | Signed URL streaming with Range support |
| 38 | GET | `/stream.php` (no token) | HMAC | PASS | Returns error for missing/invalid token |

---

## Test Accounts

| Email | Password | Role |
|-------|----------|------|
| test@example.com | password | Normal |
| john@example.com | password | Normal |
| jane@example.com | password | Normal |
| google@example.com | password | Google |
| fb@example.com | password | Facebook |

---

## Seed Data Summary

- 10 categories
- 10 artists (same names as song `mp3_artist` so artist pages return songs)
- 26 songs (50 from seed + 16 from schema)
- 3 banners
- 4 playlists
- 5 users
- 10 favourites (user 1)

---

## File Structure

```
backend/
├── api.php              Main API endpoint
├── stream.php           Signed URL streaming
├── seed.php             CLI seed script (run once)
├── install/
│   └── database.sql     Full schema
├── migrations/
│   ├── add_indexes.sql              Secondary indexes for hot paths (MANDATORY)
│   └── 001_create_tbl_push_tokens.sql  Push-token storage (MANDATORY)
├── tests/
│   └── api_smoke.php    Signed end-to-end API smoke test (regression gate)
├── includes/
│   ├── cors.php         CORS handler
│   ├── connection.php   DB connection
│   ├── function.php     Helper functions
│   └── bcrypt.php       Password hashing
└── .env                 Environment config
```

---

## Known open issues (tracked in `plan.md`)

| ID | Issue | Status |
|----|-------|--------|
| A18 | Unknown `method_name` returns an empty body instead of a JSON error | Open — harness reports `KNOWN-FAIL` |
| F1 | `build_song_row()` runs one `SELECT` per song for `is_favourite` (N+1) | Open |
| F2 | Album search COUNT uses an invalid `WHERE` clause (`api.php:1214`) | Open |
| F3 | `single_song` increments `total_views` on read, so URL refreshes inflate counts | Open |
