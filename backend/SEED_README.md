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
| `tbl_category` | 10 | Music categories |
| `tbl_artist` | 10 | Artists (must match song `mp3_artist` values) |
| `tbl_album` | 15 | Albums |
| `tbl_mp3` | 50 | Songs with local file URLs |
| `tbl_banner` | 8 | Home banners |
| `tbl_playlist` | 10 | Playlists |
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

## Local File URLs

Songs use local file URLs pattern:
```
http://localhost:8000/uploads/{filename}
```

Example songs:
- `http://localhost:8000/uploads/tum_hi_ho.mp3`
- `http://localhost:8000/uploads/channa_mereya.mp3`

## Starting the Server

```bash
cd D:\side-projects\Apps\jambhakti
php -S localhost:8000 -t backend
```

## Requirements

- MySQL/MariaDB running on localhost
- PHP 7.4+ with mysqli extension
- Database `online_mp3_app_buyer` (created automatically if not exists)
