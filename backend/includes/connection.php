<?php
error_reporting(0);
ini_set('display_errors', '0');

if (session_status() === PHP_SESSION_NONE) {
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_secure', '1');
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
        // Safe diagnostics: file presence, parsed key NAMES and error cause
        // only - never passwords, usernames or the DB name.
        http_response_code(500);
        echo json_encode(['ONLINE_MP3' => [[
            'success' => -1,
            'msg' => 'Database connection failed',
            'debug' => [
                'env_file' => file_exists(__DIR__ . '/../.env') ? 'htdocs/.env found' : 'htdocs/.env MISSING',
                'env_keys' => array_keys($GLOBALS['APP_ENV'] ?? []),
                'db_host' => DB_HOST,
                'cause' => classifyDbError(mysqli_connect_error()),
            ],
        ]]]);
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
