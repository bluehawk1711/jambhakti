<?php
/**
 * CORS Configuration for Jambhakti API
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
    'https://admin.jambhakti.com',   // Production admin panel
    'https://countdown-rocket-hatred.ngrok-free.dev', // ngrok reserved domain
    // Private-LAN origins so Expo web on a phone/browser over WiFi works in dev.
    // The wildcard becomes (.*) so these match any port on the private ranges.
    'http://10.*',
    'http://192.168.*',
];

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
    global $CORS_ALLOWED_ORIGINS;
    
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    
    if (empty($origin)) {
        // No Origin header = same-origin request or non-browser client
        // Mobile apps don't send Origin headers
        return null;
    }
    
    // Check exact match
    if (in_array($origin, $CORS_ALLOWED_ORIGINS, true)) {
        return $origin;
    }
    
    // Check if origin matches any allowed pattern (e.g., *.jambhakti.com)
    foreach ($CORS_ALLOWED_ORIGINS as $allowed) {
        if (strpos($allowed, '*') !== false) {
            // Convert wildcard to regex: https://*.example.com -> https://(.*)\.example\.com
            $pattern = '#^' . str_replace(['.', '*'], ['\\.', '(.*)'], $allowed) . '$#';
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
