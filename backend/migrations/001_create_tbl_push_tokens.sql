-- Migration: Create tbl_push_tokens for native FCM/APNs device tokens
-- Run: mysql -u root -p database_name < migrations/001_create_tbl_push_tokens.sql

CREATE TABLE IF NOT EXISTS `tbl_push_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token` varchar(255) NOT NULL,
  `platform` enum('android','ios') NOT NULL DEFAULT 'android',
  `created_at` int(11) NOT NULL,
  `updated_at` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Existing installs: run 008_push_fcm_apns.sql to rename player_id and clear
-- obsolete third-party relay identifiers.
