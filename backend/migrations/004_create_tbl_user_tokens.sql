-- ====================================================================
-- 004_create_tbl_user_tokens.sql
-- App-user (listener) session tokens.
--
-- WHY: the mobile/web API used to accept the `user_id` field of the request
-- body as proof of identity. The accompanying "signature" is
-- md5(API_SALT_KEY + caller-chosen salt), and API_SALT_KEY is compiled into
-- the published APK — so any attacker could sign a request and change one
-- integer to read or modify any account (favourites, profile, playlists).
--
-- Now login/register mint a token here and checkSignSalt() (in
-- includes/function.php) requires the token to match the claimed user_id.
--
-- Tokens are stored HASH-ONLY (sha256), mirroring tbl_admin_tokens: a
-- database leak does not yield usable sessions.
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root online_mp3_app_buyer < backend/migrations/004_create_tbl_user_tokens.sql
--
-- DEPLOY NOTE: existing signed-in app users are logged out once, because
-- they hold no token. The clients treat success = -3 as "clear session and
-- show login".
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_user_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `created_at` int(11) NOT NULL,
  `expires_at` int(11) NOT NULL,
  `last_used_at` int(11) NOT NULL DEFAULT 0,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_token_hash` (`token_hash`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
