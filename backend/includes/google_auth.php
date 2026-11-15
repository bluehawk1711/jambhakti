<?php
/**
 * Google Sign-In — server-side verification of Google ID tokens.
 *
 * WHY THIS EXISTS
 * ---------------
 * user_register/user_login once had `type=Google` branches that trusted the
 * client-supplied email. That let anyone sign in as any listener by typing
 * their address, which is why those branches were deleted. This file is the
 * replacement: the client (RN app via expo-auth-session, website via Google
 * Identity Services) talks to Google and posts the resulting ID token here.
 *
 * We verify the RS256 signature against Google's published JWKS and then check
 * iss / aud / exp / email_verified before any identity claim is trusted. No
 * token, no account — the `email` in the JWT is only believed because Google
 * signed it.
 *
 * No composer dependency: Google's certs are fetched over HTTPS, cached for an
 * hour in the temp dir, and converted JWK -> PEM with openssl.
 */

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_JWKS_TTL = 3600;
/** Clock skew tolerance for exp / nbf, in seconds. */
const GOOGLE_JWT_LEEWAY = 60;

class GoogleAuthError extends RuntimeException
{
}

/**
 * OAuth client IDs allowed to sign users in (one per platform: web, iOS,
 * Android). Configured as a comma-separated GOOGLE_CLIENT_IDS in backend/.env;
 * GOOGLE_CLIENT_ID is accepted as a single-value alias.
 *
 * An empty list means Google sign-in is OFF: the endpoint refuses every token
 * rather than skipping the audience check.
 */
function google_client_ids(): array
{
    $raw = function_exists('app_env') ? app_env('GOOGLE_CLIENT_IDS', '') : '';
    if (trim($raw) === '') {
        $raw = function_exists('app_env') ? app_env('GOOGLE_CLIENT_ID', '') : '';
    }
    $ids = [];
    foreach (explode(',', $raw) as $id) {
        $id = trim($id);
        if ($id !== '') {
            $ids[] = $id;
        }
    }
    return array_values(array_unique($ids));
}

/** base64url decode (JWT segments are unpadded and use -_ instead of +/). */
function google_b64url_decode(string $value): string
{
    $value = strtr($value, '-_', '+/');
    $pad = strlen($value) % 4;
    if ($pad > 0) {
        $value .= str_repeat('=', 4 - $pad);
    }
    $decoded = base64_decode($value, true);
    return $decoded === false ? '' : $decoded;
}

/** DER length prefix. */
function google_der_length(int $length): string
{
    if ($length < 0x80) {
        return chr($length);
    }
    $bytes = ltrim(pack('N', $length), "\x00");
    return chr(0x80 | strlen($bytes)) . $bytes;
}

/** One DER TLV. */
function google_der(int $tag, string $value): string
{
    return chr($tag) . google_der_length(strlen($value)) . $value;
}

/** Positive DER INTEGER (leading zero only when the high bit is set). */
function google_der_integer(string $bytes): string
{
    if ($bytes !== '' && (ord($bytes[0]) & 0x80)) {
        $bytes = "\x00" . $bytes;
    }
    return google_der(0x02, $bytes);
}

/**
 * Convert an RSA JWK ({kty:"RSA", n, e}) into a PEM public key accepted by
 * openssl_verify().
 */
function google_jwk_to_pem(array $jwk): string
{
    $n = google_b64url_decode((string) ($jwk['n'] ?? ''));
    $e = google_b64url_decode((string) ($jwk['e'] ?? ''));
    if ($n === '' || $e === '' || (string) ($jwk['kty'] ?? '') !== 'RSA') {
        throw new GoogleAuthError('Google signing key is malformed.');
    }

    $rsaPublicKey = google_der(0x30, google_der_integer($n) . google_der_integer($e));

    // AlgorithmIdentifier: rsaEncryption (1.2.840.113549.1.1.1), NULL params.
    $algorithm = google_der(
        0x30,
        google_der(0x06, "\x2a\x86\x48\x86\xf7\x0d\x01\x01\x01") . google_der(0x05, '')
    );

    $spki = google_der(0x30, $algorithm . google_der(0x03, "\x00" . $rsaPublicKey));

    return "-----BEGIN PUBLIC KEY-----\n"
        . chunk_split(base64_encode($spki), 64, "\n")
        . "-----END PUBLIC KEY-----\n";
}

/** HTTPS GET with a short timeout. Returns '' on failure. */
function google_http_get(string $url)
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 8,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER     => ['Accept: application/json'],
        ]);
        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($raw !== false && $status === 200) ? (string) $raw : '';
    }

    $context = stream_context_create([
        'http' => ['timeout' => 8, 'header' => "Accept: application/json\r\n"],
        'ssl'  => ['verify_peer' => true, 'verify_peer_name' => true],
    ]);
    $raw = @file_get_contents($url, false, $context);
    return is_string($raw) ? $raw : '';
}

/**
 * Google's current signing keys, cached for an hour.
 *
 * A stale cache is preferred when Google is briefly unreachable: the keys
 * rotate slowly, and failing every app sign-in on one network blip is worse
 * than accepting a key that was valid an hour ago.
 */
function google_jwks(): array
{
    $cacheFile = sys_get_temp_dir() . '/jb_google_jwks.json';
    $cached = null;
    if (is_file($cacheFile)) {
        $cached = json_decode((string) @file_get_contents($cacheFile), true);
    }
    if (is_array($cached) && isset($cached['keys'], $cached['expires_at'])
        && intval($cached['expires_at']) > time() && is_array($cached['keys'])) {
        return $cached['keys'];
    }

    $raw = google_http_get(GOOGLE_JWKS_URL);
    $data = $raw === '' ? null : json_decode($raw, true);

    if (!is_array($data) || !isset($data['keys']) || !is_array($data['keys'])) {
        if (is_array($cached) && isset($cached['keys']) && is_array($cached['keys'])) {
            return $cached['keys'];
        }
        throw new GoogleAuthError('Could not reach Google to verify the sign-in. Please try again.');
    }

    @file_put_contents($cacheFile, json_encode([
        'expires_at' => time() + GOOGLE_JWKS_TTL,
        'keys'       => $data['keys'],
    ]));

    return $data['keys'];
}

/**
 * Verify a Google ID token and return the identity it proves.
 *
 * @param callable|null $keyFetcher Injectable JWKS provider (tests).
 * @return array{sub:string,email:string,name:string,picture:string}
 * @throws GoogleAuthError when the token is missing, malformed, unsigned,
 *         signed by someone else, expired, for another app, or unverified.
 */
function google_verify_id_token(string $idToken, ?callable $keyFetcher = null): array
{
    $clientIds = google_client_ids();
    if (empty($clientIds)) {
        throw new GoogleAuthError('Google sign-in is not configured on the server.');
    }

    $idToken = trim($idToken);
    $parts = explode('.', $idToken);
    if (count($parts) !== 3 || $parts[0] === '' || $parts[1] === '' || $parts[2] === '') {
        throw new GoogleAuthError('Google sign-in token is missing or malformed.');
    }
    list($header64, $claims64, $signature64) = $parts;

    $header = json_decode(google_b64url_decode($header64), true);
    $claims = json_decode(google_b64url_decode($claims64), true);
    if (!is_array($header) || !is_array($claims)) {
        throw new GoogleAuthError('Google sign-in token is missing or malformed.');
    }

    // Pinning RS256 also blocks the classic `alg: none` / HS256-with-the-
    // public-key-as-secret forgery.
    if ((string) ($header['alg'] ?? '') !== 'RS256') {
        throw new GoogleAuthError('Google sign-in token uses an unsupported signature.');
    }
    $kid = (string) ($header['kid'] ?? '');
    if ($kid === '') {
        throw new GoogleAuthError('Google sign-in token has no key id.');
    }

    $keys = $keyFetcher ? $keyFetcher() : google_jwks();
    if (!is_array($keys)) {
        throw new GoogleAuthError('Could not reach Google to verify the sign-in. Please try again.');
    }
    $jwk = null;
    foreach ($keys as $candidate) {
        if (is_array($candidate) && (string) ($candidate['kid'] ?? '') === $kid) {
            $jwk = $candidate;
            break;
        }
    }
    if ($jwk === null) {
        throw new GoogleAuthError('Google signing key not found. Please try again.');
    }

    $verified = openssl_verify(
        $header64 . '.' . $claims64,
        google_b64url_decode($signature64),
        google_jwk_to_pem($jwk),
        OPENSSL_ALGO_SHA256
    );
    if ($verified !== 1) {
        throw new GoogleAuthError('Google sign-in could not be verified.');
    }

    $now = time();
    if (!isset($claims['exp']) || intval($claims['exp']) + GOOGLE_JWT_LEEWAY < $now) {
        throw new GoogleAuthError('Google sign-in has expired. Please try again.');
    }
    if (isset($claims['nbf']) && intval($claims['nbf']) - GOOGLE_JWT_LEEWAY > $now) {
        throw new GoogleAuthError('Google sign-in is not valid yet. Please try again.');
    }

    $issuer = (string) ($claims['iss'] ?? '');
    if (!in_array($issuer, ['accounts.google.com', 'https://accounts.google.com'], true)) {
        throw new GoogleAuthError('Google sign-in token was not issued by Google.');
    }

    // `aud` is the OAuth client ID; with the code-exchange flow it can be an
    // array. It must contain one of OUR client IDs, otherwise a token minted
    // for any other Google app could be replayed here.
    $audience = $claims['aud'] ?? null;
    $audiences = is_array($audience) ? $audience : [$audience];
    $audiences = array_map('strval', $audiences);
    if (empty(array_intersect($audiences, $clientIds))) {
        throw new GoogleAuthError('That Google account is not allowed to sign in to this app.');
    }

    $emailVerified = $claims['email_verified'] ?? false;
    if (is_string($emailVerified)) {
        $emailVerified = strtolower($emailVerified) === 'true';
    }
    $email = strtolower(trim((string) ($claims['email'] ?? '')));
    if (!$emailVerified || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        throw new GoogleAuthError('Your Google account has no verified email address.');
    }

    // `sub` is Google's stable account id. Never key accounts on the email
    // alone — a Google account's address can change.
    $sub = (string) ($claims['sub'] ?? '');
    if ($sub === '' || strlen($sub) > 64) {
        throw new GoogleAuthError('Google sign-in token has no account id.');
    }

    $name = trim((string) ($claims['name'] ?? ''));
    if ($name === '') {
        $name = ucfirst(strstr($email, '@', true) ?: 'Listener');
    }

    return [
        'sub'     => $sub,
        'email'   => $email,
        'name'    => mb_substr($name, 0, 150),
        'picture' => (string) ($claims['picture'] ?? ''),
    ];
}
