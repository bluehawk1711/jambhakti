<?php
/**
 * Direct push delivery for Jambh Bhakti.
 *
 * Android: Firebase Cloud Messaging HTTP v1, authenticated with a Firebase
 * service-account JSON. iOS: APNs token auth (ES256 + HTTP/2).
 *
 * No third-party relay, no Expo push service, no Composer dependencies. PHP 7.4-safe.
 */

require_once __DIR__ . '/push_devices.php';

/** Directory for uploaded push credentials. Denied by .htaccess. */
function push_storage_dir(): string
{
    $dir = __DIR__ . '/../storage/push';
    if (!is_dir($dir)) {
        @mkdir($dir, 0700, true);
    }
    return $dir;
}

function push_b64url(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

/** Ensure the metadata table exists even before migration 008 is applied. */
function push_ensure_settings_table($mysqli): void
{
    $mysqli->query(
        "CREATE TABLE IF NOT EXISTS `tbl_push_settings` (
            `id` tinyint(4) NOT NULL DEFAULT 1,
            `fcm_project_id` varchar(190) NOT NULL DEFAULT '',
            `fcm_client_email` varchar(190) NOT NULL DEFAULT '',
            `apns_key_id` varchar(32) NOT NULL DEFAULT '',
            `apns_team_id` varchar(32) NOT NULL DEFAULT '',
            `apns_bundle_id` varchar(190) NOT NULL DEFAULT '',
            `apns_environment` varchar(16) NOT NULL DEFAULT 'production',
            `updated_at` int(11) NOT NULL DEFAULT 0,
            PRIMARY KEY (`id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
}

function push_settings_row($mysqli): array
{
    push_ensure_settings_table($mysqli);
    $row = [];
    if ($res = $mysqli->query("SELECT * FROM tbl_push_settings WHERE id = 1 LIMIT 1")) {
        $row = $res->fetch_assoc() ?: [];
    }
    return $row;
}

/** Decode and validate a Firebase service-account JSON file. */
function push_validate_service_account_file(string $path): ?array
{
    if (!is_file($path)) return null;
    $raw = @file_get_contents($path);
    if ($raw === false) return null;
    $json = json_decode($raw, true);
    if (!is_array($json)) return null;
    if (($json['type'] ?? '') !== 'service_account') return null;
    if (trim((string)($json['project_id'] ?? '')) === '') return null;
    if (trim((string)($json['client_email'] ?? '')) === '') return null;
    if (trim((string)($json['private_key'] ?? '')) === '') return null;
    if (!openssl_pkey_get_private((string)$json['private_key'])) return null;
    return $json;
}

/** Validate an APNs .p8 private key. */
function push_validate_apns_key_file(string $path): bool
{
    if (!is_file($path)) return false;
    $raw = @file_get_contents($path);
    if ($raw === false || trim($raw) === '') return false;
    return openssl_pkey_get_private($raw) !== false;
}

/**
 * Resolve FCM/APNs configuration.
 *
 * Precedence: files + metadata uploaded through the admin panel, then
 * backend/.env. Secrets are never returned to the client by the caller.
 */
function push_config($mysqli): array
{
    $dir = push_storage_dir();
    $settings = push_settings_row($mysqli);

    $fcmPath = $dir . '/fcm-service-account.json';
    $apnsPath = $dir . '/apns-auth-key.p8';

    $uploadedFcm = push_validate_service_account_file($fcmPath);
    $uploadedApns = push_validate_apns_key_file($apnsPath);

    $envFcmPath = trim(app_env('FCM_SERVICE_ACCOUNT_PATH'));
    $envFcm = $envFcmPath !== '' ? push_validate_service_account_file($envFcmPath) : null;

    $apnsKeyPath = trim(app_env('APNS_KEY_PATH'));
    $envApnsKey = $apnsKeyPath !== '' ? @file_get_contents($apnsKeyPath) : '';
    if ($envApnsKey === false) $envApnsKey = '';
    if ($envApnsKey !== '' && !openssl_pkey_get_private($envApnsKey)) $envApnsKey = '';

    $fcm = $uploadedFcm ?: $envFcm;
    $fcmSource = $uploadedFcm ? 'settings' : ($envFcm ? 'env' : '');
    $fcmProject = trim((string)($settings['fcm_project_id'] ?? ''));
    if ($fcmProject === '' && $fcm) $fcmProject = trim((string)($fcm['project_id'] ?? ''));
    if ($fcmProject === '') $fcmProject = trim(app_env('FCM_PROJECT_ID'));

    $fcmClient = trim((string)($settings['fcm_client_email'] ?? ''));
    if ($fcmClient === '' && $fcm) $fcmClient = trim((string)($fcm['client_email'] ?? ''));

    $apnsKeyId = trim((string)($settings['apns_key_id'] ?? ''));
    if ($apnsKeyId === '') $apnsKeyId = trim(app_env('APNS_KEY_ID'));
    $apnsTeamId = trim((string)($settings['apns_team_id'] ?? ''));
    if ($apnsTeamId === '') $apnsTeamId = trim(app_env('APNS_TEAM_ID'));
    $apnsBundleId = trim((string)($settings['apns_bundle_id'] ?? ''));
    if ($apnsBundleId === '') $apnsBundleId = trim(app_env('APNS_BUNDLE_ID'));
    $apnsEnv = strtolower(trim((string)($settings['apns_environment'] ?? '')));
    if ($apnsEnv === '') $apnsEnv = strtolower(trim(app_env('APNS_ENVIRONMENT', 'production')));
    if ($apnsEnv !== 'sandbox') $apnsEnv = 'production';

    $apnsPem = $uploadedApns ? (string)@file_get_contents($apnsPath) : $envApnsKey;
    $apnsSource = $uploadedApns ? 'settings' : ($apnsPem !== '' ? 'env' : '');

    return [
        'fcm' => [
            'configured' => $fcm !== null && $fcmProject !== '',
            'project_id' => $fcmProject,
            'client_email' => $fcmClient,
            'source' => $fcmSource,
            'service_account' => $fcm,
        ],
        'apns' => [
            'configured' => $apnsPem !== '' && $apnsKeyId !== '' && $apnsTeamId !== '' && $apnsBundleId !== '',
            'key_id' => $apnsKeyId,
            'team_id' => $apnsTeamId,
            'bundle_id' => $apnsBundleId,
            'environment' => $apnsEnv,
            'source' => $apnsSource,
            'key_pem' => $apnsPem,
        ],
    ];
}

/** Store an uploaded credential after validation. Returns an error string or ''. */
function push_store_credential(array $file, string $kind): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        return 'Upload failed';
    }
    if (($file['size'] ?? 0) <= 0 || ($file['size'] ?? 0) > 2 * 1024 * 1024) {
        return 'Credential file must be between 1 byte and 2 MB';
    }

    $dir = push_storage_dir();
    if (!is_dir($dir) || !is_writable($dir)) {
        return 'Credential storage is not writable';
    }

    $tmp = (string)($file['tmp_name'] ?? '');
    if (!is_uploaded_file($tmp)) return 'Invalid upload';

    if ($kind === 'fcm') {
        $candidate = push_validate_service_account_file($tmp);
        if (!$candidate) return 'That is not a valid Firebase service-account JSON file';
        $dest = $dir . '/fcm-service-account.json';
    } elseif ($kind === 'apns') {
        if (!push_validate_apns_key_file($tmp)) return 'That is not a valid APNs .p8 key';
        $dest = $dir . '/apns-auth-key.p8';
    } else {
        return 'Unknown credential type';
    }

    if (!move_uploaded_file($tmp, $dest)) return 'Could not store the credential';
    @chmod($dest, 0600);
    return '';
}

// ---------------------------------------------------------------------------
// FCM HTTP v1
// ---------------------------------------------------------------------------

/**
 * Build a Google OAuth assertion and exchange it for an access token.
 *
 * @return array{0:string,1:string} [access_token, error]
 */
function push_fcm_access_token(array $serviceAccount): array
{
    $now = time();
    $header = ['alg' => 'RS256', 'typ' => 'JWT'];
    $claims = [
        'iss' => (string)$serviceAccount['client_email'],
        'scope' => 'https://www.googleapis.com/auth/cloud-platform',
        'aud' => (string)($serviceAccount['token_uri'] ?? 'https://oauth2.googleapis.com/token'),
        'iat' => $now,
        'exp' => $now + 3600,
    ];

    $unsigned = push_b64url(json_encode($header, JSON_UNESCAPED_SLASHES))
        . '.' . push_b64url(json_encode($claims, JSON_UNESCAPED_SLASHES));

    $signature = '';
    $key = openssl_pkey_get_private((string)$serviceAccount['private_key']);
    if (!$key || !openssl_sign($unsigned, $signature, $key, OPENSSL_ALGO_SHA256)) {
        return ['', 'Could not sign the Firebase service-account assertion'];
    }
    $assertion = $unsigned . '.' . push_b64url($signature);

    $ch = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => (string)($serviceAccount['token_uri'] ?? 'https://oauth2.googleapis.com/token'),
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion' => $assertion,
        ]),
        CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 20,
    ]);
    $body = curl_exec($ch);
    $err = curl_error($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);

    if ($body === false || $body === '') {
        return ['', 'Firebase token request failed: ' . ($err ?: 'no response')];
    }
    $json = json_decode($body, true);
    if ($code >= 400 || !is_array($json) || empty($json['access_token'])) {
        $reason = is_array($json)
            ? (string)($json['error_description'] ?? $json['error'] ?? 'unknown error')
            : 'invalid response';
        return ['', 'Firebase auth rejected: ' . $reason];
    }
    return [(string)$json['access_token'], ''];
}

/** Convert arbitrary data into FCM's string-only data map. */
function push_string_data(array $data): array
{
    $out = [];
    foreach ($data as $key => $value) {
        if (is_scalar($value) && (string)$value !== '') {
            $out[(string)$key] = (string)$value;
        }
    }
    return $out;
}

function push_fcm_message(string $token, array $payload): array
{
    $message = [
        'token' => $token,
        'notification' => [
            'title' => (string)$payload['title'],
            'body' => (string)$payload['body'],
        ],
        'data' => push_string_data($payload['data'] ?? []),
        'android' => [
            'priority' => 'HIGH',
            'notification' => [
                'channel_id' => 'default',
                'sound' => 'default',
            ],
        ],
    ];
    if (!empty($payload['image'])) {
        $message['notification']['image'] = (string)$payload['image'];
        $message['android']['notification']['image'] = (string)$payload['image'];
    }
    return $message;
}

/**
 * @return array{sent:int,failed:int,invalid:string[],errors:string[],message_id:string}
 */
function push_fcm_send(array $config, array $tokens, array $payload): array
{
    $result = ['sent' => 0, 'failed' => 0, 'invalid' => [], 'errors' => [], 'message_id' => ''];
    if (!$config['configured'] || empty($tokens)) {
        $result['failed'] = count($tokens);
        $result['errors'][] = 'FCM is not configured';
        return $result;
    }

    [$accessToken, $authError] = push_fcm_access_token($config['service_account']);
    if ($accessToken === '') {
        $result['failed'] = count($tokens);
        $result['errors'][] = $authError;
        return $result;
    }

    $url = 'https://fcm.googleapis.com/v1/projects/'
        . rawurlencode((string)$config['project_id']) . '/messages:send';
    $headers = [
        'Authorization: Bearer ' . $accessToken,
        'Content-Type: application/json; charset=utf-8',
    ];

    foreach (array_chunk($tokens, 20) as $chunk) {
        $multi = curl_multi_init();
        $handles = [];
        foreach ($chunk as $token) {
            $ch = curl_init();
            curl_setopt_array($ch, [
                CURLOPT_URL => $url,
                CURLOPT_POST => true,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_POSTFIELDS => json_encode([
                    'message' => push_fcm_message($token, $payload),
                ]),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 20,
                CURLOPT_PRIVATE => $token,
            ]);
            curl_multi_add_handle($multi, $ch);
            $handles[] = $ch;
        }

        do {
            $status = curl_multi_exec($multi, $running);
            if ($running) curl_multi_select($multi, 1.0);
        } while ($running && $status === CURLM_OK);

        while ($info = curl_multi_info_read($multi)) {
            $ch = $info['handle'];
            $token = (string)curl_getinfo($ch, CURLINFO_PRIVATE);
            $body = (string)curl_multi_getcontent($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $curlErr = curl_error($ch);

            if ($code >= 200 && $code < 300) {
                $result['sent']++;
                $json = json_decode($body, true);
                if ($result['message_id'] === '' && is_array($json)) {
                    $result['message_id'] = substr((string)($json['name'] ?? ''), 0, 64);
                }
            } else {
                $result['failed']++;
                $json = json_decode($body, true);
                $error = is_array($json)
                    ? (string)($json['error']['status'] ?? $json['error']['message'] ?? 'send failed')
                    : ($curlErr ?: 'send failed');
                $result['errors'][] = $error;
                if (in_array($error, ['NOT_FOUND', 'INVALID_ARGUMENT', 'UNREGISTERED'], true)) {
                    $result['invalid'][] = $token;
                }
            }
            curl_multi_remove_handle($multi, $ch);
            curl_close($ch);
        }
        curl_multi_close($multi);
    }

    $result['errors'] = array_values(array_unique($result['errors']));
    return $result;
}

// ---------------------------------------------------------------------------
// APNs token auth + HTTP/2
// ---------------------------------------------------------------------------

/** Convert an OpenSSL DER ECDSA signature to the 64-byte JOSE form. */
function push_der_to_jose(string $der): string
{
    $offset = 0;
    if (ord($der[$offset++]) !== 0x30) return '';
    $seqLen = ord($der[$offset++]);
    if ($seqLen & 0x80) {
        $bytes = $seqLen & 0x7f;
        $offset += $bytes;
    }
    if (ord($der[$offset++]) !== 0x02) return '';
    $rLen = ord($der[$offset++]);
    $r = substr($der, $offset, $rLen);
    $offset += $rLen;
    if (ord($der[$offset++]) !== 0x02) return '';
    $sLen = ord($der[$offset++]);
    $s = substr($der, $offset, $sLen);

    $r = ltrim($r, "\x00");
    $s = ltrim($s, "\x00");
    return str_pad($r, 32, "\x00", STR_PAD_LEFT)
        . str_pad($s, 32, "\x00", STR_PAD_LEFT);
}

/** Build the APNs provider JWT (ES256). */
function push_apns_jwt(string $pem, string $keyId, string $teamId): string
{
    $header = ['alg' => 'ES256', 'kid' => $keyId];
    $claims = ['iss' => $teamId, 'iat' => time()];
    $unsigned = push_b64url(json_encode($header, JSON_UNESCAPED_SLASHES))
        . '.' . push_b64url(json_encode($claims, JSON_UNESCAPED_SLASHES));

    $key = openssl_pkey_get_private($pem);
    if (!$key) return '';
    $der = '';
    if (!openssl_sign($unsigned, $der, $key, OPENSSL_ALGO_SHA256)) return '';
    $raw = push_der_to_jose($der);
    return $raw === '' ? '' : $unsigned . '.' . push_b64url($raw);
}

/**
 * @return array{sent:int,failed:int,invalid:string[],errors:string[],message_id:string}
 */
function push_apns_send(array $config, array $tokens, array $payload): array
{
    $result = ['sent' => 0, 'failed' => 0, 'invalid' => [], 'errors' => [], 'message_id' => ''];
    if (!$config['configured'] || empty($tokens)) {
        $result['failed'] = count($tokens);
        $result['errors'][] = 'APNs is not configured';
        return $result;
    }

    $version = curl_version();
    if (($version['features'] & CURL_VERSION_HTTP2) === 0) {
        $result['failed'] = count($tokens);
        $result['errors'][] = 'This server cURL does not support HTTP/2, which APNs requires';
        return $result;
    }

    $jwt = push_apns_jwt((string)$config['key_pem'], (string)$config['key_id'], (string)$config['team_id']);
    if ($jwt === '') {
        $result['failed'] = count($tokens);
        $result['errors'][] = 'Could not sign the APNs provider token';
        return $result;
    }

    $host = $config['environment'] === 'sandbox'
        ? 'https://api.sandbox.push.apple.com'
        : 'https://api.push.apple.com';

    $aps = [
        'alert' => [
            'title' => (string)$payload['title'],
            'body' => (string)$payload['body'],
        ],
        'sound' => 'default',
    ];
    $body = ['aps' => $aps];
    foreach (push_string_data($payload['data'] ?? []) as $key => $value) {
        $body[$key] = $value;
    }
    if (!empty($payload['image'])) {
        // Rich iOS images require a Notification Service Extension. Keep the
        // URL in custom data for a future extension without pretending the
        // stock APNs alert can render it.
        $body['image'] = (string)$payload['image'];
    }

    foreach (array_chunk($tokens, 10) as $chunk) {
        $multi = curl_multi_init();
        $handles = [];
        foreach ($chunk as $token) {
            $ch = curl_init();
            curl_setopt_array($ch, [
                CURLOPT_URL => $host . '/3/device/' . rawurlencode($token),
                CURLOPT_POST => true,
                CURLOPT_HTTP_VERSION => CURL_HTTP_VERSION_2_0,
                CURLOPT_HTTPHEADER => [
                    'authorization: bearer ' . $jwt,
                    'apns-topic: ' . (string)$config['bundle_id'],
                    'apns-push-type: alert',
                    'apns-priority: 10',
                    'content-type: application/json',
                ],
                CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_SLASHES),
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 20,
                CURLOPT_PRIVATE => $token,
            ]);
            curl_multi_add_handle($multi, $ch);
            $handles[] = $ch;
        }

        do {
            $status = curl_multi_exec($multi, $running);
            if ($running) curl_multi_select($multi, 1.0);
        } while ($running && $status === CURLM_OK);

        while ($info = curl_multi_info_read($multi)) {
            $ch = $info['handle'];
            $token = (string)curl_getinfo($ch, CURLINFO_PRIVATE);
            $responseBody = (string)curl_multi_getcontent($ch);
            $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $curlErr = curl_error($ch);

            if ($code >= 200 && $code < 300) {
                $result['sent']++;
            } else {
                $result['failed']++;
                $json = json_decode($responseBody, true);
                $reason = is_array($json)
                    ? (string)($json['reason'] ?? 'APNs rejected the notification')
                    : ($curlErr ?: 'APNs rejected the notification');
                $result['errors'][] = $reason;
                if ($code === 410 || in_array($reason, ['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic'], true)) {
                    $result['invalid'][] = $token;
                }
            }
            curl_multi_remove_handle($multi, $ch);
            curl_close($ch);
        }
        curl_multi_close($multi);
    }

    $result['errors'] = array_values(array_unique($result['errors']));
    return $result;
}

// ---------------------------------------------------------------------------
// Shared dispatch
// ---------------------------------------------------------------------------

/** @return array<int,array{token:string,platform:string}> */
function push_token_rows($mysqli): array
{
    push_ensure_device_table($mysqli);
    $rows = [];
    $sessions = $mysqli->query("SHOW TABLES LIKE 'tbl_user_tokens'");
    if (!$sessions) {
        throw new RuntimeException('Could not check notification registration sessions.');
    }
    // Old builds could store a login token on either platform. APNs tokens
    // are also 64 hex characters, so compare hashes instead of rejecting
    // every iOS token of that shape. token_hash has a unique index.
    $sessionFilter = $sessions->num_rows > 0
        ? " WHERE NOT EXISTS (SELECT 1 FROM tbl_user_tokens s WHERE s.token_hash = SHA2(tbl_push_tokens.token, 256))"
        : '';
    $res = $mysqli->query("SELECT token, platform FROM tbl_push_tokens" . $sessionFilter);
    if (!$res) {
        throw new RuntimeException('Could not read registered notification devices. Check the push device table.');
    }
    if ($res) {
        while ($row = $res->fetch_assoc()) {
            $token = trim((string)($row['token'] ?? ''));
            $platform = strtolower((string)($row['platform'] ?? ''));
            if (push_is_deliverable_token($token, $platform)) {
                $rows[] = ['token' => $token, 'platform' => $platform];
            }
        }
    }
    return $rows;
}

function push_delete_tokens($mysqli, array $tokens): void
{
    $tokens = array_values(array_unique(array_filter($tokens)));
    foreach (array_chunk($tokens, 100) as $chunk) {
        $placeholders = implode(',', array_fill(0, count($chunk), '?'));
        $stmt = $mysqli->prepare("DELETE FROM tbl_push_tokens WHERE token IN ($placeholders)");
        if (!$stmt) continue;
        $stmt->bind_param(str_repeat('s', count($chunk)), ...$chunk);
        $stmt->execute();
        $stmt->close();
    }
}

/**
 * Send one payload to every registered device.
 *
 * @return array{sent:int,failed:int,errors:string[],message_id:string}
 */
function push_dispatch($mysqli, array $payload): array
{
    $config = push_config($mysqli);
    $rows = push_token_rows($mysqli);
    $android = [];
    $ios = [];
    foreach ($rows as $row) {
        if ($row['platform'] === 'android') $android[] = $row['token'];
        else $ios[] = $row['token'];
    }

    $totals = ['sent' => 0, 'failed' => 0, 'errors' => [], 'message_id' => ''];
    $invalid = [];

    if ($android) {
        $r = push_fcm_send($config['fcm'], $android, $payload);
        $totals['sent'] += $r['sent'];
        $totals['failed'] += $r['failed'];
        $totals['errors'] = array_merge($totals['errors'], $r['errors']);
        $totals['message_id'] = $r['message_id'] ?: $totals['message_id'];
        $invalid = array_merge($invalid, $r['invalid']);
    }
    if ($ios) {
        $r = push_apns_send($config['apns'], $ios, $payload);
        $totals['sent'] += $r['sent'];
        $totals['failed'] += $r['failed'];
        $totals['errors'] = array_merge($totals['errors'], $r['errors']);
        $totals['message_id'] = $r['message_id'] ?: $totals['message_id'];
        $invalid = array_merge($invalid, $r['invalid']);
    }

    if ($invalid) push_delete_tokens($mysqli, $invalid);
    $totals['errors'] = array_values(array_unique($totals['errors']));
    $totals['devices'] = count($rows);
    return $totals;
}
