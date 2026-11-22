<?php
/**
 * Jambh Bhakti Admin REST API (Phase A — see admin-plan.md)
 *
 * Thin JSON layer in front of the existing MySQL schema so the new
 * Next.js + shadcn admin panel (web/) never touches PHP sessions.
 *
 * Auth: bearer token (tbl_admin_tokens) — see includes/admin_auth.php.
 * Envelope: {"success": 1, "data": {...}} | {"success": 0, "msg": "..."}
 * (The mobile API's ONLINE_MP3 envelope is untouched; this is a separate surface.)
 *
 * Endpoints (Phase A):
 *   POST admin_api.php?action=login        {username, password} -> {token, expires_at, admin}
 *   POST admin_api.php?action=logout       Bearer -> {revoked: true}
 *   GET  admin_api.php?action=me           Bearer -> {admin}
 *   GET  admin_api.php?action=dashboard    Bearer -> counts, series, top songs, health
 *   GET  admin_api.php?action=health       (no auth) -> {status, database, php_version}
 */

// CORS must run before any output/session (same rule as api.php).
require_once __DIR__ . '/includes/cors.php';
require_once __DIR__ . '/includes/connection.php';
require_once __DIR__ . '/includes/function.php';
require_once __DIR__ . '/includes/bcrypt.php';
require_once __DIR__ . '/includes/admin_auth.php';
require_once __DIR__ . '/includes/admin_content.php';
require_once __DIR__ . '/includes/admin_push.php';
require_once __DIR__ . '/includes/admin_settings.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Match api.php's timezone so month bucketing agrees with the app (IST).
// Both sides must be set: PHP for strtotime/date, MySQL for FROM_UNIXTIME.
date_default_timezone_set('Asia/Kolkata');
if (isset($mysqli) && $mysqli) {
    $mysqli->query("SET time_zone = '+05:30'");
}

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

function admin_api_ok(array $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode(['success' => 1, 'data' => $data]);
    exit;
}

function admin_api_err(string $msg, int $code = 400): void
{
    http_response_code($code);
    echo json_encode(['success' => 0, 'msg' => $msg]);
    exit;
}

/** Raw request body, read once and cached (safe if php://input is re-read). */
function admin_api_raw_body(): string
{
    static $raw = null;
    if ($raw === null) {
        $r = file_get_contents('php://input');
        $raw = ($r === false) ? '' : $r;
    }
    return $raw;
}

/** Read JSON body (falls back to $_POST so curl -d works too). */
function admin_api_body(): array
{
    $raw = admin_api_raw_body();
    if (trim($raw) !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) return $decoded;
    }
    return $_POST ?: [];
}

/**
 * Client IP for rate limiting.
 *
 * Was: trust X-Forwarded-For[0] unconditionally — the leftmost hop is
 * attacker-controlled, so every admin login / forgot-password attempt looked
 * like a fresh IP and the throttles were a no-op. Now delegates to the shared
 * jb_client_ip() (trusted-proxy gate + last hop + validate), the same logic
 * api.php uses.
 */
function admin_api_client_ip(): string
{
    return jb_client_ip();
}

/** Require a valid bearer token; returns the admin row or exits 401. */
function admin_api_require_auth($mysqli): array
{
    $token = admin_auth_extract_token();
    if ($token === '') {
        admin_api_err('Missing bearer token', 401);
    }
    $admin = admin_auth_verify($mysqli, $token);
    if ($admin === null) {
        admin_api_err('Invalid or expired token', 401);
    }
    return $admin;
}

/** Readable one-time password for the reset email (no lookalike glyphs). */
function admin_api_temp_password(int $length = 14): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    $max = strlen($alphabet) - 1;
    $out = '';
    for ($i = 0; $i < $length; $i++) {
        $out .= $alphabet[random_int(0, $max)];
    }
    return $out;
}

/** Short, easy-to-type reset code (unambiguous uppercase + digits). */
function admin_api_reset_code(int $length = 8): string
{
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I/O/0/1
    $max = strlen($alphabet) - 1;
    $out = '';
    for ($i = 0; $i < $length; $i++) {
        $out .= $alphabet[random_int(0, $max)];
    }
    return $out;
}

/** Create tbl_admin_password_resets if absent (mirrors migration 005). */
function admin_api_ensure_reset_table($mysqli): void
{
    $mysqli->query(
        "CREATE TABLE IF NOT EXISTS `tbl_admin_password_resets` (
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
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
}

/** COUNT(*) helper — returns int. */
function admin_api_count($mysqli, string $table): int
{
    $res = mysqli_query($mysqli, "SELECT COUNT(*) AS c FROM `$table`");
    if (!$res) return 0;
    $row = mysqli_fetch_assoc($res);
    return intval($row['c'] ?? 0);
}

// ------------------------------------------------------------------
// Actions
// ------------------------------------------------------------------

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Tolerate clients that pass the action in the request body ({"action": ...}
// JSON or a form field) instead of the query string. Without this, a login
// POST that omits ?action=login falls through to the bearer-token gate below
// and wrongly answers 401 "Missing bearer token" — login must never need one.
if ($action === '') {
    if (isset($_POST['action'])) {
        $action = trim((string)$_POST['action']);
    } elseif ($method !== 'GET' && $method !== 'HEAD') {
        $peek = json_decode(admin_api_raw_body(), true);
        if (is_array($peek) && isset($peek['action']) && is_string($peek['action'])) {
            $action = trim($peek['action']);
        }
    }
}

// ---- Health (unauthenticated, for the dashboard "system" strip) ----
if ($action === 'health') {
    $db = (isset($mysqli) && $mysqli) ? ($mysqli->ping() ? 'connected' : 'disconnected') : 'disconnected';
    admin_api_ok([
        'status' => 'ok',
        'database' => $db,
        'php_version' => phpversion(),
        'server_time' => time(),
        'timezone' => date_default_timezone_get(),
    ]);
}

// ---- Login ----
if ($action === 'login') {
    if ($method !== 'POST') admin_api_err('Method not allowed', 405);

    $body = admin_api_body();
    $username = trim((string)($body['username'] ?? ''));
    $password = (string)($body['password'] ?? '');
    $ip = admin_api_client_ip();

    if ($username === '' || $password === '') {
        admin_api_err('Username and password are required', 422);
    }

    // Two tiers: per username+IP (5 *failures* / 15min) and per IP (20 attempts / 15min).
    $userKey = 'user:' . md5(strtolower($username) . '|' . $ip);
    $ipKey = 'ip:' . $ip;
    if (!admin_auth_rate_check($userKey, 5, 900)) {
        admin_api_err('Too many failed attempts for this account. Try again in 15 minutes.', 429);
    }
    if (!admin_auth_rate_check($ipKey, 20, 900)) {
        admin_api_err('Too many login attempts from this network. Try again later.', 429);
    }
    admin_auth_rate_hit($ipKey, 900); // every attempt counts against the IP tier

    $stmt = $mysqli->prepare("SELECT id, username, password, email, image FROM tbl_admin WHERE username = ? LIMIT 1");
    if (!$stmt) admin_api_err('Internal server error', 500);
    $stmt->bind_param('s', $username);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    // verify_password() handles bcrypt + legacy MD5 with silent upgrade.
    if (!$row) {
        admin_auth_rate_hit($userKey, 900); // failures burn the per-user budget
        admin_api_err('Invalid username or password', 401);
    }
    $check = verify_password($password, $row['password']);
    if (!$check['ok']) {
        admin_auth_rate_hit($userKey, 900);
        admin_api_err('Invalid username or password', 401);
    }
    if ($check['needs_upgrade']) {
        $upd = $mysqli->prepare("UPDATE tbl_admin SET password = ? WHERE id = ?");
        if ($upd) {
            $hash = $check['upgraded_hash'];
            $uid = intval($row['id']);
            $upd->bind_param('si', $hash, $uid);
            $upd->execute();
            $upd->close();
        }
    }

    $issued = admin_auth_issue($mysqli, $row['id']);
    if ($issued === null) {
        admin_api_err('Could not create session token', 500);
    }

    admin_api_ok([
        'token' => $issued['token'],
        'expires_at' => $issued['expires_at'],
        'admin' => [
            'id' => intval($row['id']),
            'username' => $row['username'],
            'email' => $row['email'],
            'image' => $row['image'],
        ],
    ]);
}

// ---- Logout ----
if ($action === 'logout') {
    if ($method !== 'POST') admin_api_err('Method not allowed', 405);
    $token = admin_auth_extract_token();
    if ($token === '') admin_api_err('Missing bearer token', 401);
    $revoked = admin_auth_revoke($mysqli, $token);
    admin_api_ok(['revoked' => $revoked]);
}

// ---- Forgot password (unauthenticated, rate limited) ----
// Step 1 of 2: email a short reset CODE. Does NOT change the password and does
// NOT revoke sessions — so an unauthenticated attacker can no longer lock an
// admin out of the panel by spamming this endpoint. The password only changes
// in step 2 (reset_password), after the real code is presented.
//
// Response is deliberately generic (always {sent:true}) and never echoes the
// email, so it cannot be used to enumerate admin accounts or leak the recovery
// address. The CLI tool (reset_admin_password.php) remains the fallback when
// email is unusable.
if ($action === 'forgot_password') {
    if ($method !== 'POST') admin_api_err('Method not allowed', 405);

    $body = admin_api_body();
    $identifier = trim((string)($body['identifier'] ?? ''));
    if ($identifier === '') admin_api_err('Enter your username or email', 422);

    // 5 per account+IP and 10 per IP per hour, same style as login.
    $ip = admin_api_client_ip();
    $idKey = 'admin_reset:' . md5(strtolower($identifier) . '|' . $ip);
    if (!admin_auth_rate_check($idKey, 5, 3600) || !admin_auth_rate_check('admin_reset_ip:' . $ip, 10, 3600)) {
        admin_api_err('Too many reset requests. Try again later.', 429);
    }
    admin_auth_rate_hit($idKey, 3600);
    admin_auth_rate_hit('admin_reset_ip:' . $ip, 3600);

    $stmt = $mysqli->prepare(
        "SELECT id, username, email FROM tbl_admin WHERE username = ? OR email = ? LIMIT 1"
    );
    if (!$stmt) admin_api_err('Internal server error', 500);
    $stmt->bind_param('ss', $identifier, $identifier);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    // Only send when the account exists AND has an email; otherwise fall through
    // to the same generic success so neither case is distinguishable.
    if ($row && trim((string)$row['email']) !== '') {
        admin_api_ensure_reset_table($mysqli);
        $aid = intval($row['id']);

        // Invalidate any earlier outstanding codes for this admin.
        if ($inv = $mysqli->prepare("UPDATE tbl_admin_password_resets SET used = 1 WHERE admin_id = ? AND used = 0")) {
            $inv->bind_param('i', $aid);
            $inv->execute();
            $inv->close();
        }

        $code = admin_api_reset_code(8);
        $codeHash = hash('sha256', $code);
        $now = time();
        $expires = $now + 1800; // 30 minutes
        if ($ins = $mysqli->prepare(
            "INSERT INTO tbl_admin_password_resets (admin_id, code_hash, expires_at, used, attempts, created_at)
             VALUES (?, ?, ?, 0, 0, ?)"
        )) {
            $ins->bind_param('isii', $aid, $codeHash, $expires, $now);
            $ins->execute();
            $ins->close();
        }
        // Opportunistic cleanup of long-dead rows.
        $mysqli->query("DELETE FROM tbl_admin_password_resets WHERE expires_at < " . ($now - 86400));

        require_once __DIR__ . '/smtp_email.php';
        $appName = defined('APP_NAME') && APP_NAME !== '' ? APP_NAME : 'Jambh Bhakti';
        $subject = $appName . ' — admin password reset code';
        $message = '<div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px">'
            . '<h2 style="margin:0 0 12px">Password reset code</h2>'
            . '<p>A password reset was requested for the <strong>' . htmlspecialchars($appName, ENT_QUOTES, 'UTF-8')
            . '</strong> admin account <strong>' . htmlspecialchars($row['username'], ENT_QUOTES, 'UTF-8') . '</strong>.</p>'
            . '<p>Enter this code in the panel to choose a new password. It expires in 30 minutes:</p>'
            . '<p style="font-size:26px;font-weight:700;letter-spacing:4px;background:#f4f4f5;padding:12px 16px;border-radius:8px;text-align:center">'
            . htmlspecialchars($code, ENT_QUOTES, 'UTF-8') . '</p>'
            . '<p style="color:#71717a;font-size:12px">Your current password still works until you complete the reset. '
            . 'If you did not request this, you can ignore this email.</p>'
            . '</div>';
        // Failure is swallowed: surfacing "send failed" here would re-introduce
        // account enumeration. SMTP errors are logged by send_email().
        @send_email($row['email'], $row['username'], $subject, $message);
    }

    admin_api_ok(['sent' => true]);
}

// Step 2 of 2: consume the code and set a new password. Only here does the
// password change and every session get revoked.
if ($action === 'reset_password') {
    if ($method !== 'POST') admin_api_err('Method not allowed', 405);

    $body = admin_api_body();
    $identifier = trim((string)($body['identifier'] ?? ''));
    $code = strtoupper(trim((string)($body['code'] ?? '')));
    $next = (string)($body['new_password'] ?? '');

    if ($identifier === '' || $code === '') admin_api_err('Enter the code from your email', 422);
    if (strlen($next) < 10) admin_api_err('The new password must be at least 10 characters', 422);

    // Throttle code-guessing per IP, independent of the request step.
    $ip = admin_api_client_ip();
    if (!admin_auth_rate_check('admin_reset_confirm_ip:' . $ip, 20, 3600)) {
        admin_api_err('Too many attempts. Try again later.', 429);
    }
    admin_auth_rate_hit('admin_reset_confirm_ip:' . $ip, 3600);

    $stmt = $mysqli->prepare(
        "SELECT id, username FROM tbl_admin WHERE username = ? OR email = ? LIMIT 1"
    );
    if (!$stmt) admin_api_err('Internal server error', 500);
    $stmt->bind_param('ss', $identifier, $identifier);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    // Generic error — do not reveal whether the account or the code was wrong.
    if (!$row) admin_api_err('Invalid or expired code', 422);
    $aid = intval($row['id']);

    admin_api_ensure_reset_table($mysqli);
    $now = time();
    $sel = $mysqli->prepare(
        "SELECT id, code_hash, attempts FROM tbl_admin_password_resets
         WHERE admin_id = ? AND used = 0 AND expires_at >= ?
         ORDER BY id DESC LIMIT 1"
    );
    if (!$sel) admin_api_err('Internal server error', 500);
    $sel->bind_param('ii', $aid, $now);
    $sel->execute();
    $reset = $sel->get_result()->fetch_assoc();
    $sel->close();
    if (!$reset) admin_api_err('Invalid or expired code', 422);

    // Cap guesses per issued code, then burn it.
    $rid = intval($reset['id']);
    if (intval($reset['attempts']) >= 5) {
        if ($b = $mysqli->prepare("UPDATE tbl_admin_password_resets SET used = 1 WHERE id = ?")) {
            $b->bind_param('i', $rid); $b->execute(); $b->close();
        }
        admin_api_err('Invalid or expired code', 422);
    }

    if (!hash_equals((string)$reset['code_hash'], hash('sha256', $code))) {
        if ($a = $mysqli->prepare("UPDATE tbl_admin_password_resets SET attempts = attempts + 1 WHERE id = ?")) {
            $a->bind_param('i', $rid); $a->execute(); $a->close();
        }
        admin_api_err('Invalid or expired code', 422);
    }

    // Correct code → set password, burn the code, revoke every session.
    $hash = hash_password($next);
    if ($upd = $mysqli->prepare("UPDATE tbl_admin SET password = ? WHERE id = ?")) {
        $upd->bind_param('si', $hash, $aid);
        $upd->execute();
        $upd->close();
    }
    if ($burn = $mysqli->prepare("UPDATE tbl_admin_password_resets SET used = 1 WHERE id = ?")) {
        $burn->bind_param('i', $rid); $burn->execute(); $burn->close();
    }
    admin_auth_ensure_table($mysqli);
    if ($rev = $mysqli->prepare("UPDATE tbl_admin_tokens SET revoked = 1 WHERE admin_id = ? AND revoked = 0")) {
        $rev->bind_param('i', $aid);
        $rev->execute();
        $rev->close();
    }

    admin_api_ok(['reset' => true]);
}

// ---- Authenticated endpoints below ----
$admin = admin_api_require_auth($mysqli);
$GLOBALS['admin_api_admin_id'] = intval($admin['id'] ?? 0); // used by push send log

// ---- Change own password ----
// Available to any signed-in admin; keeps the caller's token and revokes
// every other session, so a leaked cookie dies with the old password.
if ($action === 'change_password') {
    if ($method !== 'POST') admin_api_err('Method not allowed', 405);

    $body = admin_api_body();
    $current = (string)($body['current_password'] ?? '');
    $next = (string)($body['new_password'] ?? '');

    if ($current === '') admin_api_err('Enter your current password', 422);
    if (strlen($next) < 10) admin_api_err('The new password must be at least 10 characters', 422);
    if ($next === $current) admin_api_err('Choose a password different from the current one', 422);

    $adminId = intval($admin['id']);
    $stmt = $mysqli->prepare("SELECT password FROM tbl_admin WHERE id = ? LIMIT 1");
    if (!$stmt) admin_api_err('Internal server error', 500);
    $stmt->bind_param('i', $adminId);
    $stmt->execute();
    $stored = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$stored) admin_api_err('Account not found', 404);

    $check = verify_password($current, (string)$stored['password']);
    if (!$check['ok']) admin_api_err('Your current password is incorrect', 422);

    $hash = hash_password($next);
    $upd = $mysqli->prepare("UPDATE tbl_admin SET password = ? WHERE id = ?");
    if (!$upd) admin_api_err('Internal server error', 500);
    $upd->bind_param('si', $hash, $adminId);
    $upd->execute();
    $upd->close();

    $keep = hash('sha256', admin_auth_extract_token());
    admin_auth_ensure_table($mysqli);
    $rev = $mysqli->prepare(
        "UPDATE tbl_admin_tokens SET revoked = 1 WHERE admin_id = ? AND token_hash <> ? AND revoked = 0"
    );
    if ($rev) {
        $rev->bind_param('is', $adminId, $keep);
        $rev->execute();
        $rev->close();
    }

    admin_api_ok(['changed' => true, 'other_sessions_revoked' => true]);
}

// ---- Push composer (Phase F — settings, history, manual send) ----
if (admin_api_push_action($mysqli, $action, $method)) {
    exit; // handled (admin_api_push_action echoes and exits on its own paths)
}

// ---- App settings + SMTP (Phase E — replaces settings.php handlers) ----
if (admin_api_settings_action($mysqli, $action, $method)) {
    exit; // handled (admin_api_settings_action echoes and exits on its own paths)
}

// ---- Content CRUD (lists + writes, see includes/admin_content.php) ----
if (admin_api_content_action($mysqli, $action, $method)) {
    exit; // handled (admin_api_content_action echoes and exits on its own paths)
}

// ---- Me ----
if ($action === 'me') {
    admin_api_ok(['admin' => $admin]);
}

// ---- Dashboard ----
if ($action === 'dashboard') {
    if ($method !== 'GET') admin_api_err('Method not allowed', 405);

    // 1. Counts
    $counts = [
        'categories' => admin_api_count($mysqli, 'tbl_category'),
        'artists' => admin_api_count($mysqli, 'tbl_artist'),
        'songs' => admin_api_count($mysqli, 'tbl_mp3'),
        'albums' => admin_api_count($mysqli, 'tbl_album'),
        'playlists' => admin_api_count($mysqli, 'tbl_playlist'),
        'banners' => admin_api_count($mysqli, 'tbl_banner'),
        'users' => admin_api_count($mysqli, 'tbl_users'),
        'reports' => admin_api_count($mysqli, 'tbl_reports'),
        'suggestions' => admin_api_count($mysqli, 'tbl_song_suggest'),
    ];

    // 2. Registration series — last 12 months, single grouped query.
    $series = [];
    $cutoff = strtotime('-11 months', strtotime(date('Y-m-01')));
    $sql = "SELECT DATE_FORMAT(FROM_UNIXTIME(CAST(registered_on AS UNSIGNED)), '%Y-%m') AS ym,
                   COUNT(*) AS c
            FROM tbl_users
            WHERE id <> 0
              AND registered_on REGEXP '^[0-9]+$'
              AND CAST(registered_on AS UNSIGNED) >= " . intval($cutoff) . "
            GROUP BY ym";
    $byMonth = [];
    if ($res = mysqli_query($mysqli, $sql)) {
        while ($r = mysqli_fetch_assoc($res)) {
            $byMonth[$r['ym']] = intval($r['c']);
        }
    }
    for ($i = 11; $i >= 0; $i--) {
        $ts = strtotime(date('Y-m-01', strtotime("-$i months")));
        $key = date('Y-m', $ts);
        $series[] = [
            'month' => date('M Y', $ts),
            'count' => $byMonth[$key] ?? 0,
        ];
    }

    // 3. Top songs by views
    $topSongs = [];
    $res = mysqli_query(
        $mysqli,
        "SELECT id, mp3_title, mp3_thumbnail, total_views, total_download, rate_avg
         FROM tbl_mp3
         ORDER BY CAST(total_views AS UNSIGNED) DESC, id DESC
         LIMIT 10"
    );
    if ($res) {
        while ($r = mysqli_fetch_assoc($res)) {
            $topSongs[] = [
                'id' => intval($r['id']),
                'title' => $r['mp3_title'],
                'thumbnail' => $r['mp3_thumbnail'],
                'views' => intval($r['total_views']),
                'downloads' => intval($r['total_download']),
                'rating' => floatval($r['rate_avg']),
            ];
        }
    }

    // 4. Recent users
    $recentUsers = [];
    $res = mysqli_query(
        $mysqli,
        "SELECT id, name, email, registered_on, status
         FROM tbl_users WHERE id <> 0
         ORDER BY id DESC LIMIT 8"
    );
    if ($res) {
        while ($r = mysqli_fetch_assoc($res)) {
            $recentUsers[] = [
                'id' => intval($r['id']),
                'name' => $r['name'],
                'email' => $r['email'],
                'registered_on' => intval($r['registered_on']),
                'status' => intval($r['status']),
            ];
        }
    }

    // 5. Active users (tbl_active_log, written by checkSignSalt on API calls)
    $activeUsers = 0;
    $activeCutoff = time() - 300;
    $res = mysqli_query($mysqli, "SELECT COUNT(*) AS c FROM tbl_active_log WHERE date_time >= " . $activeCutoff);
    if ($res) {
        $r = mysqli_fetch_assoc($res);
        $activeUsers = intval($r['c'] ?? 0);
    }

    // 6. SMTP configured? (mirrors home.php warning logic)
    $smtpConfigured = false;
    $res = mysqli_query($mysqli, "SELECT * FROM tbl_smtp_settings WHERE id='1'");
    if ($res && ($smtp = mysqli_fetch_assoc($res))) {
        if (($smtp['smtp_type'] ?? '') === 'server') {
            $smtpConfigured = ($smtp['smtp_host'] ?? '') !== '' && ($smtp['smtp_email'] ?? '') !== '';
        } elseif (($smtp['smtp_type'] ?? '') === 'gmail') {
            $smtpConfigured = ($smtp['smtp_ghost'] ?? '') !== '' && ($smtp['smtp_gemail'] ?? '') !== '';
        }
    }

    // 7. System health
    $dbConnected = $mysqli->ping() ? 'connected' : 'disconnected';

    // 8. Daily trends — plays per day (tbl_mp3_views) + distinct listeners per
    //    day (tbl_active_log), one row per day for the last 365 days.
    $playsByDay = [];
    if ($res = mysqli_query(
        $mysqli,
        "SELECT `date`, COALESCE(SUM(CAST(views AS UNSIGNED)), 0) AS c
         FROM tbl_mp3_views
         WHERE `date` >= DATE_SUB(CURDATE(), INTERVAL 364 DAY)
         GROUP BY `date`"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $playsByDay[$r['date']] = intval($r['c']);
        }
    }

    $listenersByDay = [];
    $activeFrom = strtotime('-364 days');
    if ($res = mysqli_query(
        $mysqli,
        "SELECT DATE(FROM_UNIXTIME(CAST(date_time AS UNSIGNED))) AS d,
                COUNT(DISTINCT user_id) AS c
         FROM tbl_active_log
         WHERE date_time REGEXP '^[0-9]+$'
           AND CAST(date_time AS UNSIGNED) >= " . intval($activeFrom) . "
         GROUP BY d"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $listenersByDay[$r['d']] = intval($r['c']);
        }
    }

    $trends = [];
    for ($i = 364; $i >= 0; $i--) {
        $day = date('Y-m-d', strtotime("-$i days"));
        $trends[] = [
            'date' => $day,
            'plays' => $playsByDay[$day] ?? 0,
            'listeners' => $listenersByDay[$day] ?? 0,
        ];
    }

    // 9. Headline stats — 30-day play window vs the previous 30 days, active
    //    catalog share, avg track length, listeners today vs yesterday.
    $plays30 = 0;
    $playsPrev30 = 0;
    $trendCount = count($trends);
    foreach ($trends as $idx => $point) {
        $offset = $trendCount - 1 - $idx; // 0 = today
        if ($offset <= 29) {
            $plays30 += $point['plays'];
        } elseif ($offset <= 59) {
            $playsPrev30 += $point['plays'];
        }
    }

    $totalPlays = 0;
    $playedSongs = 0;
    if ($res = mysqli_query(
        $mysqli,
        "SELECT COALESCE(SUM(CAST(total_views AS UNSIGNED)), 0) AS plays,
                COALESCE(SUM(CASE WHEN CAST(total_views AS UNSIGNED) > 0 THEN 1 ELSE 0 END), 0) AS played
         FROM tbl_mp3"
    )) {
        $r = mysqli_fetch_assoc($res);
        $totalPlays = intval($r['plays']);
        $playedSongs = intval($r['played']);
    }

    $listenersToday = 0;
    $listenersYesterday = 0;
    if ($res = mysqli_query(
        $mysqli,
        "SELECT COUNT(DISTINCT CASE WHEN CAST(date_time AS UNSIGNED) >= " . (time() - 86400) . "
                    THEN user_id END) AS today,
                COUNT(DISTINCT CASE WHEN CAST(date_time AS UNSIGNED) >= " . (time() - 172800) . "
                      AND CAST(date_time AS UNSIGNED) < " . (time() - 86400) . "
                    THEN user_id END) AS yesterday
         FROM tbl_active_log
         WHERE date_time REGEXP '^[0-9]+$'"
    )) {
        $r = mysqli_fetch_assoc($res);
        $listenersToday = intval($r['today']);
        $listenersYesterday = intval($r['yesterday']);
    }

    // mp3_duration is 'm:ss' (or 'h:mm:ss') — average the parsed seconds.
    $avgSeconds = 0;
    if ($res = mysqli_query($mysqli, "SELECT mp3_duration FROM tbl_mp3")) {
        $totalSec = 0;
        $durCount = 0;
        while ($r = mysqli_fetch_assoc($res)) {
            $raw = trim($r['mp3_duration']);
            if ($raw === '' || strpos($raw, ':') === false) continue;
            $sec = 0;
            foreach (explode(':', $raw) as $part) {
                $sec = $sec * 60 + intval($part);
            }
            if ($sec > 0) {
                $totalSec += $sec;
                $durCount++;
            }
        }
        if ($durCount > 0) {
            $avgSeconds = (int) round($totalSec / $durCount);
        }
    }

    $activeCatalogPct = $counts['songs'] > 0
        ? (int) round($playedSongs * 100 / $counts['songs'])
        : 0;

    // 10. Genre taxonomy — plays + song share per category (donut).
    $genres = [];
    if ($res = mysqli_query(
        $mysqli,
        "SELECT COALESCE(NULLIF(TRIM(c.category_name), ''), 'Uncategorised') AS name,
                COUNT(m.id) AS songs,
                COALESCE(SUM(CAST(m.total_views AS UNSIGNED)), 0) AS plays
         FROM tbl_mp3 m
         LEFT JOIN tbl_category c ON c.cid = m.cat_id
         GROUP BY name
         ORDER BY plays DESC, songs DESC"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $genres[] = [
                'name' => $r['name'],
                'songs' => intval($r['songs']),
                'plays' => intval($r['plays']),
            ];
        }
    }

    // 11. Top performing tracks this week — plays in the last 7 days vs the
    //     7 days before that (week-over-week delta is computed client-side).
    $weekFrom = date('Y-m-d', strtotime('-6 days'));
    $prevFrom = date('Y-m-d', strtotime('-13 days'));
    $topWeek = [];
    if ($res = mysqli_query(
        $mysqli,
        "SELECT m.id, m.mp3_title, m.mp3_thumbnail,
                COALESCE(SUM(CASE WHEN v.`date` >= '" . $weekFrom . "'
                            THEN CAST(v.views AS UNSIGNED) ELSE 0 END), 0) AS plays,
                COALESCE(SUM(CASE WHEN v.`date` >= '" . $prevFrom . "' AND v.`date` < '" . $weekFrom . "'
                            THEN CAST(v.views AS UNSIGNED) ELSE 0 END), 0) AS prev
         FROM tbl_mp3 m
         LEFT JOIN tbl_mp3_views v ON v.mp3_id = m.id
         GROUP BY m.id, m.mp3_title, m.mp3_thumbnail
         ORDER BY plays DESC, CAST(m.total_views AS UNSIGNED) DESC, m.id DESC
         LIMIT 6"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $topWeek[] = [
                'id' => intval($r['id']),
                'title' => $r['mp3_title'],
                'thumbnail' => $r['mp3_thumbnail'],
                'plays' => intval($r['plays']),
                'prev' => intval($r['prev']),
            ];
        }
    }

    // 12. System & community feed — actionable moderation items first, then
    //     push dispatches and new listener signups (reports/suggestions have
    //     no timestamp in the schema, so they lead the list).
    $trunc = function ($text, $len = 90) {
        $clean = trim(preg_replace('/\s+/', ' ', strip_tags((string) $text)));
        if ($clean === '') return '';
        return mb_strlen($clean) > $len ? mb_substr($clean, 0, $len - 1) . '…' : $clean;
    };

    $feed = [];

    if ($res = mysqli_query(
        $mysqli,
        "SELECT s.id, s.song_title, s.message, COALESCE(u.name, '') AS user_name
         FROM tbl_song_suggest s
         LEFT JOIN tbl_users u ON u.id = s.user_id
         ORDER BY s.id DESC LIMIT 3"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $who = $r['user_name'] !== '' ? $r['user_name'] : 'A listener';
            $detail = $who;
            $msg = $trunc($r['message'], 80);
            if ($msg !== '') $detail .= ' — ' . $msg;
            $feed[] = [
                'key' => 's' . $r['id'],
                'type' => 'suggestion',
                'target_id' => intval($r['id']),
                'title' => 'Song request: ' . $trunc($r['song_title'], 60),
                'detail' => $detail,
                'time' => 0,
                'href' => '/community',
            ];
        }
    }

    if ($res = mysqli_query(
        $mysqli,
        "SELECT rp.id, rp.report, COALESCE(m.mp3_title, 'Unknown song') AS mp3_title,
                COALESCE(u.name, '') AS user_name
         FROM tbl_reports rp
         LEFT JOIN tbl_mp3 m ON m.id = rp.song_id
         LEFT JOIN tbl_users u ON u.id = rp.user_id
         ORDER BY rp.id DESC LIMIT 3"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $who = $r['user_name'] !== '' ? $r['user_name'] : 'A listener';
            $detail = $who;
            $reason = $trunc($r['report'], 80);
            if ($reason !== '') $detail .= ' — ' . $reason;
            $feed[] = [
                'key' => 'r' . $r['id'],
                'type' => 'report',
                'target_id' => intval($r['id']),
                'title' => 'Report on ' . $trunc($r['mp3_title'], 60),
                'detail' => $detail,
                'time' => 0,
                'href' => '/community',
            ];
        }
    }

    if ($res = mysqli_query(
        $mysqli,
        "SELECT id, title, recipients, status, sent_at
         FROM tbl_notifications_log
         ORDER BY id DESC LIMIT 3"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $feed[] = [
                'key' => 'p' . $r['id'],
                'type' => 'push',
                'target_id' => 0,
                'title' => 'Push dispatched: ' . $trunc($r['title'], 60),
                'detail' => intval($r['recipients']) . ' recipients · ' . $r['status'],
                'time' => intval($r['sent_at']),
                'href' => '/push',
            ];
        }
    }

    if ($res = mysqli_query(
        $mysqli,
        "SELECT id, name, registered_on
         FROM tbl_users WHERE id <> 0
         ORDER BY id DESC LIMIT 2"
    )) {
        while ($r = mysqli_fetch_assoc($res)) {
            $feed[] = [
                'key' => 'u' . $r['id'],
                'type' => 'user',
                'target_id' => 0,
                'title' => 'New listener: ' . $trunc($r['name'], 60),
                'detail' => 'Registered account',
                'time' => intval($r['registered_on']),
                'href' => '/users',
            ];
        }
    }

    admin_api_ok([
        'counts' => $counts,
        'registrations' => $series,
        'top_songs' => $topSongs,
        'recent_users' => $recentUsers,
        'moderation' => [
            'reports' => $counts['reports'],
            'suggestions' => $counts['suggestions'],
        ],
        'active_users' => $activeUsers,
        'stats' => [
            'total_plays' => $totalPlays,
            'plays_today' => $trendCount > 0 ? $trends[$trendCount - 1]['plays'] : 0,
            'plays_30d' => $plays30,
            'plays_prev_30d' => $playsPrev30,
            'listeners_today' => $listenersToday,
            'listeners_yesterday' => $listenersYesterday,
            'avg_track_seconds' => $avgSeconds,
            'active_catalog_pct' => $activeCatalogPct,
        ],
        'trends' => $trends,
        'genres' => $genres,
        'top_week' => $topWeek,
        'feed' => $feed,
        'system' => [
            'database' => $dbConnected,
            'php_version' => phpversion(),
            'smtp_configured' => $smtpConfigured,
            'app_name' => APP_NAME,
            'app_version' => $settings_details['app_version'] ?? '',
            'package_name' => $settings_details['package_name'] ?? '',
        ],
    ]);
}

// ---- Unknown action ----
admin_api_err('Unknown action: ' . $action, 404);
