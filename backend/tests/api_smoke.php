<?php
/**
 * Jambh Bhakti API smoke test (CLI).
 *
 * Exercises the live api.php over HTTP with correctly signed payloads and
 * asserts that every endpoint returns the ONLINE_MP3 envelope with no
 * auth/signature/rate-limit error.
 *
 * Usage:
 *   php backend/tests/api_smoke.php [baseUrl] [--verbose]
 *
 * Start the server first:
 *   php -S localhost:8000 -t backend
 *
 * NOTE: api.php rate-limits to 60 requests/minute/IP, so repeated runs inside
 * one minute will fail with "Rate limit exceeded" - that is expected.
 */

$baseUrl = 'http://localhost:8000/api.php';
$verbose = false;

foreach (array_slice($argv, 1) as $arg) {
    if ($arg === '--verbose' || $arg === '-v') {
        $verbose = true;
    } elseif (strpos($arg, 'http') === 0) {
        $baseUrl = $arg;
    }
}

/** Read a key from backend/.env so the test never drifts from config. */
function env_value($key, $default = '')
{
    $envPath = dirname(__DIR__) . '/.env';
    if (file_exists($envPath)) {
        foreach (file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos(ltrim($line), $key . '=') === 0) {
                return trim(explode('=', $line, 2)[1], " \t\"'");
            }
        }
    }
    return $default;
}

// Must match backend/.env API_SALT_KEY. Read, not hardcoded — the literal
// that used to live here drifted from config and is published anyway.
$SALT_KEY = env_value('API_SALT_KEY', 'jambhakti1212');

// Seeded test account (backend/seed.php). user_login mints the session token
// that every user_id-bearing request now has to carry.
$TEST_EMAIL    = getenv('SMOKE_EMAIL')    ?: 'test@example.com';
$TEST_PASSWORD = getenv('SMOKE_PASSWORD') ?: 'password';

/** PHP 7.4 has no array_is_list(); api.php targets 7.4. */
function is_list_array(array $value)
{
    $expected = 0;
    foreach ($value as $key => $unused) {
        if ($key !== $expected++) return false;
    }
    return true;
}

/** Read API_PACKAGE_NAME from backend/.env so the test never drifts from config. */
function get_package_name()
{
    $envPath = dirname(__DIR__) . '/.env';
    if (file_exists($envPath)) {
        foreach (file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos(ltrim($line), 'API_PACKAGE_NAME=') === 0) {
                return trim(explode('=', $line, 2)[1]);
            }
        }
    }
    return 'com.jambhbhakti.app';
}

$PACKAGE_NAME = get_package_name();

/**
 * POST a correctly signed payload and normalise the result.
 * Returns ['ok' => bool, 'http' => int, 'error' => ?string, 'data' => ?array].
 */
function signed_request($baseUrl, $methodName, array $params = [], $packageName = '', $saltKey = 'jambhakti1212')
{
    $salt = bin2hex(random_bytes(8));
    $payload = array_merge([
        'method_name'  => $methodName,
        'salt'         => $salt,
        'sign'         => md5($saltKey . $salt),
        'package_name' => $packageName,
    ], $params);

    $encoded = urlencode(base64_encode(json_encode($payload)));

    $ch = curl_init($baseUrl);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => 'data=' . $encoded,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_HTTPHEADER     => ['Content-Type: application/x-www-form-urlencoded'],
    ]);
    $raw = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if ($raw === false) {
        return ['ok' => false, 'http' => 0, 'error' => $curlError, 'data' => null];
    }

    $decoded = json_decode($raw, true);
    $ok = ($httpCode === 200) && is_array($decoded) && isset($decoded['ONLINE_MP3']);
    $error = null;

    if (!$ok) {
        $error = 'HTTP ' . $httpCode . ' raw=' . substr($raw, 0, 200);
    } elseif (is_array($decoded['ONLINE_MP3']) && isset($decoded['ONLINE_MP3'][0]['success'])) {
        $success = (string) $decoded['ONLINE_MP3'][0]['success'];
        if ($success === '-1' || $success === '-2') {
            $ok = false;
            $error = 'API error: ' . ($decoded['ONLINE_MP3'][0]['msg'] ?? 'unknown');
        }
    }

    return ['ok' => $ok, 'http' => $httpCode, 'error' => $error, 'data' => $decoded];
}

/** Best-effort row count for both array-shaped and object-shaped payloads. */
function count_rows($data)
{
    if (!isset($data['ONLINE_MP3']) || !is_array($data['ONLINE_MP3'])) return 0;
    $inner = $data['ONLINE_MP3'];

    if (is_list_array($inner)) return count($inner);

    $total = 0;
    foreach ($inner as $value) {
        if (is_array($value) && is_list_array($value)) $total += count($value);
    }
    return $total > 0 ? $total : (count($inner) > 0 ? 1 : 0);
}

// ---------------------------------------------------------------
// 1. Health check (unauthenticated GET)
// ---------------------------------------------------------------
$healthCh = curl_init($baseUrl . '?health=1');
curl_setopt_array($healthCh, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
$healthRaw = curl_exec($healthCh);
$healthCode = curl_getinfo($healthCh, CURLINFO_HTTP_CODE);
curl_close($healthCh);

$health = json_decode($healthRaw, true);
$healthOk = $healthCode === 200 && is_array($health) && ($health['status'] ?? '') === 'ok';

// php_version is deliberately no longer returned by ?health — it told an
// attacker which interpreter CVEs to try and no client consumed it.
printf("%-26s %s  status=%s db=%s\n",
    'health',
    $healthOk ? 'PASS' : 'FAIL',
    $health['status'] ?? '?',
    $health['database'] ?? '?'
);

// ---------------------------------------------------------------
// 1b. Sign in — every request carrying a user_id needs a session token now.
// ---------------------------------------------------------------
$login = signed_request($baseUrl, 'user_login', [
    'email'    => $TEST_EMAIL,
    'password' => $TEST_PASSWORD,
    'type'     => 'Normal',
], $PACKAGE_NAME, $SALT_KEY);

$SESSION_TOKEN = '';
$SESSION_USER_ID = 0;
if ($login['ok'] && isset($login['data']['ONLINE_MP3'][0])) {
    $row = $login['data']['ONLINE_MP3'][0];
    $SESSION_TOKEN   = (string) ($row['token'] ?? '');
    $SESSION_USER_ID = (int) ($row['user_id'] ?? 0);
}

if ($SESSION_TOKEN === '') {
    printf("%-26s %s\n", 'login', 'FAIL  <- could not obtain a session token for ' . $TEST_EMAIL);
    echo "\nRun `php backend/seed.php --users-only` first, or set SMOKE_EMAIL / SMOKE_PASSWORD.\n";
    exit(1);
}
printf("%-26s PASS  user_id=%d token=%s…\n", 'login', $SESSION_USER_ID, substr($SESSION_TOKEN, 0, 8));

// Discover real song ids rather than hardcoding them. The get_recent_songs
// fixture used to pass a fixed '13,14,15' that stopped matching anything once
// the seed changed — a green feature showing up as a red test.
$REAL_SONG_IDS = '';
$probe = signed_request($baseUrl, 'all_songs',
    ['user_id' => $SESSION_USER_ID, 'token' => $SESSION_TOKEN, 'page' => 1],
    $PACKAGE_NAME, $SALT_KEY);
if ($probe['ok'] && isset($probe['data']['ONLINE_MP3']) && is_array($probe['data']['ONLINE_MP3'])) {
    $ids = [];
    foreach ($probe['data']['ONLINE_MP3'] as $s) {
        if (isset($s['id'])) $ids[] = (int) $s['id'];
        if (count($ids) >= 3) break;
    }
    $REAL_SONG_IDS = implode(',', $ids);
}

// ---------------------------------------------------------------
// 2. Signed endpoints
// ---------------------------------------------------------------
$tests = [
    // method_name          params                                                 expectRows
    ['home',               ['user_id' => 1],                                        true],
    ['home_new',           ['user_id' => 1],                                        true],
    ['all_songs',          ['user_id' => 1, 'page' => 1],                            true],
    ['latest',             ['user_id' => 1, 'page' => 1],                            true],
    ['cat_list',           ['page' => 1],                                           true],
    ['cat_songs',          ['user_id' => 1, 'cat_id' => 1, 'page' => 1],              true],
    ['recent_artist_list', [],                                                      true],
    ['artist_list',        ['page' => 1],                                           true],
    ['artist_album_list',  ['artist_id' => 2, 'page' => 1],                          false],
    ['artist_name_songs',  ['user_id' => 1, 'artist_name' => 'Arijit Singh', 'page' => 1], false],
    ['album_list',         ['page' => 1],                                           true],
    ['album_songs',        ['user_id' => 1, 'album_id' => 1, 'page' => 1],            false],
    ['banner_songs',       ['user_id' => 1, 'banner_id' => 1, 'page' => 1],           false],
    ['playlist',           ['page' => 1],                                           true],
    ['playlist_songs',     ['user_id' => 1, 'playlist_id' => 1, 'page' => 1],         false],
    ['single_song',        ['user_id' => 1, 'song_id' => 20],                        false],
    ['song_search',        ['user_id' => 1, 'search_text' => 'a', 'search_type' => 'songs', 'page' => 1], false],
    ['song_search',        ['user_id' => 1, 'search_text' => 'a', 'search_type' => 'artist', 'page' => 1], false],
    ['song_search',        ['user_id' => 1, 'search_text' => 'a', 'search_type' => 'album', 'page' => 1], false],
    ['get_favourite_post', ['user_id' => 1, 'page' => 1, 'type' => 'song'],           false],
    ['get_recent_songs',   ['user_id' => 1, 'songs_ids' => '13,14,15', 'page' => 1],   true],
    ['app_details',        [],                                                      true],
    ['save_push_token',    ['user_id' => 1, 'player_id' => 'smoke-test-player-id', 'platform' => 'android'], false],
    ['song_download',      ['song_id' => 20],                                       false],
];

$pass = 0;
$fail = 0;
$failures = [];

foreach ($tests as $test) {
    list($method, $params, $expectRows) = $test;
    // Point every user_id at the account we actually signed in as, and carry
    // its token — checkSignSalt() rejects a user_id with no matching token.
    if (isset($params['user_id'])) {
        $params['user_id'] = $SESSION_USER_ID;
        $params['token']   = $SESSION_TOKEN;
    }
    // Use ids that actually exist in this database (see discovery above).
    if (isset($params['songs_ids']) && $REAL_SONG_IDS !== '') {
        $params['songs_ids'] = $REAL_SONG_IDS;
    }

    $result = signed_request($baseUrl, $method, $params, $PACKAGE_NAME, $SALT_KEY);
    $rows = $result['ok'] ? count_rows($result['data']) : 0;

    $ok = $result['ok'];
    if ($ok && $expectRows && $rows === 0) {
        $ok = false;
        $result['error'] = 'expected at least one row, got 0';
    }

    $label = $method . (isset($params['search_type']) ? ':' . $params['search_type'] : '');
    printf("%-26s %s  http=%d rows=%d%s\n",
        $label,
        $ok ? 'PASS' : 'FAIL',
        $result['http'],
        $rows,
        $result['error'] ? '  <- ' . $result['error'] : ''
    );

    if ($verbose && $result['data']) {
        echo '    ' . substr(json_encode($result['data']), 0, 400) . "\n";
    }

    if ($ok) {
        $pass++;
    } else {
        $fail++;
        $failures[] = $label . ': ' . ($result['error'] ?? 'unknown');
    }
}

// ---------------------------------------------------------------
// 3. Negative tests - the envelope must reject bad auth
// ---------------------------------------------------------------
$badPkg = signed_request($baseUrl, 'home', ['user_id' => 1], 'com.wrong.package', $SALT_KEY);
$badPkgOk = !$badPkg['ok'] && strpos((string) $badPkg['error'], 'Invalid package name') !== false;
printf("%-26s %s\n", 'reject bad package_name', $badPkgOk ? 'PASS' : 'FAIL');
if ($badPkgOk) { $pass++; } else { $fail++; $failures[] = 'bad package_name was not rejected'; }

$badSign = signed_request($baseUrl, 'home', ['user_id' => 1], $PACKAGE_NAME, 'wrong-salt-key');
$badSignOk = !$badSign['ok'] && strpos((string) $badSign['error'], 'Invalid sign salt') !== false;
printf("%-26s %s\n", 'reject bad sign', $badSignOk ? 'PASS' : 'FAIL');
if ($badSignOk) { $pass++; } else { $fail++; $failures[] = 'bad sign was not rejected'; }

// A correct signature with NO token must be refused. This is the regression
// test for the old behaviour where `user_id` alone was the credential.
$noToken = signed_request($baseUrl, 'get_favourite_post',
    ['user_id' => $SESSION_USER_ID, 'page' => 1, 'type' => 'song'], $PACKAGE_NAME, $SALT_KEY);
$noTokenOk = !$noToken['ok'];
printf("%-26s %s\n", 'reject user_id w/o token', $noTokenOk ? 'PASS' : 'FAIL');
if ($noTokenOk) { $pass++; } else { $fail++; $failures[] = 'user_id without a token was accepted (IDOR)'; }

// A valid token must not grant access to a DIFFERENT user_id.
$otherId = $SESSION_USER_ID + 1;
$crossUser = signed_request($baseUrl, 'get_favourite_post',
    ['user_id' => $otherId, 'token' => $SESSION_TOKEN, 'page' => 1, 'type' => 'song'],
    $PACKAGE_NAME, $SALT_KEY);
$crossUserOk = !$crossUser['ok'];
printf("%-26s %s\n", 'reject token/user mismatch', $crossUserOk ? 'PASS' : 'FAIL');
if ($crossUserOk) { $pass++; } else { $fail++; $failures[] = "token for user $SESSION_USER_ID accessed user $otherId"; }

// A Google ID token we did not get from Google must never mint a session.
// Regression for the removed `type=Google` branches, which trusted the
// client's email and would hand out a token for any address.
$bogusGoogle = signed_request($baseUrl, 'user_google_login',
    ['id_token' => 'not.a.valid-jwt'], $PACKAGE_NAME, $SALT_KEY);
$bogusRow = $bogusGoogle['data']['ONLINE_MP3'][0] ?? [];
$bogusGoogleOk = isset($bogusRow['success'])
    && (string) $bogusRow['success'] === '0'
    && empty($bogusRow['token']);
printf("%-26s %s\n", 'reject bogus Google token', $bogusGoogleOk ? 'PASS' : 'FAIL');
if ($bogusGoogleOk) { $pass++; } else { $fail++; $failures[] = 'user_google_login accepted a bogus id_token'; }

// ---------------------------------------------------------------
// 3b. Password reset — the code flow must never touch the password
// ---------------------------------------------------------------
// Regression tests for the old forgot_pass behaviour, which REPLACED the
// password on an unauthenticated request and emailed it in clear text.

// A) forgot_pass must answer the same way for an unknown address — no
//    "email not found" oracle. A random address keeps the per-email bucket
//    clean; the per-IP bucket is 10/hour, so repeated runs can 429.
$probeEmail = 'no-such-listener-' . bin2hex(random_bytes(4)) . '@example.invalid';
$forgot = signed_request($baseUrl, 'forgot_pass', ['user_email' => $probeEmail], $PACKAGE_NAME, $SALT_KEY);
$forgotRow = $forgot['data']['ONLINE_MP3'][0] ?? [];
$forgotMsg = (string) ($forgotRow['msg'] ?? '');
if ($forgot['http'] === 429) {
    printf("%-26s %s  (rate limited — skipped)\n", 'forgot_pass is generic', 'SKIP');
} else {
    $forgotOk = isset($forgotRow['success'])
        && (string) $forgotRow['success'] === '1'
        && stripos($forgotMsg, 'not found') === false;
    printf("%-26s %s\n", 'forgot_pass is generic', $forgotOk ? 'PASS' : 'FAIL');
    if ($forgotOk) { $pass++; } else { $fail++; $failures[] = 'forgot_pass leaked whether the address exists'; }
}

// B) A wrong code must be rejected.
$badCode = signed_request($baseUrl, 'reset_password', [
    'user_email'   => $TEST_EMAIL,
    'code'         => 'ZZZZZZZZ',
    'new_password' => 'not-the-real-password',
], $PACKAGE_NAME, $SALT_KEY);
$badRow = $badCode['data']['ONLINE_MP3'][0] ?? [];
if ($badCode['http'] === 429) {
    printf("%-26s %s  (rate limited — skipped)\n", 'reset_password rejects bad code', 'SKIP');
} else {
    $badOk = isset($badRow['success']) && (string) $badRow['success'] === '0';
    printf("%-26s %s\n", 'reset_password rejects bad code', $badOk ? 'PASS' : 'FAIL');
    if ($badOk) { $pass++; } else { $fail++; $failures[] = 'reset_password accepted a wrong code'; }
}

// C) The account must still sign in with its ORIGINAL password: neither
//    forgot_pass nor a failed reset may have changed it.
$relogin = signed_request($baseUrl, 'user_login', [
    'email'    => $TEST_EMAIL,
    'password' => $TEST_PASSWORD,
    'type'     => 'Normal',
], $PACKAGE_NAME, $SALT_KEY);
$reloginOk = $relogin['ok'];
printf("%-26s %s\n", 'password unchanged by reset', $reloginOk ? 'PASS' : 'FAIL');
if ($reloginOk) { $pass++; } else { $fail++; $failures[] = 'a failed password reset changed the account password'; }

// ---------------------------------------------------------------
// 4. Unknown method must return a JSON error, not an empty body (bug A18)
// ---------------------------------------------------------------
// KNOWN ISSUE (A18): api.php:2428 falls through to a second checkSignSalt()
// and emits no body, so the client sees a SyntaxError instead of a JSON error.
// Tracked for Phase 1. Until it is fixed this is an EXPECTED FAILURE - flip
// $A18_KNOWN_ISSUE to false once api.php returns a proper error envelope.
$A18_KNOWN_ISSUE = false;

$unknown = signed_request($baseUrl, 'definitely_not_a_method', [], $PACKAGE_NAME, $SALT_KEY);
$unknownOk = $unknown['data'] !== null && isset($unknown['data']['ONLINE_MP3']);

if ($A18_KNOWN_ISSUE) {
    printf("%-26s %s  http=%d  (known issue A18 - expected to fail until Phase 1)\n",
        'unknown method', $unknownOk ? 'PASS' : 'KNOWN-FAIL', $unknown['http']);
} else {
    printf("%-26s %s  http=%d\n", 'unknown method', $unknownOk ? 'PASS' : 'FAIL', $unknown['http']);
    if ($unknownOk) { $pass++; } else { $fail++; $failures[] = 'unknown method returned an empty/invalid body (bug A18)'; }
}

// ---------------------------------------------------------------
// Summary
// ---------------------------------------------------------------
echo "\n" . str_repeat('-', 60) . "\n";
printf("%d passed, %d failed  (%s)\n", $pass, $fail, $fail === 0 ? 'ALL GREEN' : 'FAILURES PRESENT');
if ($failures) {
    echo "\nFailures:\n";
    foreach ($failures as $f) {
        echo '  - ' . $f . "\n";
    }
}

exit($fail === 0 ? 0 : 1);


