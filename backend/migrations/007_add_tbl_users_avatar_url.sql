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
