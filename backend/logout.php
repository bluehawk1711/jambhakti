<?php
/**
 * Admin logout.
 *
 * POST + CSRF only. This used to be a GET that destroyed the session, so any
 * third-party page could sign an admin out with an <img src> (or a prefetch /
 * link scanner could do it by accident). Logging out is state-changing and
 * gets the same gate as every other admin mutation.
 *
 * The token comes from includes/admin_guard.php (admin_csrf_check), which also
 * handles starting the session.
 */
require_once __DIR__ . '/includes/admin_guard.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    header('Content-Type: text/plain; charset=utf-8');
    echo "Method Not Allowed\n";
    exit;
}

admin_csrf_check();

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// Drop every session key, then expire the cookie and destroy the store.
$_SESSION = array();

if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params['path'],
        $params['domain'],
        $params['secure'],
        $params['httponly']
    );
}

session_destroy();

header('Location: index.php');
exit;
