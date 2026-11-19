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
