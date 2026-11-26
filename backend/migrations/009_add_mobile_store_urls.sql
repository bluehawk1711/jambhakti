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
