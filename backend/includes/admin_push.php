<?php
/**
 * Push composer API (Phase F of admin-plan.md) — manual sends only.
 *
 * Actions (all authenticated; dispatched from admin_api.php after auth):
 *   GET  push_settings            -> {app_id, rest_key_set, rest_key_preview}
 *   POST push_settings            {onesignal_app_id?, onesignal_rest_key?} (blank key = keep old)
 *   GET  push_history             -> paged rows from tbl_notifications_log
 *   POST push_send                {title, message, cat_id?, artist_id?, album_id?, song_id?,
 *                                  external_link?, image?(file), dry_run?}
 *
 * No scheduling, no automation — every send is an explicit admin action and is
 * written to tbl_notifications_log (migration 003).
 *
 * Payload contract with the mobile app (mobile/providers/onesignal-provider.tsx):
 *   - contents/headings: {en: ...}
 *   - data.url: absolute http(s) URL opened on notification tap
 *   - data.cat_id / artist_id / album_id / song_id kept for legacy deep links
 */

// env.php (app_env) normally arrives via connection.php — load it defensively
// so credential fallback works however this file is included.
if (!function_exists('app_env')) {
    require_once __DIR__ . '/env.php';
}

/**
 * OneSignal credentials: tbl_settings first (set via Settings / push_settings),
 * falling back to backend/.env (ONESIGNAL_APP_ID / ONESIGNAL_REST_KEY) when the
 * settings row is empty — a fresh install ships both keys there.
 *
 * @return array{0:string,1:string,2:string} [app_id, rest_key, source]
 *         source: 'settings' = both from tbl_settings,
 *                 'env'      = at least one value came from .env,
 *                 ''         = incomplete (cannot send)
 */
function admin_push_credentials($mysqli): array
{
    $dbAppId = $dbRestKey = '';
    if ($res = mysqli_query($mysqli, "SELECT onesignal_app_id, onesignal_rest_key FROM tbl_settings WHERE id = '1'")) {
        if ($row = mysqli_fetch_assoc($res)) {
            $dbAppId = trim((string)$row['onesignal_app_id']);
            $dbRestKey = trim((string)$row['onesignal_rest_key']);
        }
    }
    $appId = $dbAppId !== '' ? $dbAppId : trim(app_env('ONESIGNAL_APP_ID'));
    $restKey = $dbRestKey !== '' ? $dbRestKey : trim(app_env('ONESIGNAL_REST_KEY'));

    $source = '';
    if ($appId !== '' && $restKey !== '') {
        $source = ($dbAppId !== '' && $dbRestKey !== '') ? 'settings' : 'env';
    }
    return [$appId, $restKey, $source];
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
    // push_settings — read/update OneSignal credentials in tbl_settings.
    // The REST key is write-mostly: GET only reveals a masked preview.
    // ------------------------------------------------------------------
    if ($action === 'push_settings') {
        if ($isPost) {
            $body = admin_api_body();
            $fields = [];
            if (isset($body['onesignal_app_id'])) {
                $fields['onesignal_app_id'] = trim((string)$body['onesignal_app_id']);
            }
            if (isset($body['onesignal_rest_key']) && trim((string)$body['onesignal_rest_key']) !== '') {
                // Blank means "keep the existing key" — never overwrite with empty.
                $fields['onesignal_rest_key'] = trim((string)$body['onesignal_rest_key']);
            }
            if ($fields) {
                $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($fields)));
                $stmt = $mysqli->prepare("UPDATE tbl_settings SET $set WHERE id = '1'");
                if (!$stmt) admin_api_err('Update failed', 500);
                $types = str_repeat('s', count($fields));
                $stmt->bind_param($types, ...array_values($fields));
                $ok = $stmt->execute();
                $stmt->close();
                if (!$ok) admin_api_err('Update failed', 500);
            }
        }

        [$appId, $restKey, $source] = admin_push_credentials($mysqli);
        admin_api_ok([
            'onesignal_app_id' => $appId,
            'rest_key_set' => $restKey !== '',
            'rest_key_preview' => $restKey === '' ? '' : substr($restKey, 0, 4) . str_repeat('•', 12),
            'configured' => $appId !== '' && $restKey !== '',
            // 'settings' = saved in the admin panel, 'env' = read from backend/.env.
            'source' => $source,
        ]);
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
                'status' => $r['status'],
                'error' => $r['error'],
                'sent_at' => intval($r['sent_at']),
            ];
        }, $pageData['rows']);
        admin_api_ok($pageData);
    }

    // ------------------------------------------------------------------
    // push_send — broadcast to all users (manual, confirmed in the UI).
    // dry_run=1 validates + previews the payload without calling OneSignal.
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

        // Optional big-picture upload (mirrors legacy send_notification.php).
        $image = '';
        if (!empty($_FILES['image'])) {
            $image = admin_store_image($_FILES['image'], 'push') ?? '';
        }

        // Deep link: external URL wins; mobile opens data.url on tap.
        $url = $externalLink;
        if ($url === '' && $songId > 0) {
            $url = admin_abs_url('song/' . $songId); // legacy web route; app ignores non-http taps gracefully
        }

        // Resolve labels for the log + legacy data fields.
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
            'cat_id' => $catId, 'artist_id' => $artistId,
            'album_id' => $albumId, 'song_id' => $songId,
            'external_link' => $externalLink,
        ];
        if ($url !== '') $data['url'] = $url;

        // Resolve credentials (tbl_settings first, backend/.env fallback) —
        // used for both the payload and the send authorization.
        [$pushAppId, $pushRestKey, $pushSource] = admin_push_credentials($mysqli);

        $fields = [
            'app_id' => $pushAppId,
            'included_segments' => ['All'],
            'headings' => ['en' => $title],
            'contents' => ['en' => $message],
            'data' => $data,
        ];
        if ($image !== '') $fields['big_picture'] = admin_abs_url('images/' . $image);

        // Dry run: return the exact payload, log nothing, send nothing.
        if ($dryRun) {
            admin_api_ok([
                'dry_run' => true,
                'payload' => $fields,
                'target' => ['type' => $targetType, 'label' => $targetLabel],
                'source' => $pushSource,
            ]);
        }

        if ($pushAppId === '' || $pushRestKey === '') {
            admin_api_err('OneSignal is not configured — set the App ID and REST key in Settings (or backend/.env)', 422);
        }

        // Fire the broadcast (Basic auth = current OneSignal v1 convention).
        $ch = curl_init();
        curl_setopt_array($ch, [
            CURLOPT_URL => 'https://onesignal.com/api/v1/notifications',
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json; charset=utf-8',
                'Authorization: Basic ' . $pushRestKey,
            ],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_POSTFIELDS => json_encode($fields),
        ]);
        $response = curl_exec($ch);
        $curlErr = curl_error($ch);
        curl_close($ch);

        $logId = 0;
        $ok = false;
        $recipients = 0;
        $oneSignalId = '';
        $error = '';

        if ($response === false || $response === '') {
            $error = 'Network error: ' . ($curlErr ?: 'no response');
        } else {
            $parsed = json_decode($response, true);
            if (!is_array($parsed)) {
                $error = 'Invalid response from OneSignal';
            } elseif (!empty($parsed['errors'])) {
                $error = 'OneSignal: ' . implode(', ', array_map('strval', $parsed['errors']));
            } else {
                $ok = true;
                $recipients = intval($parsed['recipients'] ?? 0);
                $oneSignalId = substr((string)($parsed['id'] ?? ''), 0, 64);
            }
        }

        // Always record the attempt.
        $stmt = $mysqli->prepare(
            'INSERT INTO tbl_notifications_log
                (admin_id, title, message, image, target_type, target_id, target_label,
                 external_link, onesignal_id, recipients, status, error, sent_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        if ($stmt) {
            // admin_id is stashed by admin_api.php after auth (admin_api_require_auth).
            $adminId = intval($GLOBALS['admin_api_admin_id'] ?? 0);
            $targetId = $catId ?: ($artistId ?: ($albumId ?: $songId));
            $status = $ok ? 'sent' : 'failed';
            $sentAt = time();
            // types: i a-min d i n   => adminId, title, message, image, targetType,
            //        targetId, targetLabel, externalLink, oneSignalId, recipients, status, error, sentAt
            $stmt->bind_param(
                'issssisssissi',
                $adminId, $title, $message, $image, $targetType,
                $targetId, $targetLabel, $externalLink, $oneSignalId,
                $recipients, $status, $error, $sentAt
            );
            if (!$stmt->execute()) {
                $error = $error !== '' ? $error : 'Could not write send log';
            } else {
                $logId = intval($stmt->insert_id);
            }
            $stmt->close();
        }

        if (!$ok) admin_api_err($error !== '' ? $error : 'Send failed', 502);

        admin_api_ok([
            'log_id' => $logId,
            'recipients' => $recipients,
            'onesignal_id' => $oneSignalId,
            'target' => ['type' => $targetType, 'label' => $targetLabel],
        ]);
    }

    return true;
}
