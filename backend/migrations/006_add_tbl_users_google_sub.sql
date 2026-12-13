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
