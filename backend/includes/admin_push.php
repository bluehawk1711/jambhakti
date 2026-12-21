<?php
/**
 * Push composer API — manual sends only.
 *
 * Actions:
 *   GET  push_settings -> FCM/APNs status + device counts
 *   POST push_settings {apns_key_id?, apns_team_id?, apns_bundle_id?,
 *                       apns_environment?, fcm_service_account?(file),
 *                       apns_key?(file)}
 *   GET  push_history  -> paged tbl_notifications_log
 *   POST push_send     {title, message, cat_id?, artist_id?, album_id?, song_id?,
 *                       external_link?, image?(file), dry_run?}
 *
 * Delivery is direct FCM HTTP v1 (Android) and APNs token auth (iOS); see
 * includes/push_service.php. No third-party relay and no Expo push service.
 */

if (!function_exists('app_env')) {
    require_once __DIR__ . '/env.php';
}
require_once __DIR__ . '/push_service.php';

/** Add columns to an older log table when migration 008 has not run yet. */
function admin_push_ensure_log_columns($mysqli): void
{
    $wanted = [
        'provider' => "varchar(20) NOT NULL DEFAULT ''",
        'message_id' => "varchar(64) NOT NULL DEFAULT ''",
        'failed' => "int(11) NOT NULL DEFAULT 0",
    ];
    foreach ($wanted as $column => $definition) {
        $res = $mysqli->query("SHOW COLUMNS FROM tbl_notifications_log LIKE '" . $column . "'");
        if ($res && $res->num_rows > 0) continue;
        $mysqli->query("ALTER TABLE tbl_notifications_log ADD COLUMN `$column` $definition");
    }
}

function admin_push_settings_payload($mysqli): array
{
    try {
        $devices = push_token_rows($mysqli);
    } catch (Throwable $error) {
        admin_api_err($error->getMessage(), 503);
    }
    $config = push_config($mysqli);
    $counts = ['total' => 0, 'android' => 0, 'ios' => 0];
    foreach ($devices as $device) {
        $counts['total']++;
        $counts[$device['platform']]++;
    }

    return [
        'fcm' => [
            'configured' => (bool)$config['fcm']['configured'],
            'project_id' => (string)$config['fcm']['project_id'],
            'client_email' => (string)$config['fcm']['client_email'],
            'source' => (string)$config['fcm']['source'],
            'service_account_set' => $config['fcm']['service_account'] !== null,
        ],
        'apns' => [
            'configured' => (bool)$config['apns']['configured'],
            'key_id' => (string)$config['apns']['key_id'],
            'team_id' => (string)$config['apns']['team_id'],
            'bundle_id' => (string)$config['apns']['bundle_id'],
            'environment' => (string)$config['apns']['environment'],
            'source' => (string)$config['apns']['source'],
            'key_set' => (string)$config['apns']['key_pem'] !== '',
        ],
        'devices' => $counts,
    ];
}

/** Dispatch table — returns true when the action was handled (echoes + exits). */
function admin_api_push_action($mysqli, string $action, string $method): bool
{
    $handled = ['push_settings', 'push_history', 'push_send'];
    if (!in_array($action, $handled, true)) return false;

    $isGet = $method === 'GET';
    $isPost = $method === 'POST';
    if (($action === 'push_settings' && !$isGet && !$isPost) ||
        ($action === 'push_history' && !$isGet) ||
        ($action === 'push_send' && !$isPost)) {
        admin_api_err('Method not allowed', 405);
    }

    // ------------------------------------------------------------------
    // push_settings — non-secret metadata + credential uploads.
    // ------------------------------------------------------------------
    if ($action === 'push_settings') {
        if ($isPost) {
            $body = admin_api_body();
            $fields = [];

            foreach (['apns_key_id', 'apns_team_id', 'apns_bundle_id'] as $key) {
                if (isset($body[$key])) {
                    $fields[$key] = substr(trim((string)$body[$key]), 0, 190);
                }
            }
            if (isset($body['apns_environment'])) {
                $env = strtolower(trim((string)$body['apns_environment']));
                $fields['apns_environment'] = $env === 'sandbox' ? 'sandbox' : 'production';
            }

            if (!empty($_FILES['fcm_service_account']['name'])) {
                $error = push_store_credential($_FILES['fcm_service_account'], 'fcm');
                if ($error !== '') admin_api_err($error, 422);
                $stored = push_validate_service_account_file(
                    push_storage_dir() . '/fcm-service-account.json'
                );
                if ($stored) {
                    $fields['fcm_project_id'] = substr((string)$stored['project_id'], 0, 190);
                    $fields['fcm_client_email'] = substr((string)$stored['client_email'], 0, 190);
                }
            }

            if (!empty($_FILES['apns_key']['name'])) {
                $error = push_store_credential($_FILES['apns_key'], 'apns');
                if ($error !== '') admin_api_err($error, 422);
            }

            if ($fields || !empty($_FILES['fcm_service_account']['name']) || !empty($_FILES['apns_key']['name'])) {
                push_ensure_settings_table($mysqli);
                $fields['updated_at'] = time();
                $columns = array_keys($fields);
                $values = array_values($fields);
                $placeholders = implode(',', array_fill(0, count($columns), '?'));
                $updates = implode(', ', array_map(function ($column) {
                    return "`$column` = VALUES(`$column`)";
                }, $columns));

                $sql = "INSERT INTO tbl_push_settings (`id`, `" . implode('`,`', $columns) . "`)
                        VALUES (1, $placeholders)
                        ON DUPLICATE KEY UPDATE $updates";
                $stmt = $mysqli->prepare($sql);
                if (!$stmt) admin_api_err('Could not save push settings', 500);
                $stmt->bind_param(str_repeat('s', count($values)), ...$values);
                if (!$stmt->execute()) admin_api_err('Could not save push settings', 500);
                $stmt->close();
            } elseif (!$_FILES) {
                admin_api_err('Nothing to save', 422);
            }
        }

        admin_api_ok(admin_push_settings_payload($mysqli));
    }

    // ------------------------------------------------------------------
    // push_history — paged send log (newest first).
    // ------------------------------------------------------------------
    if ($action === 'push_history') {
        [$page, $perPage] = admin_page_params();
        $pageData = admin_paged(
            $mysqli,
            'SELECT COUNT(*) AS c FROM tbl_notifications_log',
            'SELECT * FROM tbl_notifications_log ORDER BY id DESC',
            '', [], $page, $perPage
        );
        $pageData['rows'] = array_map(function ($r) {
            return [
                'id' => intval($r['id']),
                'title' => $r['title'],
                'message' => $r['message'],
                'image' => $r['image'] !== '' ? admin_abs_url('images/' . $r['image']) : '',
                'target_type' => $r['target_type'],
                'target_id' => intval($r['target_id']),
                'target_label' => $r['target_label'],
                'external_link' => $r['external_link'],
                'recipients' => intval($r['recipients']),
                'failed' => intval($r['failed'] ?? 0),
                'provider' => (string)($r['provider'] ?? ''),
                'status' => $r['status'],
                'error' => $r['error'],
                'sent_at' => intval($r['sent_at']),
            ];
        }, $pageData['rows']);
        admin_api_ok($pageData);
    }

    // ------------------------------------------------------------------
    // push_send — one explicit broadcast to every registered device.
    // ------------------------------------------------------------------
    if ($action === 'push_send') {
        $body = admin_api_body();
        $title = trim((string)($body['title'] ?? ''));
        $message = trim((string)($body['message'] ?? ''));
        $dryRun = !empty($body['dry_run']);

        if ($title === '') admin_api_err('Title is required', 422);
        if (mb_strlen($title) > 255) admin_api_err('Title must be 255 characters or fewer', 422);
        if ($message === '') admin_api_err('Message is required', 422);

        $catId = intval($body['cat_id'] ?? 0);
        $artistId = intval($body['artist_id'] ?? 0);
        $albumId = intval($body['album_id'] ?? 0);
        $songId = intval($body['song_id'] ?? 0);
        $externalLink = trim((string)($body['external_link'] ?? ''));
        if ($externalLink !== '' && !preg_match('#^https?://#i', $externalLink)) {
            admin_api_err('External link must start with http:// or https://', 422);
        }

        $image = '';
        if (!empty($_FILES['image'])) {
            $image = admin_store_image($_FILES['image'], 'push') ?? '';
        }
        $imageUrl = $image !== '' ? admin_abs_url('images/' . $image) : '';

        $url = $externalLink;
        if ($url === '' && $songId > 0) {
            $url = admin_abs_url('song/' . $songId);
        }

        $targetType = 'all';
        $targetLabel = 'All users';
        $lookup = function ($mysqli, string $sql, int $id): string {
            if ($id <= 0) return '';
            if ($stmt = $mysqli->prepare($sql)) {
                $stmt->bind_param('i', $id);
                $stmt->execute();
                $row = $stmt->get_result()->fetch_assoc();
                $stmt->close();
                return $row ? (string)array_values($row)[0] : '';
            }
            return '';
        };
        if ($catId > 0) {
            $targetType = 'category';
            $targetLabel = $lookup($mysqli, 'SELECT category_name FROM tbl_category WHERE cid = ?', $catId) ?: ('#' . $catId);
        } elseif ($artistId > 0) {
            $targetType = 'artist';
            $targetLabel = $lookup($mysqli, 'SELECT artist_name FROM tbl_artist WHERE id = ?', $artistId) ?: ('#' . $artistId);
        } elseif ($albumId > 0) {
            $targetType = 'album';
            $targetLabel = $lookup($mysqli, 'SELECT album_name FROM tbl_album WHERE aid = ?', $albumId) ?: ('#' . $albumId);
        } elseif ($songId > 0) {
            $targetType = 'song';
            $targetLabel = $lookup($mysqli, 'SELECT mp3_title FROM tbl_mp3 WHERE id = ?', $songId) ?: ('#' . $songId);
        } elseif ($externalLink !== '') {
            $targetType = 'link';
            $targetLabel = $externalLink;
        }

        $data = [
            'cat_id' => $catId,
            'artist_id' => $artistId,
            'album_id' => $albumId,
            'song_id' => $songId,
            'external_link' => $externalLink,
        ];
        if ($url !== '') $data['url'] = $url;

        $payload = [
            'title' => $title,
            'body' => $message,
            'image' => $imageUrl,
            'data' => $data,
        ];

        try {
            $tokens = push_token_rows($mysqli);
        } catch (Throwable $error) {
            admin_api_err($error->getMessage(), 503);
        }
        if (empty($tokens)) {
            admin_api_err('No devices have completed notification registration with this server. Open the updated app while signed in and online to retry registration; notification permission alone does not register a device.', 422);
        }

        $config = push_config($mysqli);
        $hasAndroid = false;
        $hasIos = false;
        foreach ($tokens as $row) {
            if ($row['platform'] === 'android') $hasAndroid = true;
            if ($row['platform'] === 'ios') $hasIos = true;
        }
        if (($hasAndroid && !$config['fcm']['configured']) || ($hasIos && !$config['apns']['configured'])) {
            admin_api_err(
                'Push credentials are incomplete for one or more platforms. Configure FCM and/or APNs in Settings.',
                422
            );
        }

        if ($dryRun) {
            admin_api_ok([
                'dry_run' => true,
                'payload' => [
                    'notification' => ['title' => $title, 'body' => $message, 'image' => $imageUrl],
                    'data' => $data,
                ],
                'devices' => [
                    'total' => count($tokens),
                    'android' => $hasAndroid,
                    'ios' => $hasIos,
                ],
                'target' => ['type' => $targetType, 'label' => $targetLabel],
            ]);
        }

        $result = push_dispatch($mysqli, $payload);
        $ok = $result['sent'] > 0;
        $status = $ok ? 'sent' : 'failed';
        $error = implode('; ', array_slice($result['errors'], 0, 3));
        if (mb_strlen($error) > 500) $error = mb_substr($error, 0, 500);

        admin_push_ensure_log_columns($mysqli);
        $stmt = $mysqli->prepare(
            'INSERT INTO tbl_notifications_log
                (admin_id, title, message, image, target_type, target_id, target_label,
                 external_link, provider, message_id, recipients, failed, status, error, sent_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $logId = 0;
        if ($stmt) {
            $adminId = intval($GLOBALS['admin_api_admin_id'] ?? 0);
            $targetId = $catId ?: ($artistId ?: ($albumId ?: $songId));
            $provider = ($hasAndroid && $hasIos) ? 'fcm+apns' : ($hasAndroid ? 'fcm' : 'apns');
            $sentAt = time();
            $stmt->bind_param(
                'issssissssiissi',
                $adminId, $title, $message, $image, $targetType,
                $targetId, $targetLabel, $externalLink, $provider,
                $result['message_id'], $result['sent'], $result['failed'],
                $status, $error, $sentAt
            );
            if ($stmt->execute()) $logId = intval($stmt->insert_id);
            $stmt->close();
        }

        if (!$ok) {
            admin_api_err($error !== '' ? $error : 'Push could not be delivered', 502);
        }

        admin_api_ok([
            'log_id' => $logId,
            'recipients' => $result['sent'],
            'failed' => $result['failed'],
            'target' => ['type' => $targetType, 'label' => $targetLabel],
        ]);
    }

    return true;
}
