-- Combined migrations 006–010 for Jambh Bhakti live DB.
-- Safe to run via phpMyAdmin (hPanel). All statements are idempotent.
-- Generated 2026-12-13T04:35Z


-- ======================================================================
-- 006_add_tbl_users_google_sub.sql
-- ======================================================================
-- ====================================================================
-- 006_add_tbl_users_google_sub.sql
-- Google Sign-In: link tbl_users rows to a stable Google account id.
--
-- WHY: user_google_login (api.php) verifies a Google ID token and needs a
-- key that survives the listener changing their Gmail address. That key is
-- the JWT `sub` claim — Google's permanent account id — not the email.
--
-- A NULL google_sub means "no Google account linked" (password-only
-- listener). UNIQUE still allows any number of NULLs, so existing accounts
-- are unaffected.
--
-- Idempotent: safe to run repeatedly (MySQL 8 has no ADD COLUMN IF NOT
-- EXISTS, so each statement is guarded by information_schema).
--   mysql -u root online_mp3_app_buyer < backend/migrations/006_add_tbl_users_google_sub.sql
-- ====================================================================

SET @has_column := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_users'
    AND COLUMN_NAME = 'google_sub'
);

SET @sql := IF(
  @has_column = 0,
  'ALTER TABLE `tbl_users` ADD COLUMN `google_sub` varchar(64) DEFAULT NULL AFTER `auth_id`',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_index := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_users'
    AND INDEX_NAME = 'uniq_google_sub'
);

SET @sql := IF(
  @has_index = 0,
  'ALTER TABLE `tbl_users` ADD UNIQUE KEY `uniq_google_sub` (`google_sub`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- ======================================================================
-- 007_add_tbl_users_avatar_url.sql
-- ======================================================================
-- ====================================================================
-- 007_add_tbl_users_avatar_url.sql
-- Store the profile photo Google returns in the verified ID token so the
-- app and site can show it instead of an initial.
--
-- WHY: google_verify_id_token() already extracts the `picture` claim, but
-- user_google_login() discarded it and tbl_users had nowhere to keep it.
-- The column is nullable: password-only listeners have no photo and keep
-- the initial-based avatar.
--
-- Idempotent: safe to run repeatedly (MySQL 8 has no ADD COLUMN IF NOT
-- EXISTS, so the statement is guarded by information_schema).
--   mysql -u root online_mp3_app_buyer < backend/migrations/007_add_tbl_users_avatar_url.sql
-- ====================================================================

SET @has_column := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_users'
    AND COLUMN_NAME = 'avatar_url'
);

-- The ALTER deliberately has no AFTER clause: 007 must also apply on a host
-- that has not run 006 (google_sub) yet. Column order is irrelevant here.
SET @sql := IF(
  @has_column = 0,
  'ALTER TABLE `tbl_users` ADD COLUMN `avatar_url` varchar(512) DEFAULT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- ======================================================================
-- 007_create_tbl_user_password_resets.sql
-- ======================================================================
-- ====================================================================
-- 007_create_tbl_user_password_resets.sql
-- Listener (tbl_users) password-reset codes — two-step "forgot password".
--
-- WHY: the old forgot_pass flow REPLACED the listener's password with a
-- random 7-character value on each UNAUTHENTICATED request and emailed the
-- plaintext password. That meant:
--   * the new password travelled in clear text through the inbox,
--   * anyone could lock a listener out (and revoke every session) by
--     spamming the endpoint — the rate limit only slowed it down,
--   * the response said "Email not found" for unknown addresses, so the
--     endpoint enumerated registered users.
--
-- Now step 1 (forgot_pass) only emails a short code stored HASH-ONLY here;
-- the password is unchanged until step 2 (reset_password) presents the real
-- code. A stolen database row yields no usable code, codes expire in 30
-- minutes, are single-use, and cap guesses via `attempts` — the same
-- design as tbl_admin_password_resets (migration 005).
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root <db> < backend/migrations/007_create_tbl_user_password_resets.sql
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_user_password_resets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `code_hash` char(64) NOT NULL,
  `expires_at` int(11) NOT NULL,
  `used` tinyint(1) NOT NULL DEFAULT 0,
  `attempts` int(11) NOT NULL DEFAULT 0,
  `created_at` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- ======================================================================
-- 008_push_fcm_apns.sql
-- ======================================================================
-- ====================================================================
-- 008_push_fcm_apns.sql
-- Replace the OneSignal push schema with direct FCM/APNs.
--
-- Existing push tokens are OneSignal subscription IDs and are invalid for
-- FCM/APNs, so they are cleared only when the old player_id column exists.
-- Re-running this file does not wipe new tokens.
--
--   mysql -u root online_mp3_app_buyer < backend/migrations/008_push_fcm_apns.sql
-- ====================================================================

SET @db = DATABASE();

-- FCM/APNs metadata (secrets stay in backend/storage/push/ or .env).
CREATE TABLE IF NOT EXISTS `tbl_push_settings` (
  `id` tinyint(4) NOT NULL DEFAULT 1,
  `fcm_project_id` varchar(190) NOT NULL DEFAULT '',
  `fcm_client_email` varchar(190) NOT NULL DEFAULT '',
  `apns_key_id` varchar(32) NOT NULL DEFAULT '',
  `apns_team_id` varchar(32) NOT NULL DEFAULT '',
  `apns_bundle_id` varchar(190) NOT NULL DEFAULT '',
  `apns_environment` varchar(16) NOT NULL DEFAULT 'production',
  `updated_at` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- OneSignal called the device token "player_id"; FCM/APNs call it a token.
SET @has_player = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_push_tokens' AND column_name = 'player_id'
);
SET @sql = IF(@has_player > 0,
  'ALTER TABLE `tbl_push_tokens` CHANGE COLUMN `player_id` `token` varchar(255) NOT NULL',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Old OneSignal IDs cannot be delivered to, so drop them on first migration.
SET @sql = IF(@has_player > 0, 'TRUNCATE TABLE `tbl_push_tokens`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- The unique index keeps working after the column rename; an old index name
-- (`player_id`) is harmless and RENAME INDEX is not available on every
-- MariaDB version used by shared hosts, so leave it alone.

-- Generic delivery metadata for the send log.
SET @has_provider = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_notifications_log' AND column_name = 'provider'
);
SET @sql = IF(@has_provider = 0,
  "ALTER TABLE `tbl_notifications_log` ADD COLUMN `provider` varchar(20) NOT NULL DEFAULT ''",
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_message_id = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_notifications_log' AND column_name = 'message_id'
);
SET @sql = IF(@has_message_id = 0,
  "ALTER TABLE `tbl_notifications_log` ADD COLUMN `message_id` varchar(64) NOT NULL DEFAULT ''",
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_failed = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_notifications_log' AND column_name = 'failed'
);
SET @sql = IF(@has_failed = 0,
  'ALTER TABLE `tbl_notifications_log` ADD COLUMN `failed` int(11) NOT NULL DEFAULT 0',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_onesignal_id = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_notifications_log' AND column_name = 'onesignal_id'
);
SET @sql = IF(@has_onesignal_id > 0,
  "UPDATE `tbl_notifications_log` SET `message_id` = `onesignal_id` WHERE `message_id` = '' AND `onesignal_id` <> ''",
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF(@has_onesignal_id > 0,
  'ALTER TABLE `tbl_notifications_log` DROP COLUMN `onesignal_id`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Remove the old credentials columns from settings.
SET @has_one_app = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_settings' AND column_name = 'onesignal_app_id'
);
SET @sql = IF(@has_one_app > 0,
  'ALTER TABLE `tbl_settings` DROP COLUMN `onesignal_app_id`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_one_key = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = @db AND table_name = 'tbl_settings' AND column_name = 'onesignal_rest_key'
);
SET @sql = IF(@has_one_key > 0,
  'ALTER TABLE `tbl_settings` DROP COLUMN `onesignal_rest_key`',
  'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;


-- ======================================================================
-- 009_add_mobile_store_urls.sql
-- ======================================================================
-- ====================================================================
-- 009_add_mobile_store_urls.sql
-- Public store links for the mobile apps. The web "Get the app" card
-- renders only when at least one URL is set; the mobile Rate row uses the
-- matching platform URL.
--
-- Both columns default to '' so existing settings rows and installs that
-- have not run this migration keep working (`?? ''` in PHP).
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root online_mp3_app_buyer < backend/migrations/009_add_mobile_store_urls.sql
-- ====================================================================

SET @db = DATABASE();

SET @has_play_store := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db
    AND TABLE_NAME = 'tbl_settings'
    AND COLUMN_NAME = 'play_store_url'
);
SET @sql := IF(
  @has_play_store = 0,
  "ALTER TABLE `tbl_settings` ADD COLUMN `play_store_url` varchar(500) NOT NULL DEFAULT '' AFTER `app_website`",
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_app_store := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db
    AND TABLE_NAME = 'tbl_settings'
    AND COLUMN_NAME = 'app_store_url'
);
SET @sql := IF(
  @has_app_store = 0,
  "ALTER TABLE `tbl_settings` ADD COLUMN `app_store_url` varchar(500) NOT NULL DEFAULT '' AFTER `play_store_url`",
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;


-- ======================================================================
-- 010_create_tbl_user_playlists.sql
-- ======================================================================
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

