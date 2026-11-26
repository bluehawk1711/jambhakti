-- ====================================================================
-- 003_create_tbl_notifications_log.sql
-- Send history for the manual push composer.
--
-- Manual sends only — no scheduling, no cron. Every row is one
-- admin-initiated FCM/APNs broadcast.
--
-- Idempotent: safe to run repeatedly.
--   mysql -u root online_mp3_app_buyer < backend/migrations/003_create_tbl_notifications_log.sql
-- ====================================================================

CREATE TABLE IF NOT EXISTS `tbl_notifications_log` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `admin_id` int(11) NOT NULL DEFAULT 0,
  `title` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `image` varchar(255) NOT NULL DEFAULT '',
  `target_type` varchar(20) NOT NULL DEFAULT 'all',
  `target_id` int(11) NOT NULL DEFAULT 0,
  `target_label` varchar(255) NOT NULL DEFAULT '',
  `external_link` varchar(500) NOT NULL DEFAULT '',
  `provider` varchar(20) NOT NULL DEFAULT '',
  `message_id` varchar(64) NOT NULL DEFAULT '',
  `recipients` int(11) NOT NULL DEFAULT 0,
  `failed` int(11) NOT NULL DEFAULT 0,
  `status` varchar(20) NOT NULL DEFAULT 'sent',
  `error` varchar(500) NOT NULL DEFAULT '',
  `sent_at` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_sent_at` (`sent_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
