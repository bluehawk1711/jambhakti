-- ====================================================================
-- 011_app_update_access.sql
-- Adds a clear off / reminder / lock policy and Android minimum build gate.
-- Run after 009_add_mobile_store_urls.sql and the earlier settings migrations.
-- Idempotent: safe to run repeatedly.
-- ====================================================================

SET @has_app_update_mode := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_settings'
    AND COLUMN_NAME = 'app_update_mode'
);
SET @ddl := IF(
  @has_app_update_mode = 0,
  "ALTER TABLE `tbl_settings` ADD COLUMN `app_update_mode` varchar(16) NOT NULL DEFAULT 'off' AFTER `cancel_update_status`",
  'SELECT 1'
);
PREPARE jb_stmt FROM @ddl;
EXECUTE jb_stmt;
DEALLOCATE PREPARE jb_stmt;

SET @has_min_version_code := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tbl_settings'
    AND COLUMN_NAME = 'app_min_version_code'
);
SET @ddl := IF(
  @has_min_version_code = 0,
  "ALTER TABLE `tbl_settings` ADD COLUMN `app_min_version_code` int unsigned NOT NULL DEFAULT 2 AFTER `app_update_mode`",
  'SELECT 1'
);
PREPARE jb_stmt FROM @ddl;
EXECUTE jb_stmt;
DEALLOCATE PREPARE jb_stmt;

-- Carry forward the old prompt/cancel switches into the new three-state mode.
-- Keep the legacy columns in sync for app builds that still consume them.
UPDATE `tbl_settings`
SET
  `app_update_mode` = CASE
    WHEN LOWER(CAST(COALESCE(`app_update_status`, 'false') AS CHAR)) IN ('true', '1')
      THEN CASE
        WHEN LOWER(CAST(COALESCE(`cancel_update_status`, 'false') AS CHAR)) IN ('true', '1')
          THEN 'reminder'
        ELSE 'lock'
      END
    ELSE 'off'
  END,
  `app_min_version_code` = IF(
    @has_min_version_code = 0,
    LEAST(
      2100000000,
      GREATEST(2, CAST(FLOOR(COALESCE(`app_new_version`, 2)) AS UNSIGNED))
    ),
    `app_min_version_code`
  ),
  `app_version` = CASE
    WHEN TRIM(COALESCE(`app_version`, '')) IN ('', '1.0.0') THEN '1.0.1'
    ELSE `app_version`
  END,
  `app_contact` = CASE
    WHEN TRIM(COALESCE(`app_contact`, '')) IN (
      '',
      '+91 9227777522',
      '+91 92277 77522',
      '+91-9227777522',
      '+919227777522',
      '9227777522'
    )
      THEN '+91 82391 03970'
    ELSE `app_contact`
  END,
  `play_store_url` = CASE
    WHEN TRIM(COALESCE(`play_store_url`, '')) = ''
      THEN 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app'
    ELSE `play_store_url`
  END,
  `app_redirect_url` = CASE
    WHEN TRIM(COALESCE(`app_redirect_url`, '')) = ''
      THEN 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app'
    ELSE `app_redirect_url`
  END
WHERE `id` = '1';

