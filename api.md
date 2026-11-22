# Jambh Bhakti Backend API Documentation

**Base URL:** `http(s)://your-domain/backend/api.php`  
**Method:** POST  
**Content-Type:** `application/x-www-form-urlencoded` or `multipart/form-data`  
**Response Format:** JSON

---

## Table of Contents

1. [Authentication & Request Format](#authentication--request-format)
2. [Home & Content Endpoints](#home--content-endpoints)
3. [Song Endpoints](#song-endpoints)
4. [Category Endpoints](#category-endpoints)
5. [Artist Endpoints](#artist-endpoints)
6. [Album Endpoints](#album-endpoints)
7. [Playlist Endpoints](#playlist-endpoints)
8. [User Endpoints](#user-endpoints)
9. [Search Endpoints](#search-endpoints)
10. [Favourite Endpoints](#favourite-endpoints)
11. [Rating & Reports Endpoints](#rating--reports-endpoints)
12. [Admin Panel Routes (Non-API)](#admin-panel-routes-non-api)
13. [Utility Endpoints](#utility-endpoints)
14. [Database Schema](#database-schema)

---

## Authentication & Request Format

### Mandatory Authentication

**All users MUST be authenticated to use the app.** There is no guest mode or anonymous access.

- Login/Register screen is the first screen shown
- `user_id` parameter is required on ALL API calls (except `user_register`, `user_login`, `forgot_pass`, `reset_password`, `app_details`)
- Favorites, playlists, downloads, and all personal features require auth
- Unauthenticated requests return error: `success: -1, msg: "Authentication required"`

### Request Format

All API requests use POST method with a `data` parameter containing Base64-encoded JSON:

```
POST /backend/api.php
Content-Type: application/x-www-form-urlencoded

data=BASE64_ENCODED_JSON
```

### Decoded JSON Structure

```json
{
  "method_name": "home",
  "sign": "MD5_HASH",
  "salt": "RANDOM_SALT",
  "package_name": "com.example.app",
  "user_id": 1,
  "page": 1,
  ...additional_params
}
```

### Authentication Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `method_name` | string | Yes | API method to call |
| `sign` | string | Yes | MD5 signature: `md5("jambhakti1212" + salt)` |
| `salt` | string | Yes | Random salt string |
| `package_name` | string | Yes | App package name (must match server config) |

### Signing Algorithm

```php
$key = "jambhakti1212";
$sign = md5($key . $salt);
```

### Error Responses

**Invalid Signature:**
```json
{
  "ONLINE_MP3": [
    {
      "success": -1,
      "msg": "Invalid sign salt."
    }
  ]
}
```

**Invalid Package:**
```json
{
  "ONLINE_MP3": [
    {
      "success": -1,
      "msg": "Invalid package name"
    }
  ]
}
```

**Account Deactivated:**
```json
{
  "ONLINE_MP3": [
    {
      "success": -2,
      "msg": "Your account is deactived or deleted by admin !"
    }
  ]
}
```

---

## Home & Content Endpoints

### 1. Home
**Method:** `home`

Returns banners with songs, latest albums, latest artists, and trending songs.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |

**Response:**
```json
{
  "ONLINE_MP3": {
    "home_banner": [
      {
        "bid": 1,
        "banner_title": "Banner Title",
        "banner_sort_info": "Description",
        "banner_image": "http://domain/backend/images/image.jpg",
        "banner_image_thumb": "http://domain/backend/images/thumbs/image.jpg",
        "total_songs": 5,
        "songs_list": [
          {
            "id": 1,
            "cat_id": 1,
            "mp3_type": "local",
            "mp3_title": "Song Title",
            "mp3_url": "http://domain/backend/uploads/song.mp3",
            "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
            "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
            "mp3_artist": "Artist Name",
            "mp3_description": "Description",
            "total_rate": 10,
            "rate_avg": 4,
            "total_views": 100,
            "total_download": 5,
            "is_favourite": false,
            "cid": 1,
            "category_name": "Category",
            "category_image": "http://domain/backend/images/cat.jpg",
            "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
          }
        ]
      }
    ],
    "latest_album": [
      {
        "aid": 1,
        "album_name": "Album Name",
        "album_image": "http://domain/backend/images/album.jpg",
        "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
      }
    ],
    "latest_artist": [
      {
        "id": 1,
        "artist_name": "Artist Name",
        "artist_image": "http://domain/backend/images/artist.jpg",
        "artist_image_thumb": "http://domain/backend/images/thumbs/artist.jpg"
      }
    ],
    "trending_songs": [
      {
        "id": 1,
        "cat_id": 1,
        "mp3_type": "local",
        "mp3_title": "Trending Song",
        "mp3_url": "http://domain/backend/uploads/song.mp3",
        "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
        "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
        "mp3_artist": "Artist",
        "mp3_description": "Description",
        "total_rate": 10,
        "rate_avg": 4,
        "total_views": 100,
        "total_download": 5,
        "is_favourite": false,
        "cid": 1,
        "category_name": "Category",
        "category_image": "http://domain/backend/images/cat.jpg",
        "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
      }
    ]
  }
}
```

**Notes:**
- `trending_songs` limited to top 50 from last 30 days
- `latest_album` and `latest_artist` limited to `API_LATEST_LIMIT` from settings
- `mp3_type` can be `local` (server file) or URL (external)

---

### 2. Home (New/Lightweight)
**Method:** `home_new`

Returns banners (without songs list), latest albums, latest artists, and trending songs.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |

**Response:** Same as `home` but `songs_list` is always empty array `[]`.

---

### 3. App Details
**Method:** `app_details`

Returns app settings including ads configuration, version info, and privacy policy.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| None | - | - | No parameters required |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "app_name": "App Name",
      "app_logo": "logo.png",
      "app_version": "1.0",
      "app_author": "Author",
      "app_contact": "1234567890",
      "app_email": "email@example.com",
      "app_website": "http://example.com",
      "app_description": "Description HTML",
      "app_developed_by": "Developer",
      "app_privacy_policy": "Privacy Policy HTML",
      "package_name": "com.example.app",
      "publisher_id": "pub123",
      "interstital_ad": 1,
      "interstital_ad_type": "admob",
      "interstital_ad_id": "ca-app-pub-xxx",
      "interstital_ad_click": 3,
      "banner_ad": 1,
      "banner_ad_type": "admob",
      "banner_ad_id": "ca-app-pub-xxx",
      "native_ad": 1,
      "native_ad_type": "facebook",
      "native_ad_id": "xxx",
      "native_position": 5,
      "song_download": 1,
      "app_update_status": 0,
      "app_new_version": "",
      "app_update_desc": "",
      "app_redirect_url": "",
      "cancel_update_status": 0
    }
  ]
}
```

**Field Descriptions:**
- `interstital_ad`: 1=enabled, 0=disabled
- `interstital_ad_type`: `admob` or `facebook`
- `interstital_ad_click`: Show ad after N song plays
- `banner_ad`: 1=enabled, 0=disabled
- `banner_ad_type`: `admob` or `facebook`
- `native_ad`: 1=enabled, 0=disabled
- `native_ad_type`: `admob` or `facebook`
- `native_position`: Position in list (odd number)
- `song_download`: 1=enabled, 0=disabled
- `app_update_status`: 1=show update popup, 0=hide
- `cancel_update_status`: 1=allow cancel, 0=force update

---

## Song Endpoints

### 4. All Songs
**Method:** `all_songs`

Returns paginated list of all songs.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_songs": 50,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

**Note:** `total_songs` is total count across all pages, repeated in each record.

---

### 5. Latest Songs
**Method:** `latest`

Returns paginated list of latest songs.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** Uses `API_LATEST_LIMIT` from settings (default 10)

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 50,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

### 6. Single Song
**Method:** `single_song`

Returns detailed information about a single song and increments view count.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `song_id` | int | Yes | Song ID |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 101,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg",
      "user_rate": 4
    }
  ]
}
```

**Side Effects:**
- Increments `total_views` in `tbl_mp3`
- Updates/creates weekly view record in `tbl_mp3_views`

**Note:** `user_rate` is only present if `user_id` is provided and user has rated.

---

### 7. Song Download
**Method:** `song_download`

Increments download counter for a song.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `song_id` | int | Yes | Song ID |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_download": 42
    }
  ]
}
```

---

### 8. Get Recent Songs
**Method:** `get_recent_songs`

Returns songs by IDs (comma-separated list).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `songs_ids` | string | Yes | Comma-separated song IDs (e.g., "1,2,3") |
| `user_id` | int | Yes | User ID for favourite status |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_songs": 3,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

## Category Endpoints

### 9. Category List
**Method:** `cat_list`

Returns paginated list of categories.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 20,
      "cid": 1,
      "category_name": "Category Name",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

**Note:** Order by controlled by `api_cat_order_by` setting (`cid` or `category_name`).

---

### 10. Category Songs
**Method:** `cat_songs`

Returns paginated songs filtered by category.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `cat_id` | int | Yes | Category ID |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 15,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

## Artist Endpoints

### 11. Recent Artist List
**Method:** `recent_artist_list`

Returns latest 10 artists.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| None | - | - | No parameters required |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "id": 1,
      "artist_name": "Artist Name",
      "artist_image": "http://domain/backend/images/artist.jpg",
      "artist_image_thumb": "http://domain/backend/images/thumbs/artist.jpg"
    }
  ]
}
```

---

### 12. Artist List
**Method:** `artist_list`

Returns paginated list of all artists.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 25,
      "id": 1,
      "artist_name": "Artist Name",
      "artist_image": "http://domain/backend/images/artist.jpg",
      "artist_image_thumb": "http://domain/backend/images/thumbs/artist.jpg"
    }
  ]
}
```

---

### 13. Artist Album List
**Method:** `artist_album_list`

Returns paginated albums by artist.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `artist_id` | int | Yes | Artist ID |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 5,
      "aid": 1,
      "artist_ids": "1,2,3",
      "album_name": "Album Name",
      "album_image": "http://domain/backend/images/album.jpg",
      "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
    }
  ]
}
```

---

### 14. Artist Name Songs
**Method:** `artist_name_songs`

Returns paginated songs by artist name.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `artist_name` | string | Yes | Artist name |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 12,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

## Album Endpoints

### 15. Album List
**Method:** `album_list`

Returns paginated list of all albums.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 30,
      "aid": 1,
      "album_name": "Album Name",
      "album_image": "http://domain/backend/images/album.jpg",
      "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
    }
  ]
}
```

---

### 16. Album Songs
**Method:** `album_songs`

Returns paginated songs by album.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `album_id` | int | Yes | Album ID |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 10,
      "id": 1,
      "cat_id": 1,
      "album_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg",
      "aid": 1,
      "album_name": "Album Name",
      "album_image": "http://domain/backend/images/album.jpg",
      "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
    }
  ]
}
```

---

### 17. Banner Songs
**Method:** `banner_songs`

Returns paginated songs associated with a banner.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `banner_id` | int | Yes | Banner ID |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 5,
      "id": 1,
      "cat_id": 1,
      "album_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

## Playlist Endpoints

### 18. Playlist List
**Method:** `playlist`

Returns paginated list of all playlists.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_records": 15,
      "pid": 1,
      "playlist_name": "Playlist Name",
      "playlist_image": "http://domain/backend/images/playlist.jpg",
      "playlist_image_thumb": "http://domain/backend/images/thumbs/playlist.jpg"
    }
  ]
}
```

---

### 19. Playlist Songs
**Method:** `playlist_songs`

Returns songs in a playlist.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `playlist_id` | int | Yes | Playlist ID |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "pid": 1,
      "playlist_name": "Playlist Name",
      "playlist_image": "http://domain/backend/images/playlist.jpg",
      "playlist_image_thumb": "http://domain/backend/images/thumbs/playlist.jpg",
      "songs_list": [
        {
          "total_records": "10",
          "id": 1,
          "cat_id": 1,
          "mp3_type": "local",
          "mp3_title": "Song Title",
          "mp3_url": "http://domain/backend/uploads/song.mp3",
          "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
          "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
          "mp3_artist": "Artist Name",
          "mp3_description": "Description",
          "total_rate": 10,
          "rate_avg": 4,
          "total_views": 100,
          "total_download": 5,
          "is_favourite": false,
          "cid": 1,
          "category_name": "Category",
          "category_image": "http://domain/backend/images/cat.jpg",
          "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
        }
      ]
    }
  ]
}
```

---

## User Endpoints

### 20. User Register
**Method:** `user_register`

Register a new user or login existing social user.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | Yes | User's full name |
| `email` | string | Yes | User's email address |
| `password` | string | Yes (Normal) | Password (only for Normal type) |
| `phone` | string | No | Phone number |
| `auth_id` | string | Yes | Social auth ID (Google/Facebook) |
| `type` | string | Yes | `Normal`, `Google`, or `Facebook` |

**Response (New User - Success):**
```json
{
  "ONLINE_MP3": [
    {
      "user_id": "1",
      "name": "John Doe",
      "email": "john@example.com",
      "success": "1",
      "msg": "",
      "auth_id": "google_auth_id"
    }
  ]
}
```

**Response (Existing Social User - Login):**
```json
{
  "ONLINE_MP3": [
    {
      "user_id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "msg": "Login successful",
      "auth_id": "google_auth_id",
      "success": "1"
    }
  ]
}
```

**Response (Account Deactivated):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Account deactivated",
      "success": "0"
    }
  ]
}
```

**Notes:**
- Sends welcome email after registration
- Normal users: password stored as MD5
- Google/Facebook: password not stored
- Updates `tbl_active_log` with last activity

---

### 21. User Login
**Method:** `user_login`

Authenticate user.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `email` | string | Yes | User's email |
| `password` | string | Yes | User's password (Normal only) |
| `auth_id` | string | Yes (Social) | Social auth ID |
| `type` | string | Yes | `Normal`, `Google`, or `Facebook` |

**Response (Success):**
```json
{
  "ONLINE_MP3": [
    {
      "user_id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "msg": "Login successful",
      "auth_id": "google_auth_id",
      "success": "1"
    }
  ]
}
```

**Response (Failure):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Invalid password",
      "success": "0"
    }
  ]
}
```

**Error Messages:**
| Message | Description |
|---------|-------------|
| `Invalid password` | Wrong password for Normal login |
| `Account deactivated` | User account is disabled |
| `Email not found` | No account with this email |
| `Invalid user type` | Unknown user type |

---

### 22. User Profile
**Method:** `user_profile`

Get user profile details.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "success": "1",
      "user_id": 1,
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "1234567890"
    }
  ]
}
```

---

### 23. User Profile Update
**Method:** `user_profile_update`

Update user profile details.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `name` | string | Yes | Full name |
| `email` | string | Yes | Email address |
| `password` | string | No | New password (leave empty to keep current) |
| `phone` | string | Yes | Phone number |

**Response (Success):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Update successful",
      "success": "1"
    }
  ]
}
```

**Response (Invalid Email):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Invalid email format",
      "success": "0"
    }
  ]
}
```

**Response (Email Exists):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Email already exists",
      "success": "0"
    }
  ]
}
```

---

### 24. Forgot / Reset Password

Two-step password reset. Step 1 emails a short code; step 2 exchanges the code
for a new password. The password is never changed by step 1 and is never sent
by email.

#### 24a. Request a reset code
**Method:** `forgot_pass`

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_email` | string | Yes | User's email address |

**Response (Success):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "If that address has an account, we've emailed a reset code.",
      "success": "1"
    }
  ]
}
```

**Response (Rate limited):** HTTP 429
```json
{
  "ONLINE_MP3": [
    { "msg": "Too many reset requests. Please try again later.", "success": "0" }
  ]
}
```

**Notes:**
- The answer is identical for registered and unknown addresses — the endpoint
  cannot be used to discover which emails exist.
- Only `Normal` users (password accounts) can reset. Google-only accounts
  (`user_type = 'Google'`) sign in with Google.
- The code is 8 characters, expires after 30 minutes, can be used once, and is
  stored hashed (SHA-256) — never in clear text.
- Requesting a new code invalidates the previous one.
- 3 requests per email and 10 per IP per hour.
- The password is NOT changed by this call and existing sessions stay valid.

#### 24b. Set the new password
**Method:** `reset_password`

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_email` | string | Yes | The address the code was sent to |
| `code` | string | Yes | The 8-character code from the email |
| `new_password` | string | Yes | New password (8–200 characters) |

**Response (Success):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Password updated. Please sign in with your new password.",
      "success": "1"
    }
  ]
}
```

**Response (Invalid code):**
```json
{
  "ONLINE_MP3": [
    { "msg": "Invalid or expired code.", "success": "0" }
  ]
}
```

**Notes:**
- The error message never reveals whether the address or the code was wrong.
- A wrong code counts as one attempt; after 5 attempts the code is burned.
- On success every session of that account is revoked — the listener must sign
  in again with the new password.
- 20 confirmation attempts per IP per hour.

---

## Search Endpoints

### 25. Song Search
**Method:** `song_search`

Search songs, artists, or albums.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | No | User ID for favourite status |
| `search_text` | string | Yes | Search query |
| `search_type` | string | No | `songs`, `artist`, `album`, or empty for all |
| `page` | int | Yes | Page number (1-indexed) |

**Pagination:** 10 items per page

**Response Types:**

**1. By Songs (`search_type=songs`):**
```json
{
  "ONLINE_MP3": [
    {
      "total_data": 10,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": false,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

**2. By Artist (`search_type=artist`):**
```json
{
  "ONLINE_MP3": [
    {
      "total_data": 5,
      "id": 1,
      "artist_name": "Artist Name",
      "artist_image": "http://domain/backend/images/artist.jpg",
      "artist_image_thumb": "http://domain/backend/images/thumbs/artist.jpg"
    }
  ]
}
```

**3. By Album (`search_type=album`):**
```json
{
  "ONLINE_MP3": [
    {
      "total_data": 5,
      "aid": 1,
      "artist_ids": "1,2",
      "album_name": "Album Name",
      "album_image": "http://domain/backend/images/album.jpg",
      "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
    }
  ]
}
```

**4. All (`search_type` empty or missing):**
```json
{
  "ONLINE_MP3": {
    "search_songs": [
      {
        "total_data": 10,
        "id": 1,
        "cat_id": 1,
        "mp3_type": "local",
        "mp3_title": "Song Title",
        "mp3_url": "http://domain/backend/uploads/song.mp3",
        "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
        "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
        "mp3_artist": "Artist",
        "mp3_description": "Description",
        "total_rate": 10,
        "rate_avg": 4,
        "total_views": 100,
        "total_download": 5,
        "is_favourite": false,
        "cid": 1,
        "category_name": "Category",
        "category_image": "http://domain/backend/images/cat.jpg",
        "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
      }
    ],
    "search_album": [
      {
        "aid": 1,
        "artist_ids": "1,2",
        "album_name": "Album Name",
        "album_image": "http://domain/backend/images/album.jpg",
        "album_image_thumb": "http://domain/backend/images/thumbs/album.jpg"
      }
    ],
    "search_artist": [
      {
        "id": 1,
        "artist_name": "Artist Name",
        "artist_image": "http://domain/backend/images/artist.jpg",
        "artist_image_thumb": "http://domain/backend/images/thumbs/artist.jpg"
      }
    ]
  }
}
```

**Note:** When searching all, songs are limited to 10, albums to 20, artists to 20.

---

## Favourite Endpoints

### 26. Favourite Post
**Method:** `favourite_post`

Toggle favourite status for a song.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `post_id` | int | Yes | Song ID |
| `user_id` | int | Yes | User ID |
| `type` | string | Yes | Content type (`song`) |

**Response (Added):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Added to favourites",
      "success": "1"
    }
  ]
}
```

**Response (Removed):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Removed from favourites",
      "success": "0"
    }
  ]
}
```

---

### 27. Get Favourite Post
**Method:** `get_favourite_post`

Get paginated list of user's favourites.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `page` | int | Yes | Page number (1-indexed) |
| `type` | string | Yes | Content type (`song`) |

**Pagination:** 10 items per page

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "total_songs": 15,
      "id": 1,
      "cat_id": 1,
      "mp3_type": "local",
      "mp3_title": "Song Title",
      "mp3_url": "http://domain/backend/uploads/song.mp3",
      "mp3_thumbnail_b": "http://domain/backend/images/thumb.jpg",
      "mp3_thumbnail_s": "http://domain/backend/images/thumbs/thumb.jpg",
      "mp3_artist": "Artist Name",
      "mp3_description": "Description",
      "total_rate": 10,
      "rate_avg": 4,
      "total_views": 100,
      "total_download": 5,
      "is_favourite": true,
      "cid": 1,
      "category_name": "Category",
      "category_image": "http://domain/backend/images/cat.jpg",
      "category_image_thumb": "http://domain/backend/images/thumbs/cat.jpg"
    }
  ]
}
```

---

## Rating & Reports Endpoints

### 28. Song Rating
**Method:** `song_rating`

Rate a song (one rating per user).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `post_id` | int | Yes | Song ID |
| `user_id` | int | Yes | User ID |
| `rate` | int | Yes | Rating value (1-5) |

**Response (Success):**
```json
{
  "ONLINE_MP3": [
    {
      "total_rate": 15,
      "rate_avg": 4,
      "msg": "Rating successful",
      "success": "1"
    }
  ]
}
```

**Response (Already Rated):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "You have already rated",
      "success": "0"
    }
  ]
}
```

---

### 29. Song Report
**Method:** `song_report`

Report a song.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `song_id` | int | Yes | Song ID |
| `report` | string | Yes | Report message |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Report submitted",
      "success": "1"
    }
  ]
}
```

---

### 30. Song Suggest
**Method:** `song_suggest`

Suggest a song to admins.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `song_title` | string | Yes | Song title |
| `message` | string | Yes | Suggestion message |
| `song_image` | file | No | Image file (jpg/png) |

**Request:** Use `multipart/form-data` for file upload.

**Response (With Image):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Suggestion submitted",
      "success": "1"
    }
  ]
}
```

**Response (Without Image):**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Suggestion submitted",
      "success": "1"
    }
  ]
}
```

---

## Utility Endpoints

### 31. Check Count
**File:** `check_count.php`  
**Method:** GET

Returns total number of songs in database.

**URL:** `http://domain/backend/check_count.php`

**Response:** Plain text
```
Total Songs in DB: 150
```

---

### 32. Get Data (AJAX)
**File:** `getData.php`  
**Method:** GET

Returns JSON data for Select2 dropdowns in admin panel.

**URL:** `http://domain/backend/getData.php?type={type}&search={search}&page={page}`

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `type` | string | Yes | `category`, `artist`, `album`, or `song` |
| `search` | string | No | Search query |
| `page` | int | No | Page number (1-indexed) |

**Response:**
```json
{
  "items": [
    {
      "id": 1,
      "text": "Item Name"
    }
  ],
  "total_count": 50
}
```

**Field Mapping by Type:**
| Type | ID Field | Text Field |
|------|----------|------------|
| `category` | `cid` | `category_name` |
| `artist` | `id` | `artist_name` |
| `album` | `aid` | `album_name` |
| `song` | `id` | `mp3_title` |

---

## Admin Panel Routes (Non-API)

### Authentication

| File | Method | Description | Parameters |
|------|--------|-------------|------------|
| `index.php` | GET/POST | Admin login page | GET: none, POST: username, password |
| `login_db.php` | POST | Process login credentials | `username`, `password` |
| `logout.php` | GET | Destroy session, redirect to login | none |

**Login Response (login_db.php):**
- Success: Redirects to `home.php`
- Failure: Redirects to `index.php` with error

### Dashboard

| File | Method | Description | Data Returned |
|------|--------|-------------|---------------|
| `home.php` | GET | Admin dashboard | Total counts for: categories, artists, albums, mp3s, playlists, users, banners, suggestions, reports; User registration chart data |

### Content Management

| File | Method | Description | Form Fields |
|------|--------|-------------|-------------|
| `manage_category.php` | GET | List all categories | Paginated list, filter, bulk actions |
| `add_category.php` | GET/POST | Add new category | `category_name`, `category_image`, `status` |
| `manage_mp3.php` | GET | List all songs | Paginated list, filter by category/album, search, bulk actions |
| `add_mp3.php` | GET/POST | Add new song | `mp3_title`, `mp3_type`, `mp3_url`/`mp3_local`, `cat_id`, `album_id`, `mp3_artist`, `mp3_description`, `mp3_thumbnail`, `status` |
| `edit_mp3.php` | GET/POST | Edit existing song | Same as add_mp3 |
| `manage_artist.php` | GET | List all artists | Paginated list, bulk actions |
| `add_artist.php` | GET/POST | Add new artist | `artist_name`, `artist_image`, `status` |
| `manage_album.php` | GET | List all albums | Paginated list, bulk actions |
| `add_album.php` | GET/POST | Add new album | `album_name`, `album_image`, `artist_ids`, `status` |
| `manage_playlist.php` | GET | List all playlists | Paginated list, bulk actions |
| `add_playlist.php` | GET/POST | Add new playlist | `playlist_name`, `playlist_image`, `playlist_songs`, `status` |
| `manage_banners.php` | GET | List all banners | Paginated list, bulk actions |
| `add_banner.php` | GET/POST | Add new banner | `banner_title`, `banner_sort_info`, `banner_image`, `banner_songs`, `status` |

### User Management

| File | Method | Description | Form Fields |
|------|--------|-------------|-------------|
| `manage_users.php` | GET | List all users | Paginated list, bulk actions |
| `add_user.php` | GET/POST | Add new user | `name`, `email`, `password`, `phone`, `status` |
| `user_profile.php` | GET/POST | View/edit user profile | `name`, `email`, `phone`, `password` |

### Reports & Suggestions

| File | Method | Description | Data Returned |
|------|--------|-------------|---------------|
| `manage_reports.php` | GET | View song reports | Paginated list with user_id, song_id, report |
| `manage_suggestion.php` | GET | View song suggestions | Paginated list with user_id, song_title, message, song_image |

### Settings

| File | Method | Description | Form Fields |
|------|--------|-------------|-------------|
| `settings.php` | GET/POST | App settings | **Tab 1 - App Settings:** `app_name`, `app_logo`, `app_description`, `app_version`, `app_author`, `app_contact`, `app_email`, `app_website`, `app_developed_by`<br>**Tab 2 - Download:** `song_download`<br>**Tab 3 - Admob:** `publisher_id`, `banner_ad`, `banner_ad_type`, `banner_ad_id`, `banner_facebook_id`, `interstital_ad`, `interstital_ad_type`, `interstital_ad_id`, `interstital_facebook_id`, `interstital_ad_click`, `native_ad`, `native_ad_type`, `native_ad_id`, `native_facebook_id`, `native_position`<br>**Tab 4 - API:** `api_latest_limit`, `api_cat_order_by`, `api_cat_post_order_by`<br>**Tab 5 - Privacy Policy:** `app_privacy_policy`<br>**Tab 6 - App Update:** `app_update_status`, `app_new_version`, `app_update_desc`, `app_redirect_url`, `cancel_update_status` |
| `smtp_settings.php` | GET/POST | SMTP email configuration | **Gmail:** `smtp_host[]`, `smtp_email[]`, `smtp_password[]`, `smtp_secure[]`, `port_no[]`<br>**Server:** `smtp_host[]`, `smtp_email[]`, `smtp_password[]`, `smtp_secure[]`, `port_no[]` |
| `profile.php` | GET/POST | Admin profile management | `username`, `password`, `email` |
| `privacy_policy.php` | GET/POST | Privacy policy content | `app_privacy_policy` |

### Data Processing

| File | Method | Description | Actions |
|------|--------|-------------|---------|
| `processData.php` | POST | Handle bulk actions | See processData Actions below |
| `send_notification.php` | GET/POST | Send push notifications | **Settings:** `onesignal_app_id`, `onesignal_rest_key`<br>**Send:** `notification_title`, `notification_msg`, `big_picture`, `cat_id`, `artist_id`, `album_id`, `song_id`, `external_link` |

### Import

| File | Method | Description |
|------|--------|-------------|
| `import_songs.php` | POST | Bulk import songs from CSV/file |

### Utilities

| File | Method | Description |
|------|--------|-------------|
| `api_urls.php` | GET | Display API URL reference |
| `smtp_email.php` | - | Email sending helper (PHPMailer) |
| `thumbnail_images.class.php` | - | Image thumbnail generator class |
| `pagination.php` | - | Pagination HTML generator |

---

## processData.php Actions

**Endpoint:** `processData.php`  
**Method:** POST  
**Response:** JSON

### Action: `toggle_status`
Toggle active/inactive status.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `action` | string | Yes | `toggle_status` |
| `id` | int | Yes | Record ID |
| `for_action` | string | Yes | `active` or `deactive` |
| `column` | string | Yes | Column name to update |
| `tbl_id` | string | Yes | Primary key column name |
| `table` | string | Yes | Table name |

**Response:**
```json
{
  "status": 1,
  "action": "active"
}
```

---

### Action: `removeData`
Delete a single record.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `action` | string | Yes | `removeData` |
| `id` | int | Yes | Record ID |
| `tbl_nm` | string | Yes | Table name |
| `tbl_id` | string | Yes | Primary key column name |

**Response:**
```json
{
  "status": 1
}
```

**Notes:** For `tbl_users`, also deletes related records in `tbl_comments`, `tbl_song_suggest`, `tbl_reports`.

---

### Action: `multi_delete`
Delete multiple records.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `action` | string | Yes | `multi_delete` |
| `id` | array | Yes | Array of record IDs |
| `tbl_nm` | string | Yes | Table name |
| `yes_no` | string | No | `yes` to delete related songs (for albums) |

**Response:**
```json
{
  "status": 1
}
```

**Table-Specific Behavior:**
| Table | Cascade Delete |
|-------|----------------|
| `tbl_mp3` | Deletes thumbnails, MP3 files, favourites, ratings, reports, views |
| `tbl_category` | Deletes all songs in category, then category |
| `tbl_album` | Optionally deletes songs, then album images and album |
| `tbl_playlist` | Deletes playlist images |
| `tbl_banner` | Deletes banner images |
| `tbl_song_suggest` | Deletes suggestion images |
| `tbl_artist` | Deletes artist images |

---

### Action: `multi_action`
Bulk enable/disable/delete multiple records.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `action` | string | Yes | `multi_action` |
| `for_action` | string | Yes | `enable`, `disable`, or `delete` |
| `id` | array | Yes | Array of record IDs |
| `table` | string | Yes | Table name |
| `yes_no` | string | No | `yes` to delete related songs (for albums) |

**Response:**
```json
{
  "status": 1
}
```

**Behavior:**
- `enable`: Sets `status=1` for all selected records
- `disable`: Sets `status=0` for all selected records
- `delete`: Same as `multi_delete` behavior

**Supported Tables:**
- `tbl_mp3` (Songs)
- `tbl_category` (Categories)
- `tbl_album` (Albums)
- `tbl_playlist` (Playlists)
- `tbl_banner` (Banners)
- `tbl_song_suggest` (Suggestions)
- `tbl_artist` (Artists)
- `tbl_users` (Users)

---

## Database Schema

### Core Tables

| Table | Primary Key | Description |
|-------|-------------|-------------|
| `tbl_admin` | `id` | Admin users |
| `tbl_users` | `id` | App users |
| `tbl_mp3` | `id` | Songs |
| `tbl_category` | `cid` | Music categories |
| `tbl_artist` | `id` | Artists |
| `tbl_album` | `aid` | Albums |
| `tbl_playlist` | `pid` | Playlists |
| `tbl_banner` | `bid` | Banners |

### Relationship Tables

| Table | Primary Key | Description |
|-------|-------------|-------------|
| `tbl_favourite` | `id` | User favourites (post_id, user_id, type) |
| `tbl_rating` | `id` | Song ratings (post_id, rate, ip) |
| `tbl_reports` | `id` | Song reports (user_id, song_id, report) |
| `tbl_mp3_views` | `id` | Weekly view counts (mp3_id, views, date) |
| `tbl_active_log` | `id` | User activity log (user_id, date_time) |

### Settings Tables

| Table | Primary Key | Description |
|-------|-------------|-------------|
| `tbl_settings` | `id` | App settings (single row) |
| `tbl_smtp_settings` | `id` | SMTP configuration (single row) |

### Content Tables

| Table | Primary Key | Description |
|-------|-------------|-------------|
| `tbl_song_suggest` | `id` | Song suggestions (user_id, song_title, song_image, message) |

### Key Table Structures

**tbl_mp3 (Songs):**
```
id, cat_id, album_id, mp3_type, mp3_title, mp3_url, mp3_thumbnail,
mp3_artist, mp3_description, total_rate, rate_avg, total_views,
total_download, status
```

**tbl_users:**
```
id, user_type, name, email, password, phone, auth_id,
registered_on, status
```

**tbl_settings:**
```
id, app_name, app_logo, app_version, app_author, app_contact,
app_email, app_website, app_description, app_developed_by,
app_privacy_policy, package_name, publisher_id,
interstital_ad, interstital_ad_type, interstital_ad_id,
interstital_facebook_id, interstital_ad_click,
banner_ad, banner_ad_type, banner_ad_id, banner_facebook_id,
native_ad, native_ad_type, native_ad_id, native_facebook_id,
native_position, song_download, email_from,
onesignal_app_id, onesignal_rest_key,
app_update_status, app_new_version, app_update_desc,
app_redirect_url, cancel_update_status,
api_latest_limit, api_cat_order_by, api_cat_post_order_by,
envato_buyer_name, envato_purchase_code, envato_purchased_status
```

---

## Response Format

All API responses follow this structure:

```json
{
  "ONLINE_MP3": [...] or {...}
}
```

**Success indicators:**
- `success: "1"` or `success: 1` - Operation successful
- `success: "0"` or `success: 0` - Operation failed
- `success: -1` - Authentication error
- `success: -2` - Account deactivated

**Common error messages:**
| Message | Description |
|---------|-------------|
| `Invalid password` | Wrong password for Normal login |
| `Email not found` | No account with this email |
| `Account deactivated` | User account is disabled |
| `Email already exists` | Email already registered |
| `Invalid email format` | Email validation failed |
| `Invalid user type` | Unknown user type |
| `You have already rated` | User already rated this song |
| `Update successful` | Profile updated |
| `Rating successful` | Song rated |
| `Added to favourites` | Song added to favourites |
| `Removed from favourites` | Song removed from favourites |
| `Report submitted` | Report sent |
| `Suggestion submitted` | Song suggestion sent |

---

## Security Notes

### Authentication model (read this before touching any endpoint)

The `sign` field proves nothing about identity. `API_SALT_KEY` is compiled
into the published APK (`EXPO_PUBLIC_*` is inlined at build time), so anyone
can compute a valid signature. It is an app marker, not a credential.

**Per-user authentication is the session token.** `user_login` and
`user_register` return `token`; the client must send it back on every call
that carries a `user_id`. `checkSignSalt()` rejects any `user_id` without a
matching live token in `tbl_user_tokens` and answers:

```json
{ "ONLINE_MP3": [{ "success": -3, "msg": "Session expired. Please sign in again." }] }
```

Clients treat `success: -3` as "clear the stored session and show login".

Never add an endpoint that trusts `user_id` from the request body alone.

### Status of previously reported issues

| Issue | Status |
|---|---|
| SQL injection in `user_login` / `song_rating` / song-suggest writes | Fixed — prepared statements |
| `user_id` accepted as the credential (IDOR across all accounts) | Fixed — `tbl_user_tokens`, enforced in `checkSignSalt()` |
| Google/Facebook login accepted an unverified identity claim | Fixed — branches removed (no client used them) |
| MD5 password hashing | Fixed — bcrypt everywhere; legacy hashes upgraded on login |
| No login rate limiting | Fixed — 10/email and 30/IP per 15 min; `forgot_pass` 3/email + 10/IP per hour; `reset_password` 20/IP per hour |
| Hardcoded API signing key in source | Documented as non-secret by design; real auth is the token |
| Hardcoded stream HMAC key | Fixed — `STREAM_SECRET` from `.env`, no fallback |
| `stream.php` token bypass via `user_id` fallback | Fixed — signed token is the only accepted credential |
| No CSRF protection on admin forms | Fixed — `admin_csrf_*` in `includes/admin_guard.php` |
| Unauthenticated `processData.php` (mass delete) | Fixed — admin session + CSRF required |
| Stored XSS via song reports/suggestions | Fixed — stripped on write, escaped on output |
| CORS wildcard matched attacker domains | Fixed — anchored regexes, opt-in via `CORS_ALLOW_LAN_DEV` |
| Unvalidated image uploads (attacker-controlled extension) | Fixed — `legacy_store_image()` + `.htaccess` in upload dirs |
| Exposed File Manager | `filemanager/` is not present in this repo; the CKEditor `akey` now reads `FILE_MANAGER_ACCESS_KEY` |
| No session regeneration after login | Already fixed — `session_regenerate_id(true)` in `login_db.php` |

---

---

## Compulsory API Changes (Required Before App Launch)

The following changes MUST be implemented in the backend before the mobile app can function properly.

### Priority 1: Critical (Blocks Core Functionality)

#### 1. Add Push Token Storage Endpoint

**New Method:** `save_push_token`

The backend uses OneSignal (`onesignal_app_id`, `onesignal_rest_key` in `tbl_settings`). A new endpoint is required to store OneSignal player IDs for targeted notifications.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `player_id` | string | Yes | OneSignal player ID |
| `platform` | string | Yes | `android` or `ios` |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "msg": "Push token saved",
      "success": "1"
    }
  ]
}
```

**New Table Required:** `tbl_push_tokens`
```sql
CREATE TABLE tbl_push_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  player_id VARCHAR(500) NOT NULL,
  platform ENUM('android', 'ios') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY unique_player (player_id)
);
```

**PHP Implementation:** Add to `api.php`:
```php
else if($get_method['method_name'] == "save_push_token")
{
    $user_id = $get_method['user_id'];
    $player_id = $get_method['player_id'];
    $platform = $get_method['platform'];

    $sql = "INSERT INTO tbl_push_tokens (user_id, player_id, platform) 
            VALUES ('$user_id', '$player_id', '$platform')
            ON DUPLICATE KEY UPDATE user_id='$user_id', updated_at=NOW()";
    $result = mysqli_query($mysqli, $sql);

    $set['ONLINE_MP3'][] = array("msg" => "Push token saved", "success" => "1");
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    die();
}
```

---

#### 2. OneSignal Push Notifications (Already Configured)

**Status:** Backend already has OneSignal configured:
- `onesignal_app_id` in `tbl_settings`
- `onesignal_rest_key` in `tbl_settings`
- `send_notification.php` handles sending

**Mobile Integration Required:**
1. Install `react-native-onesignal` package
2. Initialize OneSignal in `app/_layout.tsx` with App ID from settings
3. Store player ID on server after login via `save_push_token` endpoint
4. Handle notification clicks (deep linking to songs/playlists)
        $message = [
            'token' => $token,
            'notification' => [
                'title' => $title,
                'body' => $body,
            ],
            'data' => $data,
        ];

        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . $serverKey,
                'Content-Type: application/json',
            ],
            CURLOPT_POSTFIELDS => json_encode(['message' => $message]),
            CURLOPT_RETURNTRANSFER => true,
        ]);
        $results[] = curl_exec($ch);
        curl_close($ch);
    }
    return $results;
}
?>
```

**Settings Table Addition:**
```sql
ALTER TABLE tbl_settings ADD COLUMN fcm_server_key VARCHAR(500) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN fcm_project_id VARCHAR(255) DEFAULT NULL;
```

---

#### 3. Add AdMob Config to App Settings

**Modify:** `settings.php` and `tbl_settings`

Add new columns for AdMob configuration (replacing the existing admob fields with proper AdMob fields):

```sql
ALTER TABLE tbl_settings ADD COLUMN admob_app_id_android VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_app_id_ios VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_banner_id_android VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_banner_id_ios VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_interstitial_id_android VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_interstitial_id_ios VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_rewarded_id_android VARCHAR(255) DEFAULT NULL;
ALTER TABLE tbl_settings ADD COLUMN admob_rewarded_id_ios VARCHAR(255) DEFAULT NULL;
```

**Modify:** `api.php` `app_details` method to return new AdMob fields.

---

#### 4. Fix Search Endpoint

**Current Issue:** `song_search` method uses `search_text` parameter but the frontend API service expects `search`.

**Current:** `$get_method['search_text']`
**Required:** Support both `search_text` and `search` for compatibility.

**Modify:** `api.php` `song_search` method:
```php
$search_text = isset($get_method['search']) ? $get_method['search'] : $get_method['search_text'];
```

---

#### 5. Add CORS Headers

**Current Issue:** API has no CORS headers. Mobile app requests will be blocked.

**Modify:** `api.php` add at top:
```php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}
```

---

### Priority 2: Important (Required for Full Features)

#### 6. Add Device Tracking Endpoint

**New Method:** `register_device`

Track active devices for analytics and notification targeting.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `user_id` | int | Yes | User ID |
| `device_id` | string | Yes | Unique device identifier |
| `device_name` | string | No | Device model name |
| `os_version` | string | No | OS version |
| `app_version` | string | No | App version |

**New Table:** `tbl_devices`
```sql
CREATE TABLE tbl_devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  device_id VARCHAR(255) NOT NULL,
  device_name VARCHAR(255) DEFAULT NULL,
  os_version VARCHAR(50) DEFAULT NULL,
  app_version VARCHAR(20) DEFAULT NULL,
  last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_device (device_id)
);
```

---

#### 7. Add Song Streaming Endpoint (Optional)

**New Method:** `stream_song`

For tracking plays without downloading. Increments view count and returns stream URL.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `song_id` | int | Yes | Song ID |
| `user_id` | int | No | User ID |

**Response:**
```json
{
  "ONLINE_MP3": [
    {
      "stream_url": "http://domain/backend/uploads/song.mp3",
      "mp3_type": "local"
    }
  ]
}
```

---

#### 8. Add Batch Song Details Endpoint

**New Method:** `batch_songs`

Fetch multiple songs by IDs in one request (for playlist sync).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `song_ids` | string | Yes | Comma-separated IDs (e.g., "1,2,3") |
| `user_id` | int | No | User ID for favourite status |

**Response:** Array of song objects.

---

### Priority 3: Security Hardening

#### 9. Replace MD5 Password Hashing

**Current:** `md5($password)` in `function.php:28`
**Required:** `password_hash($password, PASSWORD_BCRYPT)` / `password_verify()`

**Files to modify:**
- `includes/function.php:28` - Registration
- `login_db.php:23` - Login
- `backend/user_profile.php` - Profile update

**Migration:** Existing MD5 passwords must be migrated on next login (check if password is MD5, re-hash with bcrypt).

---

#### 10. Add Rate Limiting

**Current:** No rate limiting on any endpoint.
**Required:** Add rate limiting to prevent abuse.

```php
function checkRateLimit($user_id, $endpoint, $max_requests = 60, $window = 60) {
    global $mysqli;
    $ip = $_SERVER['REMOTE_ADDR'];
    $sql = "SELECT COUNT(*) as count FROM tbl_rate_limits 
            WHERE user_id='$user_id' AND endpoint='$endpoint' 
            AND created_at > DATE_SUB(NOW(), INTERVAL {$window} SECOND)";
    $result = mysqli_query($mysqli, $sql);
    $row = mysqli_fetch_assoc($result);
    if ($row['count'] >= $max_requests) {
        return false;
    }
    $sql = "INSERT INTO tbl_rate_limits (user_id, endpoint, ip) VALUES ('$user_id', '$endpoint', '$ip')";
    mysqli_query($mysqli, $sql);
    return true;
}
```

---

### Summary of Required Changes

| # | Change | Priority | Files Affected | Status |
|---|--------|----------|----------------|--------|
| 1 | Save push token endpoint | **CRITICAL** | `api.php`, new table `tbl_push_tokens` | Pending |
| 2 | OneSignal integration | **CRITICAL** | Mobile app setup, `save_push_token` endpoint | Pending |
| 3 | AdMob config fields | **CRITICAL** | `settings.php`, `tbl_settings`, `api.php` | Pending |
| 4 | Fix search parameter | **CRITICAL** | `api.php` (song_search method) | Pending |
| 5 | Add CORS headers | **CRITICAL** | `api.php` (top of file) | Pending |
| 6 | Device tracking | Important | `api.php`, new table `tbl_devices` | Pending |
| 7 | Song streaming endpoint | Important | `api.php` | Pending |
| 8 | Batch song details | Important | `api.php` | Pending |
| 9 | Replace MD5 hashing | Security | `function.php`, `login_db.php` | Pending |
| 10 | Add rate limiting | Security | `function.php`, new table `tbl_rate_limits` | Pending |

---

**Document Generated:** 2026-09-08  
**Last Updated:** 2026-09-08  
**Source:** `backend/api.php`, `backend/api_urls.php`, `backend/processData.php`, `backend/getData.php`, `backend/check_count.php`, `backend/home.php`, `backend/settings.php`, `backend/smtp_settings.php`, `includes/function.php`
