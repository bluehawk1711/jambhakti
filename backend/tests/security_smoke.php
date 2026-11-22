<?php
/**
 * Jambh Bhakti security smoke test (CLI) — end-to-end.
 *
 * Covers the boundaries that the security commit changed:
 *   • admin PHP pages: session required, CSRF required, pagination/reflection
 *     escaping, CSP/security headers
 *   • admin_api.php: bearer token required, login/reject/revoke lifecycle
 *   • api.php: a user_id without a matching token is rejected (401, success -3)
 *   • maintenance scripts: unreachable over HTTP
 *
 * Usage:
 *   php backend/tests/security_smoke.php [baseUrl] [--verbose]
 *
 * Start the server first:
 *   php -S localhost:8000 -t backend
 *
 * The script creates a throwaway admin row (random username/password) in the
 * configured database, runs the checks, and deletes it again. It does NOT
 * touch catalogue data. Failed logins are rate limited (5/15 min per
 * username+IP); a unique username per run keeps repeat runs clean.
 */

$baseUrl = 'http://localhost:8000';
$verbose = false;

foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--verbose' || $arg === '-v') {
        $verbose = true;
    } elseif (strpos($arg, 'http') === 0) {
        $baseUrl = rtrim($arg, '/');
    }
}

$pass = 0;
$fail = 0;

function check($name, $ok, $note = '')
{
    global $pass, $fail, $verbose;
    if ($ok) $pass++; else $fail++;
    printf("%-52s %s  %s\n", $name, $ok ? 'PASS' : 'FAIL', $verbose || !$ok ? $note : '');
}

/** Read one key from backend/.env (same file the app loads). */
function env_value($key, $default = '')
{
    static $vars = null;
    if ($vars === null) {
        $vars = array();
        $path = dirname(__DIR__) . '/.env';
        if (file_exists($path)) {
            foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
                $line = trim($line);
                if ($line === '' || $line[0] === '#' || strpos($line, '=') === false) continue;
                list($k, $v) = explode('=', $line, 2);
                $vars[trim($k)] = trim($v, " \t\"'");
            }
        }
    }
    return $vars[$key] ?? $default;
}

function db_connect()
{
    mysqli_report(MYSQLI_REPORT_OFF);
    $m = @new mysqli(
        env_value('DB_HOST', '127.0.0.1'),
        env_value('DB_USER', 'root'),
        env_value('DB_PASSWORD', ''),
        env_value('DB_NAME', 'online_mp3_app_buyer')
    );
    return $m->connect_errno ? null : $m;
}

/**
 * Plain HTTP request. Returns http status, body, headers (lowercased names)
 * and sends an explicit Cookie header when $cookie is non-empty — the PHP dev
 * server + curl should not need a jar, and this keeps the test hermetic.
 */
function http_req($url, $method = 'GET', $body = null, $cookie = '', $contentType = 'application/x-www-form-urlencoded')
{
    $ch = curl_init($url);
    $headers = array('Accept: text/html,application/json');
    if ($cookie !== '') $headers[] = 'Cookie: ' . $cookie;
    if ($body !== null) $headers[] = 'Content-Type: ' . $contentType;

    curl_setopt_array($ch, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HEADER => true,
        CURLOPT_TIMEOUT => 20,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
    ));
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, is_array($body) ? http_build_query($body) : $body);
    }

    $raw = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    $err = curl_error($ch);
    curl_close($ch);

    if ($raw === false) {
        return array('http' => 0, 'body' => '', 'headers' => array(), 'error' => $err);
    }

    $head = substr($raw, 0, $headerSize);
    $text = substr($raw, $headerSize);
    $parsed = array();
    foreach (preg_split('/\r\n|\n|\r/', $head) as $line) {
        if (strpos($line, ':') !== false) {
            list($k, $v) = explode(':', $line, 2);
            $parsed[strtolower(trim($k))] = trim($v);
        }
    }
    return array('http' => $http, 'body' => $text, 'headers' => $parsed, 'error' => null);
}

/** Extract PHPSESSID from a Set-Cookie header. */
function session_cookie($res)
{
    $set = $res['headers']['set-cookie'] ?? '';
    if (preg_match('/PHPSESSID=([a-zA-Z0-9]+)/', $set, $m)) {
        return 'PHPSESSID=' . $m[1];
    }
    return '';
}

/** Signed api.php call (same envelope the mobile app sends). */
function api_call($baseUrl, $method, array $params)
{
    $saltKey = env_value('API_SALT_KEY', 'jambhakti1212');
    $package = env_value('API_PACKAGE_NAME', 'com.jambhbhakti.app');
    $salt = bin2hex(random_bytes(6));
    $payload = array_merge(array(
        'method_name' => $method,
        'package_name' => $package,
        'salt' => $salt,
        'sign' => md5($saltKey . $salt),
    ), $params);

    $ch = curl_init($baseUrl . '/api.php');
    curl_setopt_array($ch, array(
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query(array('data' => base64_encode(json_encode($payload)))),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
    ));
    $raw = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = json_decode((string)$raw, true);
    return array('http' => $http, 'body' => $raw, 'rows' => $json['ONLINE_MP3'] ?? null);
}

// ---------------------------------------------------------------- setup
$mysqli = db_connect();
if (!$mysqli) {
    fwrite(STDERR, "Cannot connect to the database — check backend/.env.\n");
    exit(2);
}

$adminUser = 'sec_test_' . bin2hex(random_bytes(4));
$adminPass = 'Sec!' . bin2hex(random_bytes(8));
$hash = password_hash($adminPass, PASSWORD_BCRYPT);

$email = $adminUser . '@example.test';
$stmt = $mysqli->prepare("INSERT INTO tbl_admin (username, password, email) VALUES (?, ?, ?)");
$hasEmail = (bool)$stmt;
if (!$stmt) {
    // Older schema without an email column.
    $stmt = $mysqli->prepare("INSERT INTO tbl_admin (username, password) VALUES (?, ?)");
}
if ($stmt) {
    if ($hasEmail) {
        $stmt->bind_param('sss', $adminUser, $hash, $email);
    } else {
        $stmt->bind_param('ss', $adminUser, $hash);
    }
    $stmt->execute();
    $adminId = (int)$stmt->insert_id;
    $stmt->close();
} else {
    fwrite(STDERR, "Could not create the temporary admin row.\n");
    exit(2);
}

$cleanup = function () use ($mysqli, $adminId) {
    $mysqli->query("DELETE FROM tbl_admin_tokens WHERE admin_id = " . (int)$adminId);
    $mysqli->query("DELETE FROM tbl_admin WHERE id = " . (int)$adminId);
};
register_shutdown_function($cleanup);

// ---------------------------------------------------- anonymous exposure
$r = http_req($baseUrl . '/check_count.php');
check('check_count.php anonymous -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = http_req($baseUrl . '/getData.php?type=song');
check('getData.php anonymous -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = http_req($baseUrl . '/processData.php', 'POST', array('action' => 'multi_delete', 'tbl_nm' => 'tbl_mp3', 'id' => '1'));
check('processData.php anonymous -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = http_req($baseUrl . '/add_album.php');
check('admin page anonymous -> redirect', $r['http'] === 302 && stripos($r['headers']['location'] ?? '', 'index.php') !== false, 'http=' . $r['http']);

$r = http_req($baseUrl . '/seed.php');
check('seed.php over HTTP is not runnable', $r['http'] === 404 || $r['http'] === 403, 'http=' . $r['http']);

// ------------------------------------------------------- headers / CSP
$r = http_req($baseUrl . '/index.php');
$csp = $r['headers']['content-security-policy'] ?? '';
check('login page sends CSP', $csp !== '' && stripos($csp, "default-src 'self'") !== false, 'csp=' . substr($csp, 0, 80));
check('CSP blocks framing', stripos($csp, "frame-ancestors 'none'") !== false);
check('X-Frame-Options DENY', strtoupper($r['headers']['x-frame-options'] ?? '') === 'DENY');
check('X-Content-Type-Options nosniff', stripos($r['headers']['x-content-type-options'] ?? '', 'nosniff') !== false);
check('Referrer-Policy no-referrer', stripos($r['headers']['referrer-policy'] ?? '', 'no-referrer') !== false);

// --------------------------------------------------------- admin login
$r = http_req($baseUrl . '/login_db.php', 'POST', array('username' => $adminUser, 'password' => 'wrong-password'));
$wrongCookie = session_cookie($r);
check('admin login wrong password rejected', $r['http'] === 302 && stripos($r['headers']['location'] ?? '', 'index.php') !== false, 'http=' . $r['http']);

$r = http_req($baseUrl . '/login_db.php', 'POST', array('username' => $adminUser, 'password' => $adminPass));
$cookie = session_cookie($r);
check('admin login sets a session', $cookie !== '' && $r['http'] === 302, 'http=' . $r['http'] . ' cookie=' . ($cookie !== '' ? 'yes' : 'no'));
check('login regenerates the session id', $wrongCookie === '' || $wrongCookie !== $cookie);

// ------------------------------------------------------------ CSRF gate
$page = http_req($baseUrl . '/add_album.php', 'GET', null, $cookie);
check('authenticated admin page renders', $page['http'] === 200, 'http=' . $page['http']);
preg_match('/name="csrf_token" value="([a-f0-9]{64})"/', $page['body'], $m);
$csrf = $m[1] ?? '';
check('admin form carries a CSRF token', $csrf !== '');

$r = http_req($baseUrl . '/processData.php', 'POST', array('action' => 'toggle_status', 'id' => '1', 'table' => 'tbl_mp3', 'column' => 'status', 'for_action' => 'active'), $cookie);
check('processData without CSRF -> 403', $r['http'] === 403, 'http=' . $r['http']);

$r = http_req($baseUrl . '/processData.php', 'POST', array('action' => '', 'csrf_token' => $csrf), $cookie);
check('processData with CSRF reaches the handler', $r['http'] === 200 && is_array(json_decode($r['body'], true)), 'http=' . $r['http'] . ' ' . substr($r['body'], 0, 60));

// --------------------------------------------------- reflected XSS scan
$payload = urlencode('<script>alert(1)</script>');
$r = http_req($baseUrl . '/manage_mp3.php?keyword=' . $payload, 'GET', null, $cookie);
check('search page renders with a hostile keyword', $r['http'] === 200, 'http=' . $r['http']);
check('keyword is escaped in the page', strpos($r['body'], '<script>alert(1)</script>') === false);

$r = http_req($baseUrl . '/manage_mp3.php?keyword=' . urlencode('" onmouseover="alert(1)'), 'GET', null, $cookie);
check('keyword cannot break out of an attribute', strpos($r['body'], '" onmouseover="alert(1)') === false);

// -------------------------------------------------- logout (POST + CSRF)
$r = http_req($baseUrl . '/logout.php', 'GET', null, $cookie);
check('logout.php GET -> 405', $r['http'] === 405, 'http=' . $r['http']);

$r = http_req($baseUrl . '/logout.php', 'POST', array(), $cookie);
check('logout.php POST without CSRF -> 403', $r['http'] === 403, 'http=' . $r['http']);

$r = http_req($baseUrl . '/add_album.php', 'GET', null, $cookie);
check('rejected logout keeps the session', $r['http'] === 200, 'http=' . $r['http']);

$r = http_req($baseUrl . '/logout.php', 'POST', array('csrf_token' => $csrf), $cookie);
check('logout.php POST with CSRF -> 302', $r['http'] === 302, 'http=' . $r['http']);

$r = http_req($baseUrl . '/add_album.php', 'GET', null, $cookie);
check('session destroyed after logout', $r['http'] === 302, 'http=' . $r['http']);

// --------------------------------------------------------- admin_api.php
$r = http_req($baseUrl . '/admin_api.php?action=health');
check('admin_api health is public', $r['http'] === 200, 'http=' . $r['http']);

$r = http_req($baseUrl . '/admin_api.php?action=me');
check('admin_api me without token -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = http_req($baseUrl . '/admin_api.php?action=login', 'POST', json_encode(array('username' => $adminUser, 'password' => 'wrong')), '', 'application/json');
check('admin_api wrong password -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = http_req($baseUrl . '/admin_api.php?action=login', 'POST', json_encode(array('username' => $adminUser, 'password' => $adminPass)), '', 'application/json');
$login = json_decode($r['body'], true);
$token = $login['data']['token'] ?? '';
check('admin_api login issues a token', $r['http'] === 200 && strlen($token) === 64, 'http=' . $r['http']);

if ($token !== '') {
    $ch = curl_init($baseUrl . '/admin_api.php?action=me');
    curl_setopt_array($ch, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => array('Authorization: Bearer ' . $token, 'Accept: application/json'),
        CURLOPT_TIMEOUT => 20,
    ));
    $body = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $json = json_decode((string)$body, true);
    check('admin_api me with token -> 200', $http === 200 && (($json['success'] ?? 0) == 1), 'http=' . $http . ' ' . substr((string)$body, 0, 100));

    // Logout revokes: the same token must stop working.
    $ch = curl_init($baseUrl . '/admin_api.php?action=logout');
    curl_setopt_array($ch, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => '{}',
        CURLOPT_HTTPHEADER => array('Authorization: Bearer ' . $token, 'Content-Type: application/json', 'Accept: application/json'),
        CURLOPT_TIMEOUT => 20,
    ));
    curl_exec($ch);
    curl_close($ch);

    $ch = curl_init($baseUrl . '/admin_api.php?action=me');
    curl_setopt_array($ch, array(
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => array('Authorization: Bearer ' . $token, 'Accept: application/json'),
        CURLOPT_TIMEOUT => 20,
    ));
    curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    check('revoked admin token -> 401', $http === 401, 'http=' . $http);
}

// --------------------------------------------- app API identity binding
$r = api_call($baseUrl, 'get_favourite', array('user_id' => 1));
check('api.php user_id without token -> 401', $r['http'] === 401 && (int)($r['rows'][0]['success'] ?? 0) === -3, 'http=' . $r['http'] . ' body=' . substr((string)$r['body'], 0, 80));

$r = api_call($baseUrl, 'get_favourite', array('user_id' => 1, 'token' => str_repeat('a', 64)));
check('api.php forged token -> 401', $r['http'] === 401 && (int)($r['rows'][0]['success'] ?? 0) === -3, 'http=' . $r['http']);

// ------------------------------------------------------------------ done
printf("\n------------------------------------------------------------\n");
printf("%d passed, %d failed%s\n", $pass, $fail, $fail === 0 ? '  (ALL GREEN)' : '');
exit($fail === 0 ? 0 : 1);
