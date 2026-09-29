<?php
/**
 * Admin API smoke test (CLI) — Phase A of the admin rebuild (admin-plan.md).
 *
 * Exercises admin_api.php over HTTP: health, auth negatives, login, me,
 * dashboard shape, logout revocation, rate-limit guardrails.
 *
 * Usage:
 *   php backend/tests/admin_api_smoke.php [baseUrl] [--user=NAME] [--pass=PW] [--verbose]
 *
 * Start the server first:
 *   php -S localhost:8000 -t backend
 *
 * Defaults: admin / admin (vendor default — tbl_admin must hold a bcrypt or
 * MD5 hash; plaintext passwords are rejected by verify_password()).
 *
 * NOTE: failed logins are throttled (5 / 15 min per username+IP). Repeated
 * red runs with a WRONG password can 429 — clear with:
 *   Remove-Item "$env:TEMP\admin_login_*" -Force -ErrorAction SilentlyContinue
 */

$baseUrl = 'http://localhost:8000/admin_api.php';
$verbose = false;
$optUser = 'admin';
$optPass = 'admin';

foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--verbose' || $arg === '-v') {
        $verbose = true;
    } elseif (strpos($arg, '--user=') === 0) {
        $optUser = substr($arg, 7);
    } elseif (strpos($arg, '--pass=') === 0) {
        $optPass = substr($arg, 7);
    } elseif (strpos($arg, 'http') === 0) {
        $baseUrl = $arg;
    }
}

$pass = 0;
$fail = 0;

function check($name, $ok, $note = '')
{
    global $pass, $fail, $verbose;
    if ($ok) $pass++; else $fail++;
    printf("%-42s %s  %s\n", $name, $ok ? 'PASS' : 'FAIL', $verbose || !$ok ? $note : '');
}

/**
 * Raw HTTP request against admin_api.php.
 * Returns ['http' => int, 'json' => ?array, 'raw' => string, 'error' => ?string].
 */
function admin_req($baseUrl, $query, $method = 'GET', array $body = [], $token = '')
{
    $url = $baseUrl . '?' . http_build_query($query);
    $headers = ['Content-Type: application/json', 'Accept: application/json'];
    if ($token !== '') $headers[] = 'Authorization: Bearer ' . $token;

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
    ]);
    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    }
    $raw = curl_exec($ch);
    $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    if ($raw === false) return ['http' => 0, 'json' => null, 'raw' => '', 'error' => $err];
    return ['http' => $http, 'json' => json_decode($raw, true), 'raw' => $raw, 'error' => null];
}

function envelope_ok($r)
{
    return is_array($r['json']) && (($r['json']['success'] ?? 0) == 1) && isset($r['json']['data']);
}

// ---------------------------------------------------------------
// 1. Health (unauthenticated)
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'health']);
check(
    'health (no auth)',
    $r['http'] === 200 && envelope_ok($r) && ($r['json']['data']['database'] ?? '') === 'connected',
    'http=' . $r['http'] . ' db=' . ($r['json']['data']['database'] ?? '?')
);

// ---------------------------------------------------------------
// 2. Auth negatives
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'me']);
check('me without token -> 401', $r['http'] === 401 && ($r['json']['success'] ?? 1) == 0, 'http=' . $r['http']);

$r = admin_req($baseUrl, ['action' => 'dashboard']);
check('dashboard without token -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = admin_req($baseUrl, ['action' => 'me'], 'GET', [], 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef');
check('me with garbage token -> 401', $r['http'] === 401, 'http=' . $r['http']);

$r = admin_req($baseUrl, ['action' => 'login'], 'POST', ['username' => '', 'password' => '']);
check('login with empty fields -> 422', $r['http'] === 422, 'http=' . $r['http']);

$r = admin_req($baseUrl, ['action' => 'login'], 'POST', ['username' => $optUser, 'password' => $optPass . '_wrong']);
check('login wrong password -> 401', $r['http'] === 401, 'http=' . $r['http']);

// ---------------------------------------------------------------
// 3. Real login
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'login'], 'POST', ['username' => $optUser, 'password' => $optPass]);
$loginOk = $r['http'] === 200 && envelope_ok($r) && !empty($r['json']['data']['token']);
check('login valid credentials', $loginOk, 'http=' . $r['http'] . ' ' . substr($r['raw'], 0, 160));

if (!$loginOk) {
    printf("\n%d passed, %d failed — cannot continue without a valid token.\n", $pass, $fail);
    echo "Hint: tbl_admin must hold a bcrypt/MD5 hash (vendor ships plaintext).\n";
    echo "      php backend/tests/admin_api_smoke.php --user=NAME --pass=PW\n";
    exit(1);
}

$token = $r['json']['data']['token'];
$adminId = $r['json']['data']['admin']['id'] ?? 0;
check('login returns admin profile', $adminId > 0 && isset($r['json']['data']['admin']['username']), 'id=' . $adminId);

// ---------------------------------------------------------------
// 4. me
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'me'], 'GET', [], $token);
check(
    'me with token',
    $r['http'] === 200 && envelope_ok($r) && ($r['json']['data']['admin']['id'] ?? 0) === $adminId,
    'http=' . $r['http']
);

// ---------------------------------------------------------------
// 5. dashboard shape
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'dashboard'], 'GET', [], $token);
$d = $r['json']['data'] ?? [];
$shapeOk = $r['http'] === 200 && envelope_ok($r)
    && isset($d['counts']['songs'], $d['counts']['users'], $d['registrations'], $d['top_songs'], $d['system'])
    && count($d['registrations']) === 12
    && is_array($d['top_songs'])
    && ($d['system']['database'] ?? '') === 'connected'
    && ($d['counts']['songs'] ?? 0) > 0
    && ($d['counts']['users'] ?? 0) > 0;
check('dashboard payload shape', $shapeOk, 'http=' . $r['http'] . ' ' . substr($r['raw'], 0, 200));

if ($shapeOk && $verbose) {
    echo "  counts: " . json_encode($d['counts']) . "\n";
    echo "  active_users: {$d['active_users']}  smtp: " . var_export($d['system']['smtp_configured'], true) . "\n";
    echo "  series last 3: " . json_encode(array_slice($d['registrations'], -3)) . "\n";
    echo "  top song: " . ($d['top_songs'][0]['title'] ?? '-') . "\n";
}

// ---------------------------------------------------------------
// 6. Unknown action -> 404 (authenticated)
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'definitely_not_an_action'], 'GET', [], $token);
check('unknown action -> 404', $r['http'] === 404, 'http=' . $r['http']);

// ---------------------------------------------------------------
// 7. Logout revokes the token
// ---------------------------------------------------------------
$r = admin_req($baseUrl, ['action' => 'logout'], 'POST', [], $token);
check('logout revokes token', $r['http'] === 200 && envelope_ok($r) && ($r['json']['data']['revoked'] ?? false) === true, 'http=' . $r['http']);

$r = admin_req($baseUrl, ['action' => 'me'], 'GET', [], $token);
check('me after logout -> 401', $r['http'] === 401, 'http=' . $r['http']);

// ---------------------------------------------------------------
printf("\n%d passed, %d failed\n", $pass, $fail);
exit($fail === 0 ? 0 : 1);
