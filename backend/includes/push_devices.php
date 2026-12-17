<?php
/** Shared schema check for mobile registration and admin delivery. PHP 7.4. */
function push_ensure_device_table($mysqli): void
{
    static $ready = false;
    if ($ready) return;

    if (!$mysqli->query("CREATE TABLE IF NOT EXISTS tbl_push_tokens (
        id int(11) NOT NULL AUTO_INCREMENT,
        user_id int(11) NOT NULL,
        token varchar(255) NOT NULL,
        platform enum('android','ios') NOT NULL DEFAULT 'android',
        created_at int(11) NOT NULL,
        updated_at int(11) NOT NULL,
        PRIMARY KEY (id), UNIQUE KEY token (token), KEY user_id (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4")) {
        throw new RuntimeException('Could not create the push device table. Check database permissions.');
    }
    $columns = $mysqli->query("SHOW COLUMNS FROM tbl_push_tokens LIKE 'token'");
    if (!$columns || $columns->num_rows === 0) {
        $legacy = $mysqli->query("SHOW COLUMNS FROM tbl_push_tokens LIKE 'player_id'");
        // Preserve all rows and the unique index. Legacy relay IDs are
        // excluded from delivery below; there is no table truncation here.
        if (!$legacy || $legacy->num_rows === 0 || !$mysqli->query(
            'ALTER TABLE tbl_push_tokens CHANGE COLUMN player_id token varchar(255) NOT NULL'
        )) {
            throw new RuntimeException('Push device schema is outdated. Run backend/migrations/008_push_fcm_apns.sql.');
        }
    }
    $ready = true;
}

/** Exclude obsolete relay IDs and session hashes saved by older mobile builds. */
function push_is_deliverable_token(string $token, string $platform): bool
{
    if ($token === '' || !in_array($platform, ['android', 'ios'], true)) return false;
    if (preg_match('/^(ExponentPushToken|ExpoPushToken)\[/', $token)) return false;
    if (preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i', $token)) return false;
    if ($platform === 'android' && preg_match('/^[a-f0-9]{64}$/i', $token)) return false;
    return true;
}
