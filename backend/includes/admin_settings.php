<?php
/**
 * Settings API (Phase E of admin-plan.md) — replaces settings.php's six
 * POST handlers with a single whitelisted, prepared-statement endpoint.
 *
 * Actions (all authenticated; dispatched from admin_api.php after auth):
 *   GET  settings            -> all sections + smtp (passwords masked)
 *   POST settings            {section, fields:{...}} — section-scoped whitelist
 *   POST smtp_test           {to?} -> sends a test email with stored SMTP config
 *
 * Sections: app | download | admob | api | privacy | update
 * Boolean-ish columns keep the legacy 'true'/'false' string encoding that the
 * mobile API already reads (tbl_settings.interstital_ad etc.).
 */

/** Column whitelist per section — mirrors settings.php's POST handlers. */
function admin_settings_sections(): array
{
    $boolCols = ['banner_ad', 'interstital_ad', 'native_ad', 'app_update_status', 'cancel_update_status'];
    return [
        'app' => [
            'cols' => ['app_name', 'app_description', 'app_version', 'app_author', 'app_contact', 'app_email', 'app_website', 'play_store_url', 'app_store_url', 'app_developed_by'],
            'rich' => ['app_description'],
            'bool' => [],
        ],
        'download' => [
            'cols' => ['song_download'],
            'rich' => [],
            'bool' => [],
        ],
        'admob' => [
            'cols' => ['publisher_id', 'interstital_ad', 'interstital_ad_type', 'interstital_ad_id', 'interstital_facebook_id', 'interstital_ad_click',
                       'banner_ad', 'banner_ad_type', 'banner_ad_id', 'banner_facebook_id',
                       'native_ad', 'native_ad_type', 'native_ad_id', 'native_facebook_id', 'native_position'],
            'rich' => [],
            'bool' => $boolCols,
        ],
        'api' => [
            'cols' => ['api_latest_limit', 'api_cat_order_by', 'api_cat_post_order_by'],
            'rich' => [],
            'bool' => [],
        ],
        'privacy' => [
            'cols' => ['app_privacy_policy'],
            'rich' => ['app_privacy_policy'],
            'bool' => [],
        ],
        'update' => [
            'cols' => ['app_update_mode', 'app_min_version_code', 'app_update_status', 'app_update_desc', 'app_redirect_url', 'cancel_update_status'],
            'rich' => ['app_update_desc'],
            'bool' => ['app_update_status', 'cancel_update_status'],
        ],
        // SMTP lives in its own table; blank passwords mean "keep current".
        'smtp' => [
            'table' => 'tbl_smtp_settings',
            'cols' => ['smtp_type', 'smtp_host', 'smtp_email', 'smtp_password', 'smtp_secure', 'port_no',
                       'smtp_ghost', 'smtp_gemail', 'smtp_gpassword', 'smtp_gsecure', 'gport_no'],
            'rich' => [],
            'bool' => [],
            'secret' => ['smtp_password', 'smtp_gpassword'],
        ],
    ];
}

/** All editable settings rows (single query), keyed by column. */
function admin_settings_all($mysqli): array
{
    $out = [];
    if ($res = mysqli_query($mysqli, 'SELECT * FROM tbl_settings WHERE id = \'1\'')) {
        if ($row = mysqli_fetch_assoc($res)) $out = $row;
    }
    return $out;
}

/** SMTP row with passwords masked (never sent to the browser in full). */
function admin_settings_smtp_masked($mysqli): array
{
    $row = [];
    if ($res = mysqli_query($mysqli, "SELECT * FROM tbl_smtp_settings WHERE id = '1'")) {
        if ($r = mysqli_fetch_assoc($res)) $row = $r;
    }
    if (!$row) return ['configured' => false];
    $mask = fn(string $v) => $v === '' ? '' : substr($v, 0, 2) . str_repeat('•', 10);
    return [
        'smtp_type' => $row['smtp_type'] ?? 'server',
        'smtp_host' => $row['smtp_host'] ?? '',
        'smtp_email' => $row['smtp_email'] ?? '',
        'smtp_password_set' => ($row['smtp_password'] ?? '') !== '',
        'smtp_password_preview' => $mask((string)($row['smtp_password'] ?? '')),
        'smtp_secure' => $row['smtp_secure'] ?? '',
        'port_no' => $row['port_no'] ?? '',
        'smtp_ghost' => $row['smtp_ghost'] ?? '',
        'smtp_gemail' => $row['smtp_gemail'] ?? '',
        'smtp_gpassword_set' => ($row['smtp_gpassword'] ?? '') !== '',
        'smtp_gpassword_preview' => $mask((string)($row['smtp_gpassword'] ?? '')),
        'smtp_gsecure' => $row['smtp_gsecure'] ?? '',
        'gport_no' => $row['gport_no'] ?? '',
        'configured' => ($row['smtp_type'] ?? '') === 'gmail'
            ? (($row['smtp_gemail'] ?? '') !== '' && ($row['smtp_gpassword'] ?? '') !== '')
            : (($row['smtp_email'] ?? '') !== '' && ($row['smtp_password'] ?? '') !== ''),
    ];
}

function admin_api_settings_action($mysqli, string $action, string $method): bool
{
    if ($action !== 'settings' && $action !== 'smtp_test') return false;

    $isGet = $method === 'GET';
    $isPost = $method === 'POST';
    if (($action === 'settings' && !$isGet && !$isPost) || ($action === 'smtp_test' && !$isPost)) {
        admin_api_err('Method not allowed', 405);
    }

    // ------------------------------------------------------------------
    // GET settings — every section in one payload (+ logo URL + SMTP).
    // ------------------------------------------------------------------
    if ($action === 'settings' && $isGet) {
        $row = admin_settings_all($mysqli);
        $sections = admin_settings_sections();
        $data = [];
        foreach ($sections as $key => $cfg) {
            $slice = [];
            foreach ($cfg['cols'] as $col) {
                $slice[$col] = $row[$col] ?? '';
            }
            $data[$key] = $slice;
        }
        $data['app']['app_logo_url'] = !empty($row['app_logo']) ? admin_image_url($row['app_logo']) : '';
        $data['meta'] = [
            'package_name' => $row['package_name'] ?? '',
            'privacy_url' => file_exists('privacy_policy.php') ? admin_abs_url('privacy_policy.php') : '',
        ];
        $data['smtp'] = admin_settings_smtp_masked($mysqli);
        admin_api_ok($data);
    }

    // ------------------------------------------------------------------
    // POST settings — {section, fields} with a per-section whitelist.
    // ------------------------------------------------------------------
    if ($action === 'settings' && $isPost) {
        $body = admin_api_body();
        $section = (string)($body['section'] ?? '');
        $sections = admin_settings_sections();
        if (!isset($sections[$section])) admin_api_err('Unknown settings section', 400);
        $cfg = $sections[$section];
        $fields = $body['fields'] ?? [];
        if (is_string($fields)) {
            // Multipart saves send `fields` as a JSON string (file uploads
            // can't nest objects) — decode it before whitelisting.
            $decoded = json_decode($fields, true);
            if (is_array($decoded)) $fields = $decoded;
        }
        $fields = (array)$fields;

        if ($section === 'update') {
            if (array_key_exists('app_update_mode', $fields)) {
                $mode = strtolower(trim((string)$fields['app_update_mode']));
                if (!in_array($mode, ['off', 'reminder', 'lock'], true)) {
                    admin_api_err('Choose Off, Reminder, or Lock for the update policy', 422);
                }
                $fields['app_update_mode'] = $mode;
                // Keep the old API response fields in sync so installed builds
                // that predate the new policy still show their update prompt.
                $fields['app_update_status'] = $mode === 'off' ? 'false' : 'true';
                $fields['cancel_update_status'] = $mode === 'reminder' ? 'true' : 'false';
            }

            if (array_key_exists('app_min_version_code', $fields)) {
                $rawCode = trim((string)$fields['app_min_version_code']);
                if (!preg_match('/^[1-9][0-9]{0,9}$/', $rawCode) || (int)$rawCode > 2100000000) {
                    admin_api_err('Minimum Android versionCode must be a whole number from 1 to 2100000000', 422);
                }
                $fields['app_min_version_code'] = $rawCode;
            }

            if (array_key_exists('app_redirect_url', $fields)) {
                $url = trim((string)$fields['app_redirect_url']);
                if ($url !== '') {
                    $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
                    $host = (string)parse_url($url, PHP_URL_HOST);
                    if (($scheme !== 'http' && $scheme !== 'https') || $host === '') {
                        admin_api_err('Update links must start with http:// or https://', 422);
                    }
                }
            }
        }

        // Store links become public hrefs. Only absolute http(s) URLs are
        // accepted; javascript:/data: values must never reach the web card.
        if ($section === 'app') {
            foreach (['play_store_url', 'app_store_url'] as $urlCol) {
                if (!array_key_exists($urlCol, $fields)) continue;
                $url = trim((string)$fields[$urlCol]);
                if ($url === '') continue;
                $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
                $host = (string)parse_url($url, PHP_URL_HOST);
                if (($scheme !== 'http' && $scheme !== 'https') || $host === '') {
                    admin_api_err('Store URLs must start with http:// or https://', 422);
                }
            }
        }

        $table = $cfg['table'] ?? 'tbl_settings';
        $secrets = $cfg['secret'] ?? [];

        $set = [];
        foreach ($cfg['cols'] as $col) {
            if (!array_key_exists($col, $fields)) continue;
            if (in_array($col, $secrets, true) && trim((string)$fields[$col]) === '') {
                continue; // blank secret = keep the stored value (never blank it)
            }
            if (in_array($col, $cfg['bool'], true)) {
                // Accept both real booleans and legacy 'false'/'0' strings.
                $v = $fields[$col];
                $set[$col] = (!empty($v) && $v !== 'false' && $v !== '0') ? 'true' : 'false';
            } elseif (in_array($col, $cfg['rich'], true)) {
                $set[$col] = trim((string)$fields[$col]); // stored via prepared stmt — no addslashes needed
            } else {
                $set[$col] = trim((string)$fields[$col]);
            }
        }
        if (!$set && empty($_FILES['app_logo'])) admin_api_err('Nothing to update', 422);

        // Optional logo upload (app section only; mirrors settings.php).
        if ($section === 'app' && !empty($_FILES['app_logo']) && ($_FILES['app_logo']['name'] ?? '') !== '') {
            $old = admin_settings_all($mysqli)['app_logo'] ?? '';
            $stored = admin_store_image($_FILES['app_logo'], 'logo');
            if ($stored !== null) {
                $set['app_logo'] = $stored;
                if ($old !== '' && $old !== $stored && is_file('images/' . $old)) {
                    @unlink('images/' . $old);
                }
            }
        }

        if ($set) {
            $setSql = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($set)));
            $stmt = $mysqli->prepare("UPDATE `$table` SET $setSql WHERE id = '1'");
            if (!$stmt) admin_api_err('Update failed: ' . $mysqli->error, 500);
            $types = str_repeat('s', count($set));
            $stmt->bind_param($types, ...array_values($set));
            $ok = $stmt->execute();
            $stmt->close();
            if (!$ok) admin_api_err('Update failed', 500);
        }

        admin_api_ok(['section' => $section, 'updated' => array_keys($set)]);
    }

    // ------------------------------------------------------------------
    // POST smtp_test — send a real test email with the stored config.
    // ------------------------------------------------------------------
    if ($action === 'smtp_test') {
        $body = admin_api_body();
        $masked = admin_settings_smtp_masked($mysqli);
        if (empty($masked['configured'])) {
            admin_api_err('SMTP is not configured yet', 422);
        }

        $to = trim((string)($body['to'] ?? ''));
        if ($to !== '' && !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            admin_api_err('Enter a valid email address', 422);
        }

        $row = [];
        if ($res = mysqli_query($mysqli, "SELECT * FROM tbl_smtp_settings WHERE id = '1'")) {
            if ($r = mysqli_fetch_assoc($res)) $row = $r;
        }
        $isGmail = ($row['smtp_type'] ?? '') === 'gmail';
        $host = $isGmail ? ($row['smtp_ghost'] ?? '') : ($row['smtp_host'] ?? '');
        $user = $isGmail ? ($row['smtp_gemail'] ?? '') : ($row['smtp_email'] ?? '');
        $pass = $isGmail ? ($row['smtp_gpassword'] ?? '') : ($row['smtp_password'] ?? '');
        // Same rule as smtp_email.php: a .env SMTP_PASSWORD for this mailbox wins.
        $envPass = function_exists('app_env') ? app_env('SMTP_PASSWORD') : '';
        $envUser = function_exists('app_env') ? trim(app_env('SMTP_USER')) : '';
        if ($envPass !== '' && ($envUser === '' || strcasecmp($envUser, trim((string)$user)) === 0)) {
            $pass = $envPass;
        }
        $secure = $isGmail ? ($row['smtp_gsecure'] ?? '') : ($row['smtp_secure'] ?? '');
        $port = intval($isGmail ? ($row['gport_no'] ?? 0) : ($row['port_no'] ?? 0));
        $from = $to !== '' ? $to : $user;

        require_once __DIR__ . '/../vendor/autoload.php';

        $mail = new PHPMailer\PHPMailer\PHPMailer(false);
        try {
            $mail->isSMTP();
            $mail->Host = $host;
            $mail->SMTPAuth = true;
            $mail->Username = $user;
            $mail->Password = $pass;
            $mail->SMTPSecure = $secure;
            $mail->Port = $port;
            $mail->Timeout = 15;
            $mail->setFrom($user, APP_NAME);
            $mail->addAddress($from);
            $mail->isHTML(true);
            $mail->Subject = APP_NAME . ' — SMTP test';
            $mail->Body = '<p>SMTP is configured correctly for <strong>' . APP_NAME . '</strong>.</p>'
                . '<p>Sent at ' . date('Y-m-d H:i:s T') . '</p>';
            // Exceptions are off, so send() reports failure by returning false.
            if (!$mail->send()) {
                admin_api_err('SMTP test failed: ' . substr($mail->ErrorInfo, 0, 300), 502);
            }
        } catch (Throwable $e) {
            admin_api_err('SMTP test failed: ' . substr($mail->ErrorInfo ?: $e->getMessage(), 0, 300), 502);
        }

        admin_api_ok(['sent' => true, 'to' => $from]);
    }

    return true;
}
