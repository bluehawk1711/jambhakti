-- Migration: Create tbl_push_tokens for OneSignal push notification tokens
-- Run: mysql -u root -p database_name < migrations/001_create_tbl_push_tokens.sql

CREATE TABLE IF NOT EXISTS `tbl_push_tokens` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `player_id` varchar(255) NOT NULL,
  `platform` enum('android','ios') NOT NULL DEFAULT 'android',
  `created_at` int(11) NOT NULL,
  `updated_at` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `player_id` (`player_id`),
  KEY `user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Add created_at/updated_at to existing tables that don't have them
-- (already present in tbl_push_tokens above)
