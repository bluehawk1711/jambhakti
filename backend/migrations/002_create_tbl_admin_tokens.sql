-- ====================================================================
-- 002_create_tbl_admin_tokens.sql
-- Admin API bearer tokens (Phase A of the admin rebuild — admin-plan.md).
--
-- Tokens are stored HASH-ONLY (sha256): a database leak does not yield
-- usable bearer tokens. Login flow: POST admin_api.php?action=login
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root online_mp3_app_buyer < backend/migrations/002_create_tbl_admin_tokens.sql
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_admin_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `admin_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `created_at` int(11) NOT NULL,
  `expires_at` int(11) NOT NULL,
  `last_used_at` int(11) NOT NULL DEFAULT 0,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  `user_agent` varchar(255) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_token_hash` (`token_hash`),
  KEY `idx_admin_id` (`admin_id`),
  KEY `idx_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
