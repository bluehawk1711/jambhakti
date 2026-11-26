-- ====================================================================
-- 010_create_tbl_user_playlists.sql
-- Shared listener playlists used by the web player and the mobile app.
--
-- These tables were added to install/database.sql after the project shipped,
-- so existing production databases do not have them. Without them every
-- create_user_playlist / add_user_playlist_songs request fails with
-- "Could not create playlist" even though the UI is working.
--
--   mysql -u root online_mp3_app_buyer < backend/migrations/010_create_tbl_user_playlists.sql
--
-- Idempotent: safe to run repeatedly.
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_user_playlists` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `playlist_name` varchar(191) NOT NULL,
  `created_at` int NOT NULL DEFAULT '0',
  `updated_at` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `tbl_user_playlist_songs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `playlist_id` int NOT NULL,
  `song_id` int NOT NULL,
  `position` int NOT NULL DEFAULT '0',
  `added_at` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_playlist` (`playlist_id`),
  KEY `idx_song` (`song_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
