<?php
/**
 * Minimal .env loader. Returns key => value map and also exports via
 * putenv() when available (connection.php historically reads getenv()).
 *
 * Tolerates the formats people actually paste in:
 *   - UTF-8 BOM at start of file
 *   - `export KEY=value` prefixes
 *   - surrounding single/double quotes on values
 *   - CRLF line endings
 *   - `# comment` lines (skipped)
 */
function loadEnv(string $path): array {
    $vars = [];
    if (!file_exists($path)) {
        return $vars;
    }
    $raw = (string)file_get_contents($path);
    if (substr($raw, 0, 3) === "\xEF\xBB\xBF") {
        $raw = substr($raw, 3);
    }
    foreach (preg_split('/\r\n|\r|\n/', $raw) as $line) {
        $line = trim($line);
        if ($line === '' || strpos($line, '#') === 0) {
            continue;
        }
        if (strpos($line, '=') === false) {
            continue;
        }
        [$key, $value] = explode('=', $line, 2);
        $key = trim($key);
        if (stripos($key, 'export ') === 0) {
            $key = trim(substr($key, 7));
        }
        $value = trim($value);
        $len = strlen($value);
        if ($len >= 2) {
            $q = $value[0];
            if (($q === '"' || $q === "'") && $value[$len - 1] === $q) {
                $value = substr($value, 1, $len - 2);
            }
        }
        if ($key === '') {
            continue;
        }
        $vars[$key] = $value;
        if (function_exists('putenv')) {
            putenv("$key=$value");
        }
    }
    return $vars;
}

$GLOBALS['APP_ENV'] = loadEnv(__DIR__ . '/../.env');

function app_env(string $key, string $default = ''): string {
    $v = $GLOBALS['APP_ENV'][$key] ?? null;
    if ($v === null) {
        $v = getenv($key);
    }
    return ($v === false || $v === null) ? $default : (string)$v;
}

/**
 * Map a mysqli_connect_error() to a cause that leaks no credentials.
 */
function classifyDbError(string $err): string {
    $e = strtolower($err);
    if ($e === '') {
        return 'empty error - env vars missing or PHP blocked the connection attempt';
    }
    if (strpos($e, 'unknown database') !== false) {
        return 'DB_NAME does not exist on this server';
    }
    if (strpos($e, 'access denied') !== false) {
        return 'DB_USER or DB_PASSWORD rejected';
    }
    if (strpos($e, 'getaddrinfo') !== false || strpos($e, 'name or service not known') !== false
        || strpos($e, 'no such host') !== false || strpos($e, 'nodename nor servname') !== false
        || strpos($e, 'temporary failure in name resolution') !== false) {
        return 'DB_HOST does not resolve - check the hostname spelling';
    }
    if (strpos($e, "can't connect") !== false || strpos($e, 'connection refused') !== false
        || strpos($e, 'refused') !== false || strpos($e, 'timed out') !== false || strpos($e, 'timeout') !== false
        || strpos($e, 'no route to host') !== false || strpos($e, '2002') !== false) {
        return 'DB_HOST unreachable - hostname wrong or using localhost (must be sqlNNN.infinityfree.com)';
    }
    return 'other: ' . substr(preg_replace('/\s+/', ' ', $err), 0, 140);
}
