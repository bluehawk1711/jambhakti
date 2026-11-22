-- ============================================================
-- Jambh Bhakti - Secondary indexes for hot query paths
-- ============================================================
-- The baseline schema (install/database.sql) ships PRIMARY KEYs only,
-- so every WHERE / ORDER BY in api.php was a full table scan.
-- These indexes are derived from the actual queries in api.php.
--
-- Safe to run more than once: MariaDB >= 10.1.4 supports
-- `CREATE INDEX IF NOT EXISTS`.
--
-- Run: mysql -u root online_mp3_app_buyer < backend/migrations/add_indexes.sql
-- ============================================================

-- ------------------------------------------------------------
-- tbl_users - login, register, forgot password, social login
--   WHERE email = ? AND user_type = 'Normal'
--   WHERE (email = ? OR auth_id = ?) AND user_type IN ('Google','Facebook')
--   WHERE id = ? AND status = '1'      (checkSignSalt)
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_email        ON tbl_users (email);
CREATE INDEX IF NOT EXISTS idx_users_email_type   ON tbl_users (email, user_type);
CREATE INDEX IF NOT EXISTS idx_users_auth_id      ON tbl_users (auth_id, user_type);
CREATE INDEX IF NOT EXISTS idx_users_status       ON tbl_users (status);

-- ------------------------------------------------------------
-- tbl_favourite - get_user_favourites(), favourite_post toggle,
--                 get_favourite_post (ORDER BY tbl_favourite.id DESC)
--   WHERE user_id = ? AND type = ?
--   WHERE post_id = ? AND user_id = ? AND type = ?
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_fav_user_type_id   ON tbl_favourite (user_id, type, id);
CREATE INDEX IF NOT EXISTS idx_fav_post_user_type ON tbl_favourite (post_id, user_id, type);
CREATE INDEX IF NOT EXISTS idx_fav_post_type      ON tbl_favourite (post_id, type);

-- ------------------------------------------------------------
-- tbl_mp3 - all_songs / latest / cat_songs / album_songs / banner_songs
--   WHERE status='1'                     ORDER BY id DESC
--   WHERE cat_id=?   AND status='1'      ORDER BY id DESC
--   WHERE album_id=? AND status='1'      ORDER BY id DESC
--   WHERE status='1' AND mp3_title LIKE ... ORDER BY mp3_title
--
-- NOTE: artist_name_songs() uses FIND_IN_SET(artist_name, mp3_artist),
-- which cannot use an index. That endpoint needs a schema change
-- (a tbl_mp3_artist join table) to be fast - tracked separately.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_mp3_status_id       ON tbl_mp3 (status, id);
CREATE INDEX IF NOT EXISTS idx_mp3_cat_status_id   ON tbl_mp3 (cat_id, status, id);
CREATE INDEX IF NOT EXISTS idx_mp3_album_status_id ON tbl_mp3 (album_id, status, id);
CREATE INDEX IF NOT EXISTS idx_mp3_title           ON tbl_mp3 (mp3_title);
CREATE INDEX IF NOT EXISTS idx_mp3_artist          ON tbl_mp3 (mp3_artist(191));

-- ------------------------------------------------------------
-- tbl_mp3_views - home trending + single_song weekly rollup
--   WHERE date BETWEEN ? AND ?          ORDER BY views DESC LIMIT 50
--   WHERE mp3_id = ? AND date BETWEEN ? AND ?
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_views_date_views   ON tbl_mp3_views (date, views);
CREATE INDEX IF NOT EXISTS idx_views_mp3_date     ON tbl_mp3_views (mp3_id, date);

-- ------------------------------------------------------------
-- tbl_category - cat_list (ORDER BY column is configurable via
--                API_CAT_ORDER_BY, default category_name)
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_category_status_name ON tbl_category (status, category_name);
CREATE INDEX IF NOT EXISTS idx_category_status_cid  ON tbl_category (status, cid);

-- ------------------------------------------------------------
-- tbl_album - album_list, album search
--   WHERE status='1'                 ORDER BY aid DESC
--   WHERE status='1' AND album_name LIKE ? ORDER BY album_name
--
-- NOTE: artist_album_list() uses FIND_IN_SET(artist_id, artist_ids),
-- which cannot use an index - tracked separately.
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_album_status_aid   ON tbl_album (status, aid);
CREATE INDEX IF NOT EXISTS idx_album_status_name  ON tbl_album (status, album_name);

-- ------------------------------------------------------------
-- tbl_artist - artist_list (ORDER BY id, PK covers it),
--              artist search (ORDER BY artist_name)
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_artist_name        ON tbl_artist (artist_name);

-- ------------------------------------------------------------
-- tbl_playlist - playlist list
--   WHERE status='1' ORDER BY pid DESC
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_playlist_status_pid ON tbl_playlist (status, pid);

-- ------------------------------------------------------------
-- tbl_rating - single_song user_rate lookup, song_rating upsert
--   WHERE post_id = ? AND ip = ?
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_rating_post_ip     ON tbl_rating (post_id, ip);

-- ------------------------------------------------------------
-- tbl_reports / tbl_song_suggest / tbl_active_log - admin lists
-- and the per-request activity-log lookup in checkSignSalt()
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_reports_song       ON tbl_reports (song_id);
CREATE INDEX IF NOT EXISTS idx_reports_user       ON tbl_reports (user_id);
CREATE INDEX IF NOT EXISTS idx_suggest_user       ON tbl_song_suggest (user_id);
CREATE INDEX IF NOT EXISTS idx_active_log_user    ON tbl_active_log (user_id);

-- ------------------------------------------------------------
-- tbl_push_tokens - created by 001_create_tbl_push_tokens.sql.
-- Guarded so this script can run before or after that migration.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `tbl_push_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `player_id` varchar(255) NOT NULL,
  `platform` enum('android','ios') NOT NULL DEFAULT 'android',
  `created_at` int(11) NOT NULL,
  `updated_at` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `player_id` (`player_id`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON tbl_push_tokens (user_id, platform);

-- ============================================================
-- Verify with:
-- SELECT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX)
-- FROM information_schema.STATISTICS
-- WHERE TABLE_SCHEMA = DATABASE()
-- GROUP BY TABLE_NAME, INDEX_NAME
-- ORDER BY TABLE_NAME, INDEX_NAME;
-- ============================================================

