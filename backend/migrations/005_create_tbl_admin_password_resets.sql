-- ====================================================================
-- 005_create_tbl_admin_password_resets.sql
-- Admin password-reset codes (two-step "forgot password").
--
-- WHY: the old forgot-password flow overwrote the admin's password and
-- revoked every session on each UNAUTHENTICATED request — so anyone could
-- lock the admin out of the panel and flood their inbox just by hitting the
-- endpoint (a DoS against the exact account that was previously compromised).
--
-- Now step 1 only emails a short code stored HASH-ONLY here; the password is
-- unchanged until step 2 presents the real code. A stolen database row yields
-- no usable code, and codes expire in 30 minutes, are single-use, and cap
-- guesses via `attempts`.
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root <db> < backend/migrations/005_create_tbl_admin_password_resets.sql
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_admin_password_resets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `admin_id` int(11) NOT NULL,
  `code_hash` char(64) NOT NULL,
  `expires_at` int(11) NOT NULL,
  `used` tinyint(1) NOT NULL DEFAULT 0,
  `attempts` int(11) NOT NULL DEFAULT 0,
  `created_at` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_admin_id` (`admin_id`),
  KEY `idx_expires_at` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
