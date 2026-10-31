<?php
/**
 * Admin guard for non-page endpoints (AJAX handlers, CLI utilities).
 *
 * includes/session_check.php redirects to index.php, which is right for a
 * full page but useless for an XHR caller — it turns a 401 into a 200 with
 * an HTML login page. These helpers fail closed with the right status.
 *
 * Usage:
 *   require_once __DIR__ . '/admin_guard.php';
 *   admin_guard_json();   // AJAX: 401 + JSON, or
 *   admin_guard_cli();    // maintenance script: refuse over HTTP entirely
 */

/**
 * Require a logged-in legacy admin session. Answers 401 JSON and exits
 * when the caller is not signed in.
 *
 * Assumes connection.php (which starts the session) has already run.
 */
function admin_guard_json(): void
{
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
    if (empty($_SESSION['admin_name']) || empty($_SESSION['id'])) {
        http_response_code(401);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['status' => 0, 'msg' => 'Unauthorized']);
        exit;
    }
}

/**
 * Refuse to run unless invoked from the command line.
 *
 * Maintenance scripts (seeding, bulk import) are destructive by design and
 * must never be reachable over HTTP, even by an authenticated admin —
 * deploying them into the webroot would otherwise hand anyone a DB reset.
 */
function admin_guard_cli(): void
{
    if (PHP_SAPI !== 'cli') {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo "Not found\n";
        exit;
    }
}

/**
 * CSRF token for the legacy session-based admin panel.
 * Generated once per session; compared with hash_equals().
 */
function admin_csrf_token(): string
{
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/** Hidden input carrying the CSRF token — drop inside every admin <form>. */
function admin_csrf_field(): string
{
    return '<input type="hidden" name="csrf_token" value="'
        . htmlspecialchars(admin_csrf_token(), ENT_QUOTES, 'UTF-8') . '" />';
}

/**
 * Validate the CSRF token on a state-changing admin request.
 * $json picks the failure shape: JSON 403 for XHR, plain 403 for a form post.
 */
function admin_csrf_check(bool $json = false): void
{
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }
    $sent = $_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $known = $_SESSION['csrf_token'] ?? '';
    if ($known === '' || !is_string($sent) || !hash_equals($known, $sent)) {
        http_response_code(403);
        if ($json) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['status' => 0, 'msg' => 'Invalid or missing CSRF token']);
        } else {
            header('Content-Type: text/plain; charset=utf-8');
            echo "Invalid or missing CSRF token\n";
        }
        exit;
    }
}
