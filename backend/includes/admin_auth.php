<?php
/**
 * Admin API authentication — bearer tokens backed by tbl_admin_tokens.
 *
 * Design:
 *  - Token = 64 hex chars (random_bytes), stored as sha256 hash only.
 *  - Sent as `Authorization: Bearer <token>`.
 *  - Expiry 7 days (ADMIN_TOKEN_TTL), revocable via logout.
 *  - Login is rate limited per username+IP (5 / 15 min) and per IP (20 / 15 min).
 *
 * Used by admin_api.php only. The legacy PHP admin panel keeps using
 * PHP sessions (includes/session_check.php) — both can coexist while the
 * new panel reaches parity (see admin-plan.md).
 */

require_once __DIR__ . '/bcrypt.php';

const ADMIN_TOKEN_TTL = 604800; // 7 days

/**
 * Ensure the token table exists (mirrors migrations/002_create_tbl_admin_tokens.sql).
 * CREATE TABLE IF NOT EXISTS is idempotent; failure is surfaced by callers.
 */
function admin_auth_ensure_table($mysqli)
{
    $sql = "CREATE TABLE IF NOT EXISTS `tbl_admin_tokens` (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4";
    return $mysqli->query($sql);
}

/**
 * Issue a new token for an admin.
 * Returns ['token' => string, 'expires_at' => int] or null on failure.
 */
function admin_auth_issue($mysqli, $admin_id)
{
    if (!admin_auth_ensure_table($mysqli)) return null;

    $admin_id = intval($admin_id);
    if ($admin_id <= 0) return null;

    $token = bin2hex(random_bytes(32));
    $now = time();
    $expires = $now + ADMIN_TOKEN_TTL;
    $hash = hash('sha256', $token);
    $ua = substr(isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '', 0, 255);

    $stmt = $mysqli->prepare(
        "INSERT INTO tbl_admin_tokens (admin_id, token_hash, created_at, expires_at, user_agent)
         VALUES (?, ?, ?, ?, ?)"
    );
    if (!$stmt) return null;
    $stmt->bind_param("isiss", $admin_id, $hash, $now, $expires, $ua);
    $ok = $stmt->execute();
    $stmt->close();

    // Opportunistic cleanup of long-dead rows keeps the table small.
    $mysqli->query("DELETE FROM tbl_admin_tokens WHERE expires_at < " . (time() - 604800));

    return $ok ? ['token' => $token, 'expires_at' => $expires] : null;
}

/**
 * Validate a bearer token. Returns the admin row (id, username, email, image)
 * plus token_expires_at, or null when missing/invalid/expired/revoked.
 */
function admin_auth_verify($mysqli, $token)
{
    if (!is_string($token) || strlen($token) !== 64 || !ctype_xdigit($token)) return null;
    if (!admin_auth_ensure_table($mysqli)) return null;

    $hash = hash('sha256', $token);
    $stmt = $mysqli->prepare(
        "SELECT t.id AS token_id, t.expires_at, t.revoked, t.last_used_at,
                a.id, a.username, a.email, a.image
         FROM tbl_admin_tokens t
         JOIN tbl_admin a ON a.id = t.admin_id
         WHERE t.token_hash = ? LIMIT 1"
    );
    if (!$stmt) return null;
    $stmt->bind_param("s", $hash);
    $stmt->execute();
    $result = $stmt->get_result();
    $row = $result->fetch_assoc();
    $stmt->close();

    if (!$row) return null;
    if (intval($row['revoked']) === 1) return null;
    if (intval($row['expires_at']) < time()) return null;

    // Throttled last-used touch (skip writes inside 60s to avoid churn).
    if (time() - intval($row['last_used_at']) > 60) {
        $upd = $mysqli->prepare("UPDATE tbl_admin_tokens SET last_used_at = ? WHERE id = ?");
        if ($upd) {
            $now = time();
            $token_id = intval($row['token_id']);
            $upd->bind_param("ii", $now, $token_id);
            $upd->execute();
            $upd->close();
        }
    }

    return [
        'id' => intval($row['id']),
        'username' => $row['username'],
        'email' => $row['email'],
        'image' => $row['image'],
        'token_expires_at' => intval($row['expires_at']),
    ];
}

/**
 * Revoke (logout). Returns true when a live token was revoked.
 */
function admin_auth_revoke($mysqli, $token)
{
    if (!is_string($token) || strlen($token) !== 64 || !ctype_xdigit($token)) return false;
    if (!admin_auth_ensure_table($mysqli)) return false;

    $hash = hash('sha256', $token);
    $stmt = $mysqli->prepare("UPDATE tbl_admin_tokens SET revoked = 1 WHERE token_hash = ? AND revoked = 0");
    if (!$stmt) return false;
    $stmt->bind_param("s", $hash);
    $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();
    return $affected > 0;
}

/**
 * Extract the bearer token from the Authorization header.
 */
function admin_auth_extract_token()
{
    $header = '';
    if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $header = $_SERVER['HTTP_AUTHORIZATION'];
    } elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $header = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $value) {
            if (strtolower((string)$name) === 'authorization') { $header = (string)$value; break; }
        }
    }
    if (preg_match('/^Bearer\s+(\S+)$/i', trim($header), $m)) {
        return $m[1];
    }
    return '';
}

/**
 * Login rate limiter — fixed window counters in sys_get_temp_dir().
 * Split check/hit so callers can count only *failures* against the
 * per-user budget while counting every attempt against the per-IP budget.
 */
function admin_auth_rate_check($key, $max, $window)
{
    $file = sys_get_temp_dir() . '/admin_login_' . md5($key) . '.json';
    $now = time();

    if (!file_exists($file)) return true;
    $raw = json_decode((string)@file_get_contents($file), true);
    if (!is_array($raw) || !isset($raw['start'], $raw['count'])) return true;
    if (($now - intval($raw['start'])) >= $window) return true; // window elapsed

    return intval($raw['count']) < $max;
}

/** Record one attempt against a bucket (starts a new window when stale). */
function admin_auth_rate_hit($key, $window)
{
    $file = sys_get_temp_dir() . '/admin_login_' . md5($key) . '.json';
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
