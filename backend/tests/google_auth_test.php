<?php
/**
 * Unit tests for includes/google_auth.php (CLI, no network, no database).
 *
 * Usage:  php backend/tests/google_auth_test.php
 *
 * A throwaway RSA keypair plays Google: the test mints RS256 ID tokens and
 * hands the matching JWKS to google_verify_id_token() instead of letting it
 * fetch Google's certs, so this runs offline. Every rejection case is a
 * security property — a forged or replayed token must never become a session.
 */

require_once __DIR__ . '/../includes/env.php';
require_once __DIR__ . '/../includes/google_auth.php';

putenv('GOOGLE_CLIENT_IDS=test-client.apps.googleusercontent.com,test-ios.apps.googleusercontent.com');
putenv('GOOGLE_CLIENT_ID=');
$GLOBALS['APP_ENV']['GOOGLE_CLIENT_IDS'] = 'test-client.apps.googleusercontent.com,test-ios.apps.googleusercontent.com';

$pass = 0;
$fail = 0;
$failures = [];

function check(string $label, bool $ok, string $detail = ''): void
{
    global $pass, $fail, $failures;
    printf("%-46s %s%s\n", $label, $ok ? 'PASS' : 'FAIL', $ok || $detail === '' ? '' : '  <- ' . $detail);
    if ($ok) {
        $pass++;
    } else {
        $fail++;
        $failures[] = $label . ($detail === '' ? '' : ': ' . $detail);
    }
}

function b64url(string $raw): string
{
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

/**
 * Windows PHP builds initialise OpenSSL from a config path that often does
 * not exist (C:\Program Files\Common Files\SSL\openssl.cnf), which makes
 * openssl_pkey_new() fail with "configuration file routines::no such file".
 * Point it at whichever config this machine actually has.
 */
$opensslConfig = null;
foreach ([getenv('OPENSSL_CONF') ?: '', 'C:/xampp/php/extras/ssl/openssl.cnf', 'C:/xampp/apache/conf/openssl.cnf', '/etc/ssl/openssl.cnf', '/usr/local/etc/openssl/openssl.cnf'] as $candidate) {
    if ($candidate !== '' && is_file($candidate)) {
        $opensslConfig = $candidate;
        putenv('OPENSSL_CONF=' . $candidate);
        break;
    }
}
$keyOptions = [
    'private_key_bits' => 2048,
    'private_key_type' => OPENSSL_KEYTYPE_RSA,
];
if ($opensslConfig !== null) {
    $keyOptions['config'] = $opensslConfig;
}

$key = openssl_pkey_new($keyOptions);
if ($key === false) {
    fwrite(STDERR, "Cannot create a test RSA key: " . openssl_error_string() . "\n");
    exit(1);
}
openssl_pkey_export($key, $privatePem, null, $opensslConfig !== null ? ['config' => $opensslConfig] : []);
$details = openssl_pkey_get_details($key);
$jwks = ['keys' => [[
    'kty' => 'RSA',
    'alg' => 'RS256',
    'use' => 'sig',
    'kid' => 'test-kid',
    'n'   => b64url($details['rsa']['n']),
    'e'   => b64url($details['rsa']['e']),
]]];
$keyFetcher = function () use ($jwks) {
    return $jwks['keys'];
};

/** Mint a token signed with the test key, overriding any claims. */
function mint(array $overrides = [], string $alg = 'RS256', string $kid = 'test-kid', string $pem = ''): string
{
    global $privatePem;
    $claims = array_merge([
        'iss'            => 'https://accounts.google.com',
        'aud'            => 'test-client.apps.googleusercontent.com',
        'sub'            => '1234567890',
        'email'          => 'Listener@Example.com',
        'email_verified' => true,
        'name'           => 'Google Listener',
        'iat'            => time() - 10,
        'exp'            => time() + 3600,
    ], $overrides);

    $header = b64url(json_encode(['alg' => $alg, 'kid' => $kid, 'typ' => 'JWT']));
    $payload = b64url(json_encode($claims));
    $signingKey = $pem !== '' ? $pem : $privatePem;
    openssl_sign($header . '.' . $payload, $signature, $signingKey, OPENSSL_ALGO_SHA256);

    return $header . '.' . $payload . '.' . b64url($signature);
}

function rejection(string $token, callable $keyFetcher): string
{
    try {
        google_verify_id_token($token, $keyFetcher);
        return '';
    } catch (GoogleAuthError $e) {
        return $e->getMessage();
    }
}

// --------------------------------------------------------------- config
$ids = google_client_ids();
check('client ids parsed from env', count($ids) === 2 && $ids[0] === 'test-client.apps.googleusercontent.com');

// --------------------------------------------------------------- accept
$identity = google_verify_id_token(mint(), $keyFetcher);
check('valid token accepted', $identity['sub'] === '1234567890');
check('email is normalised', $identity['email'] === 'listener@example.com', $identity['email']);
check('name carried through', $identity['name'] === 'Google Listener');
check('audience may be an array', (function () use ($keyFetcher) {
    $id = google_verify_id_token(mint([
        'aud' => ['test-ios.apps.googleusercontent.com'],
    ]), $keyFetcher);
    return $id['sub'] === '1234567890';
})());

// --------------------------------------------------------------- reject
$message = rejection(mint(['aud' => 'someone-else.apps.googleusercontent.com']), $keyFetcher);
check('rejects another app\'s audience', $message !== '', $message);

$message = rejection(mint(['exp' => time() - 3600]), $keyFetcher);
check('rejects expired token', $message !== '', $message);

$message = rejection(mint(['iss' => 'https://evil.example.com']), $keyFetcher);
check('rejects foreign issuer', $message !== '', $message);

$message = rejection(mint(['email_verified' => false]), $keyFetcher);
check('rejects unverified email', $message !== '', $message);

$message = rejection(mint(['email' => '']), $keyFetcher);
check('rejects missing email', $message !== '', $message);

$message = rejection(mint(['sub' => '']), $keyFetcher);
check('rejects missing account id', $message !== '', $message);

$message = rejection(mint([], 'none'), $keyFetcher);
check('rejects alg=none', $message !== '', $message);

$message = rejection(mint([], 'HS256'), $keyFetcher);
check('rejects alg=HS256', $message !== '', $message);

$message = rejection(mint([], 'RS256', 'ghost-key'), $keyFetcher);
check('rejects unknown key id', $message !== '', $message);

// Signed by a different key than the published JWKS key.
$otherKey = openssl_pkey_new($keyOptions);
openssl_pkey_export($otherKey, $otherPem, null, $opensslConfig !== null ? ['config' => $opensslConfig] : []);
$message = rejection(mint([], 'RS256', 'test-kid', $otherPem), $keyFetcher);
check('rejects token signed by another key', $message !== '', $message);

// Payload swapped after signing (classic tamper attempt).
$valid = mint();
$segments = explode('.', $valid);
$forgedPayload = b64url(json_encode([
    'iss'            => 'https://accounts.google.com',
    'aud'            => 'test-client.apps.googleusercontent.com',
    'sub'            => '999',
    'email'          => 'victim@example.com',
    'email_verified' => true,
    'exp'            => time() + 3600,
]));
$message = rejection($segments[0] . '.' . $forgedPayload . '.' . $segments[2], $keyFetcher);
check('rejects tampered payload', $message !== '', $message);

$message = rejection('not-a-jwt', $keyFetcher);
check('rejects malformed token', $message !== '', $message);

// Unconfigured server must refuse even a perfectly valid token.
$GLOBALS['APP_ENV']['GOOGLE_CLIENT_IDS'] = '';
putenv('GOOGLE_CLIENT_IDS=');
$message = rejection(mint(), $keyFetcher);
check('refuses every token when unconfigured', $message !== '', $message);
$GLOBALS['APP_ENV']['GOOGLE_CLIENT_IDS'] = 'test-client.apps.googleusercontent.com,test-ios.apps.googleusercontent.com';
putenv('GOOGLE_CLIENT_IDS=test-client.apps.googleusercontent.com,test-ios.apps.googleusercontent.com');

// --------------------------------------------------------------- summary
echo "\n" . str_repeat('-', 60) . "\n";
printf("%d passed, %d failed  (%s)\n", $pass, $fail, $fail === 0 ? 'ALL GREEN' : 'FAILURES PRESENT');
if ($failures) {
    echo "\nFailures:\n";
    foreach ($failures as $failure) {
        echo '  - ' . $failure . "\n";
    }
}

exit($fail === 0 ? 0 : 1);
