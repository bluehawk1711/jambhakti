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
