<?php
/**
 * App-user authentication — bearer tokens backed by tbl_user_tokens.
 *
 * WHY THIS EXISTS
 * ---------------
 * The mobile/web API used to treat the `user_id` field of the request body
 * as the credential. Combined with a "signature" of md5(SALT_KEY + salt) —
 * where SALT_KEY ships inside the APK and the salt is chosen by the caller —
 * that meant anyone could read or modify any account by changing one number.
 *
 * Tokens close that: login/register mint a 64-hex token, the client sends it
 * back on every call, and checkSignSalt() binds it to the claimed user_id.
 *
 * Mirrors includes/admin_auth.php (same storage shape, same hashing) so both
 * surfaces behave identically. Tokens are stored as sha256 hashes only, so a
 * database leak does not hand over live sessions.
 */

const USER_TOKEN_TTL = 2592000; // 30 days

/**
 * Ensure the token table exists (mirrors
 * migrations/004_create_tbl_user_tokens.sql). Idempotent.
 *
 * NOTE: this runs on every call. On a host where the DB user lacks CREATE,
 * it returns false and every authenticated request becomes a 401 — so run
 * the migration explicitly rather than relying on this.
 */
function user_auth_ensure_table($mysqli)
{
    $sql = "CREATE TABLE IF NOT EXISTS `tbl_user_tokens` (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
    return $mysqli->query($sql);
}

/**
 * Mint a token for a user. Returns the plaintext token, or '' on failure.
 * Only the sha256 hash is persisted.
 */
function user_auth_issue($mysqli, $user_id): string
{
    if (!user_auth_ensure_table($mysqli)) return '';

    $user_id = intval($user_id);
    if ($user_id <= 0) return '';

    $token = bin2hex(random_bytes(32));
    $now = time();
    $expires = $now + USER_TOKEN_TTL;
    $hash = hash('sha256', $token);

    $stmt = $mysqli->prepare(
        "INSERT INTO tbl_user_tokens (user_id, token_hash, created_at, expires_at)
         VALUES (?, ?, ?, ?)"
    );
    if (!$stmt) return '';
    $stmt->bind_param("isii", $user_id, $hash, $now, $expires);
    $ok = $stmt->execute();
    $stmt->close();

    // Opportunistic cleanup so the table does not grow without bound.
    $mysqli->query("DELETE FROM tbl_user_tokens WHERE expires_at < " . ($now - 86400));

    return $ok ? $token : '';
}

/**
 * Resolve a token to its user id. Returns 0 when missing/invalid/expired/revoked.
 */
function user_auth_verify($mysqli, $token): int
{
    if (!is_string($token) || strlen($token) !== 64 || !ctype_xdigit($token)) return 0;
    if (!user_auth_ensure_table($mysqli)) return 0;

    $hash = hash('sha256', $token);
    $stmt = $mysqli->prepare(
        "SELECT t.id AS token_id, t.user_id, t.expires_at, t.revoked, t.last_used_at
         FROM tbl_user_tokens t
         JOIN tbl_users u ON u.id = t.user_id
         WHERE t.token_hash = ? AND u.status = '1' LIMIT 1"
    );
    if (!$stmt) return 0;
    $stmt->bind_param("s", $hash);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) return 0;
    if (intval($row['revoked']) === 1) return 0;
    if (intval($row['expires_at']) < time()) return 0;

    // Throttled last-used touch (skip writes inside 60s to avoid churn).
    if (time() - intval($row['last_used_at']) > 60) {
        $upd = $mysqli->prepare("UPDATE tbl_user_tokens SET last_used_at = ? WHERE id = ?");
        if ($upd) {
            $now = time();
            $tid = intval($row['token_id']);
            $upd->bind_param("ii", $now, $tid);
            $upd->execute();
            $upd->close();
        }
    }

    return intval($row['user_id']);
}

/** Revoke a single token (logout on this device). */
function user_auth_revoke($mysqli, $token): bool
{
    if (!is_string($token) || strlen($token) !== 64 || !ctype_xdigit($token)) return false;
    if (!user_auth_ensure_table($mysqli)) return false;

    $hash = hash('sha256', $token);
    $stmt = $mysqli->prepare("UPDATE tbl_user_tokens SET revoked = 1 WHERE token_hash = ? AND revoked = 0");
    if (!$stmt) return false;
    $stmt->bind_param("s", $hash);
    $stmt->execute();
    $n = $stmt->affected_rows;
    $stmt->close();
    return $n > 0;
}

/** Revoke every token for a user (password change, "sign out everywhere"). */
function user_auth_revoke_all($mysqli, $user_id): void
{
    if (!user_auth_ensure_table($mysqli)) return;
    $user_id = intval($user_id);
    if ($user_id <= 0) return;
    $stmt = $mysqli->prepare("UPDATE tbl_user_tokens SET revoked = 1 WHERE user_id = ? AND revoked = 0");
    if ($stmt) {
        $stmt->bind_param("i", $user_id);
        $stmt->execute();
        $stmt->close();
    }
}

/**
 * Generic fixed-window rate limiter used by login / forgot-password.
 * Returns true when the caller is still inside its budget.
 */
function user_auth_rate_ok(string $key, int $max, int $window): bool
{
    $file = sys_get_temp_dir() . '/jb_user_rate_' . md5($key) . '.json';
    $now = time();
    if (!file_exists($file)) return true;
    $raw = json_decode((string)@file_get_contents($file), true);
    if (!is_array($raw) || !isset($raw['start'], $raw['count'])) return true;
    if (($now - intval($raw['start'])) >= $window) return true;
    return intval($raw['count']) < $max;
}

/** Record one attempt against a bucket. */
function user_auth_rate_hit(string $key, int $window): void
{
    $file = sys_get_temp_dir() . '/jb_user_rate_' . md5($key) . '.json';
    $now = time();
    $data = ['start' => $now, 'count' => 0];
    if (file_exists($file)) {
        $raw = json_decode((string)@file_get_contents($file), true);
        if (is_array($raw) && isset($raw['start'], $raw['count']) && ($now - intval($raw['start'])) < $window) {
            $data = $raw;
        }
    }
    $data['count'] = intval($data['count']) + 1;
    @file_put_contents($file, json_encode($data));
}

/**
 * Ensure the listener password-reset table exists (mirrors
 * migrations/007_create_tbl_user_password_resets.sql). Idempotent.
 *
 * Same caveat as user_auth_ensure_table(): on a host whose DB user lacks
 * CREATE this returns false, so run the migration explicitly.
 */
function user_auth_ensure_reset_table($mysqli)
{
    $sql = "CREATE TABLE IF NOT EXISTS `tbl_user_password_resets` (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
    return $mysqli->query($sql);
}

/**
 * Short, easy-to-type reset code (unambiguous uppercase + digits).
 * Same alphabet as the admin panel's reset code — no I/O/0/1, so it survives
 * being read off a phone screen and typed back in.
 */
function user_auth_reset_code(int $length = 8): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $max = strlen($alphabet) - 1;
    $out = '';
    for ($i = 0; $i < $length; $i++) {
        $out .= $alphabet[random_int(0, $max)];
    }
    return $out;
}
