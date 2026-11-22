<?php
/**
 * CORS Configuration for Jambh Bhakti API
 * 
 * Include this file BEFORE any other includes (before connection.php,
 * before session_start, before any output).
 * 
 * Usage in api.php:
 *   require_once __DIR__ . '/includes/cors.php';  // FIRST line
 *   // ... rest of your code
 */

// ===========================================
// CONFIGURATION
// ===========================================

// Allowed origins (add your admin panel domain, Expo web URL, etc.)
$CORS_ALLOWED_ORIGINS = [
    'http://localhost:8000',          // Local dev admin panel
    'http://localhost:19006',         // Expo web dev server (classic)
    'http://localhost:8081',          // Expo web dev server (Metro)
    'http://127.0.0.1:8081',
    'http://localhost:3000',          // Common React dev port
    'http://127.0.0.1:3000',          // Same dev port reached via loopback IP
    'https://localhost:3000',         // Loopback over https dev servers
    'https://music.jambhbhakti.com',   // Production admin panel
    'https://countdown-rocket-hatred.ngrok-free.dev', // ngrok reserved domain
];

/**
 * Private-LAN dev origins (Expo web on a phone over WiFi).
 *
 * These are regexes, NOT the old '*' glob. The glob expanded to `(.*)`, so
 * 'http://10.*' compiled to ^http://10\.(.*)$ — which matched the DOMAIN
 * http://10.evil-attacker.com, not just the 10.x.x.x subnet. Paired with
 * Access-Control-Allow-Credentials: true that let any attacker-controlled
 * page read authenticated API responses. Anchored to real dotted-quads with
 * an optional port now.
 *
 * Set CORS_ALLOW_LAN_DEV=false in backend/.env for production.
 */
$CORS_LAN_PATTERNS = [
    '#^http://10\.(?:\d{1,3}\.){2}\d{1,3}(?::\d{1,5})?$#',
    '#^http://192\.168\.\d{1,3}\.\d{1,3}(?::\d{1,5})?$#',
    '#^http://172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}(?::\d{1,5})?$#',
];

// cors.php is included BEFORE connection.php (it must run before any output),
// and connection.php is what normally loads env.php — so app_env() did not
// exist here and a function_exists() guard silently pinned this to false,
// making the whole LAN-dev block dead code. Load env.php directly;
// require_once dedupes by realpath, so connection.php's later require_once of
// the same file does not redeclare anything.
require_once __DIR__ . '/env.php';

// Fail CLOSED: compare against 'true', not !== 'false'. An empty value
// (`CORS_ALLOW_LAN_DEV=` in .env) parses to '' — which is not null, so
// app_env()'s default never applies — and '' !== 'false' would have enabled
// private-LAN origins in production with Allow-Credentials: true.
// connection.php:53 uses this same === 'true' shape.
$CORS_ALLOW_LAN_DEV = strtolower(trim(app_env('CORS_ALLOW_LAN_DEV', 'false'))) === 'true';

// CORS settings for API endpoints
$CORS_ALLOW_METHODS = 'GET, POST, OPTIONS';
// ngrok-skip-browser-warning: client header that bypasses ngrok free-tier
// interstitial (ERR_NGROK_6024). Must be allowed for Expo web preflights.
$CORS_ALLOW_HEADERS = 'Content-Type, Authorization, X-Requested-With, X-Base64-Data, ngrok-skip-browser-warning';
$CORS_MAX_AGE = 86400; // 24 hours

// ===========================================
// DYNAMIC ORIGIN VALIDATION
// ===========================================

function cors_get_allowed_origin() {
    global $CORS_ALLOWED_ORIGINS, $CORS_LAN_PATTERNS, $CORS_ALLOW_LAN_DEV;

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

    if (empty($origin)) {
        // No Origin header = same-origin request or non-browser client
        // Mobile apps don't send Origin headers
        return null;
    }

    // Exact match against the allow-list. No globbing: a wildcard entry that
    // expands to `(.*)` cannot distinguish "10.0.0.5" from "10.evil.com".
    if (in_array($origin, $CORS_ALLOWED_ORIGINS, true)) {
        return $origin;
    }

    // Private-LAN dev origins, opt-in via CORS_ALLOW_LAN_DEV.
    if ($CORS_ALLOW_LAN_DEV) {
        foreach ($CORS_LAN_PATTERNS as $pattern) {
            if (preg_match($pattern, $origin)) {
                return $origin;
            }
        }
    }

    return null;
}

// ===========================================
// APPLY CORS HEADERS
// ===========================================

$allowed_origin = cors_get_allowed_origin();

if ($allowed_origin !== null) {
    header('Access-Control-Allow-Origin: ' . $allowed_origin);
    header('Access-Control-Allow-Methods: ' . $CORS_ALLOW_METHODS);
    header('Access-Control-Allow-Headers: ' . $CORS_ALLOW_HEADERS);
    header('Access-Control-Max-Age: ' . $CORS_MAX_AGE);
    header('Access-Control-Allow-Credentials: true');
    
    // Expose custom response headers (for streaming, pagination, etc.)
    header('Access-Control-Expose-Headers: Content-Range, Accept-Ranges, Content-Length, Content-Type');
}

// ===========================================
// HANDLE PREFLIGHT REQUESTS
// ===========================================

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Preflight request -- respond with 204 and no body
    http_response_code(204);
    exit(0);
}
