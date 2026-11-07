<?php
error_reporting(0);
ini_set('display_errors', '0');

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', '1');
    // Secure only when the request is actually HTTPS. Hardcoding 1 made the
    // admin panel unusable over plain http (local XAMPP/PHP dev server): the
    // browser stores the session cookie but never sends it back, so login
    // appeared to succeed and the next page redirected to index.php.
    $jb_is_https = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
        || (int)($_SERVER['SERVER_PORT'] ?? 0) === 443;
    ini_set('session.cookie_secure', $jb_is_https ? '1' : '0');
    ini_set('session.cookie_samesite', 'Strict');
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ob_start();
    session_start();
}

// Security headers
header("Content-Type: text/html;charset=UTF-8");
header("X-Frame-Options: DENY");
header("X-Content-Type-Options: nosniff");
header("X-XSS-Protection: 1; mode=block");
header("Referrer-Policy: no-referrer");
header("Strict-Transport-Security: max-age=31536000; includeSubDomains");
// Content-Security-Policy for the server-rendered admin panel (and harmless on
// JSON responses). The panel ships its JS/CSS locally and uses inline handlers
// from the legacy theme, so 'unsafe-inline' is required for scripts/styles;
// everything else is locked to 'self', which blocks script injection from a
// CDN/attacker origin, plugin content, and framing.
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");
header("Permissions-Policy: camera=(), microphone=(), geolocation=()");

require_once __DIR__ . '/env.php';

if (!defined('DB_HOST')) {
    DEFINE('DB_USER', app_env('DB_USER'));
    DEFINE('DB_PASSWORD', app_env('DB_PASSWORD'));
    DEFINE('DB_HOST', app_env('DB_HOST'));
    DEFINE('DB_NAME', app_env('DB_NAME'));

    // PHP 8.1+ throws mysqli_sql_exception by default, which bypasses the
    // connect_errno check below and fatals with a blank 500. Keep legacy
    // return-false behavior instead.
    mysqli_report(MYSQLI_REPORT_OFF);
    $mysqli = mysqli_connect(DB_HOST, DB_USER, DB_PASSWORD, DB_NAME);

    if ($mysqli === false) {
        // The diagnostics (db_host, parsed .env key names, error cause) are
        // genuinely useful while wiring up a new host, but they hand an
        // anonymous visitor the DB hostname and the shape of the config.
        // Log them server-side; only return them when APP_DEBUG=true.
        error_log(sprintf(
            '[jambhakti] DB connect failed: host=%s env=%s keys=%s cause=%s',
            DB_HOST,
            file_exists(__DIR__ . '/../.env') ? 'found' : 'MISSING',
            implode(',', array_keys($GLOBALS['APP_ENV'] ?? [])),
            classifyDbError(mysqli_connect_error())
        ));

        http_response_code(500);
        $payload = ['success' => -1, 'msg' => 'Database connection failed'];

        if (strtolower(trim(app_env('APP_DEBUG', 'false'))) === 'true') {
            $payload['debug'] = [
                'env_file' => file_exists(__DIR__ . '/../.env') ? 'htdocs/.env found' : 'htdocs/.env MISSING',
                'env_keys' => array_keys($GLOBALS['APP_ENV'] ?? []),
                'db_host' => DB_HOST,
                'cause' => classifyDbError(mysqli_connect_error()),
            ];
        }

        echo json_encode(['ONLINE_MP3' => [$payload]]);
        exit;
    }

    mysqli_query($mysqli, "SET NAMES 'utf8mb4'");

    $setting_qry = "SELECT * FROM tbl_settings WHERE id='1'";
    $setting_result = mysqli_query($mysqli, $setting_qry);
    $settings_details = mysqli_fetch_assoc($setting_result);

    define("ONESIGNAL_APP_ID", $settings_details['onesignal_app_id'] ?? '');
    define("ONESIGNAL_REST_KEY", $settings_details['onesignal_rest_key'] ?? '');
    define("APP_NAME", $settings_details['app_name'] ?? '');
    define("APP_LOGO", $settings_details['app_logo'] ?? '');
    define("API_LATEST_LIMIT", $settings_details['api_latest_limit'] ?? 15);
    define("API_CAT_ORDER_BY", $settings_details['api_cat_order_by'] ?? 'category_name');
    define("API_CAT_POST_ORDER_BY", $settings_details['api_cat_post_order_by'] ?? 'DESC');
}

if (isset($_SESSION['id']) && !defined('PROFILE_IMG')) {
    $stmt = $mysqli->prepare("SELECT image FROM tbl_admin WHERE id = ? LIMIT 1");
    $stmt->bind_param("i", $_SESSION['id']);
    $stmt->execute();
    $result = $stmt->get_result();
    $profile_details = $result->fetch_assoc();
    $stmt->close();
    define("PROFILE_IMG", $profile_details['image'] ?? '');
}
?>
