<?php
/**
 * Admin API — content endpoints (Phase D foundation, see admin-plan.md).
 *
 * Included by admin_api.php AFTER auth has been established.
 * `admin_api_content_action()` returns false for unknown actions so the
 * router can fall through to its 404 handler; handled actions echo + exit.
 *
 * Envelope: {"success":1,"data":{...}} / {"success":0,"msg":"..."} (admin_api.php).
 *
 * Lists:      GET  ?action=list_songs|list_categories|list_artists|list_albums|
 *                    list_playlists|list_banners|list_users|list_reports|
 *                    list_suggestions|form_options|search_global
 * Writes:     POST ?action=row_save|row_delete|row_status|song_save|song_delete|
 *                    user_status|moderation_delete
 */

/** Whitelisted row tables for generic row_save / row_delete / row_status. */
function admin_row_tables(): array
{
    return [
        'categories' => [
            'table' => 'tbl_category', 'pk' => 'cid',
            'cols' => ['category_name', 'status'], 'image_col' => 'category_image',
            'required' => 'category_name',
        ],
        'artists' => [
            'table' => 'tbl_artist', 'pk' => 'id',
            'cols' => ['artist_name'], 'image_col' => 'artist_image',
            'required' => 'artist_name',
        ],
        'albums' => [
            'table' => 'tbl_album', 'pk' => 'aid',
            'cols' => ['album_name', 'status', 'artist_ids'], 'image_col' => 'album_image',
            'required' => 'album_name',
        ],
        'playlists' => [
            'table' => 'tbl_playlist', 'pk' => 'pid',
            'cols' => ['playlist_name', 'status', 'playlist_songs'], 'image_col' => 'playlist_image',
            'required' => 'playlist_name',
        ],
        'banners' => [
            'table' => 'tbl_banner', 'pk' => 'bid',
            'cols' => ['banner_title', 'banner_sort_info', 'status', 'banner_songs'],
            'image_col' => 'banner_image', 'required' => 'banner_title',
        ],
    ];
}

/** Clamp page params from the query string. */
function admin_page_params(): array
{
    $page = max(1, intval($_GET['page'] ?? 1));
    $perPage = intval($_GET['per_page'] ?? 20);
    if ($perPage < 1 || $perPage > 100) $perPage = 20;
    return [$page, $perPage];
}

/**
 * Attach picked songs to the entity row_save just created/updated.
 * Contract (row_save body): `song_ids` = [12, 15] (array) or "12,15" (CSV).
 * Per table the attach differs (mirrors how the app joins songs):
 *   categories → tbl_mp3.cat_id = cid
 *   albums     → tbl_mp3.album_id = aid
 *   artists    → artist name appended to tbl_mp3.mp3_artist CSV
 *                (the FIND_IN_SET(name, mp3_artist) contract)
 *   playlists  → tbl_playlist.playlist_songs = CSV of song ids
 * Returns how many song rows changed (0 when nothing to do).
 */
function admin_attach_songs($mysqli, string $key, int $id, $raw): int
{
    if ($raw === null || $raw === '' || $raw === []) return 0;
    $parts = is_array($raw) ? $raw : explode(',', (string) $raw);
    $ids = [];
    foreach ($parts as $part) {
        $n = intval($part);
        if ($n > 0) $ids[$n] = $n; // keyed = dedupe
    }
    if (!$ids) return 0;
    $in = implode(',', array_values($ids));

    if ($key === 'categories' || $key === 'albums') {
        $col = $key === 'categories' ? 'cat_id' : 'album_id';
        if (!$stmt = $mysqli->prepare("UPDATE tbl_mp3 SET `$col` = ? WHERE id IN ($in)")) return 0;
        $stmt->bind_param('i', $id);
        $ok = $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();
        return $ok ? max(0, $affected) : 0;
    }

    if ($key === 'artists') {
        // Songs point at artists by NAME (CSV in mp3_artist) — append ours
        // where it's missing, never clobber existing credits.
        $name = '';
        if ($stmt = $mysqli->prepare('SELECT artist_name FROM tbl_artist WHERE id = ?')) {
            $stmt->bind_param('i', $id);
            $stmt->execute();
            $stmt->bind_result($name);
            $stmt->fetch();
            $stmt->close();
        }
        $name = trim((string) $name);
        if ($name === '') return 0;
        $sql = "UPDATE tbl_mp3
                SET mp3_artist = CASE
                      WHEN mp3_artist IS NULL OR mp3_artist = '' THEN ?
                      ELSE CONCAT(mp3_artist, ',', ?) END
                WHERE id IN ($in) AND FIND_IN_SET(?, mp3_artist) = 0";
        if (!$stmt = $mysqli->prepare($sql)) return 0;
        $stmt->bind_param('sss', $name, $name, $name);
        $ok = $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();
        return $ok ? max(0, $affected) : 0;
    }

    if ($key === 'playlists') {
        // Playlist membership is a CSV of song ids on the playlist row —
        // the picker replaces it wholesale (matches the old admin forms).
        $csv = implode(',', array_values($ids));
        if (!$stmt = $mysqli->prepare('UPDATE tbl_playlist SET playlist_songs = ? WHERE pid = ?')) return 0;
        $stmt->bind_param('si', $csv, $id);
        $ok = $stmt->execute();
        $stmt->close();
        return $ok ? count($ids) : 0;
    }

    return 0;
}

/**
 * Parse the `ids=1,2,3` filter into unique positive ints (safe to inline).
 * Returns [] when the param is absent/empty, null when present but unusable
 * (caller turns that into an always-false WHERE).
 */
function admin_id_list(string $raw): ?array
{
    if (trim($raw) === '') return [];
    $ids = [];
    foreach (explode(',', $raw) as $part) {
        $n = intval(trim($part));
        if ($n > 0) $ids[] = $n;
    }
    $ids = array_slice(array_unique($ids), 0, 200);
    return $ids ? $ids : null;
}

/**
 * Append a `search` LIKE + `ids` IN filter to a WHERE builder.
 * $col must be a bare, non-user column name (e.g. 'c.cid'); ids are ints.
 */
function admin_list_filters(array &$where, string &$types, array &$vals, string $searchCol, string $idCol): void
{
    $search = trim((string)($_GET['search'] ?? ''));
    if ($search !== '' && $searchCol !== '') {
        $where[] = "$searchCol LIKE ?";
        $types .= 's';
        $vals[] = '%' . $search . '%';
    }
    if (array_key_exists('ids', $_GET)) {
        $ids = admin_id_list((string)$_GET['ids']);
        if ($ids === null) {
            $where[] = '1 = 0';
        } elseif ($ids) {
            $where[] = $idCol . ' IN (' . implode(',', $ids) . ')';
        }
    }
}

/**
 * Paginated query. $types/$vals bind to BOTH count and rows statements
 * (empty $types = plain queries). Returns the standard paging envelope.
 */
function admin_paged($mysqli, string $countSql, string $rowsSql, string $types, array $vals, int $page, int $perPage): array
{
    $total = 0;
    if ($types === '') {
        if ($res = mysqli_query($mysqli, $countSql)) {
            $row = mysqli_fetch_assoc($res);
            $total = intval($row['c'] ?? 0);
        }
    } else {
        if ($stmt = $mysqli->prepare($countSql)) {
            $stmt->bind_param($types, ...$vals);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $total = intval($row['c'] ?? 0);
            $stmt->close();
        }
    }

    $rows = [];
    $rowsSql .= ' LIMIT ' . intval($perPage) . ' OFFSET ' . intval(($page - 1) * $perPage);
    if ($types === '') {
        if ($res = mysqli_query($mysqli, $rowsSql)) {
            while ($r = mysqli_fetch_assoc($res)) $rows[] = $r;
        }
    } else {
        if ($stmt = $mysqli->prepare($rowsSql)) {
            $stmt->bind_param($types, ...$vals);
            $stmt->execute();
            $res = $stmt->get_result();
            while ($r = $res->fetch_assoc()) $rows[] = $r;
            $stmt->close();
        }
    }

    return [
        'rows' => $rows,
        'total' => $total,
        'page' => $page,
        'per_page' => $perPage,
        'total_pages' => max(1, (int)ceil($total / $perPage)),
    ];
}

/** Absolute URL for a backend-relative path (images/, uploads/). */
function admin_abs_url(string $rel): string
{
    if ($rel === '' || preg_match('#^https?://#i', $rel)) return $rel;
    return getBaseUrl() . $rel;
}

/**
 * PHP's upload limit as bytes ("2M" → 2097152). 0 when the ini value is
 * missing or unparseable.
 */
function admin_upload_limit_bytes(string $ini = 'upload_max_filesize'): int
{
    $raw = trim((string)ini_get($ini));
    if ($raw === '') return 0;
    $unit = strtolower(substr($raw, -1));
    $value = (float)$raw;
    $bytes = match ($unit) {
        'g' => $value * 1024 * 1024 * 1024,
        'm' => $value * 1024 * 1024,
        'k' => $value * 1024,
        default => $value,
    };
    return (int)$bytes;
}

/** Human-readable size for error messages (2097152 → "2 MB"). */
function admin_format_bytes(int $bytes): string
{
    if ($bytes >= 1024 * 1024) {
        $mb = $bytes / (1024 * 1024);
        return (floor($mb) === $mb ? (string)(int)$mb : number_format($mb, 1)) . ' MB';
    }
    if ($bytes >= 1024) return (int)round($bytes / 1024) . ' KB';
    return $bytes . ' bytes';
}

/**
 * Reject an oversized upload with a message an admin can act on.
 *
 * PHP reports an oversized FILE as UPLOAD_ERR_INI_SIZE; when the whole POST
 * body is over post_max_size it drops $_POST entirely and reports nothing.
 * Both used to surface as "Invalid audio content." / "Title is required",
 * which reads like a broken file rather than a size problem.
 */
function admin_guard_upload_size(?array $file, string $label): void
{
    $error = $file['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        $limit = admin_upload_limit_bytes();
        admin_api_err(
            sprintf(
                '%s is larger than the server upload limit (%s). Compress the file (96–128 kbps is plenty for a bhajan) or host it externally and paste the URL under "Hosted URL".',
                $label,
                $limit > 0 ? admin_format_bytes($limit) : 'the server limit'
            ),
            413
        );
    }

    // post_max_size exceeded: PHP throws the whole body away, so there is no
    // file error to inspect — compare Content-Length with the ini value.
    $contentLength = intval($_SERVER['CONTENT_LENGTH'] ?? 0);
    $postLimit = admin_upload_limit_bytes('post_max_size');
    if ($contentLength > 0 && $postLimit > 0 && $contentLength > $postLimit) {
        admin_api_err(
            sprintf(
                'The upload is larger than the server request limit (%s). Compress the file (96–128 kbps is plenty for a bhajan) or host it externally and paste the URL under "Hosted URL".',
                admin_format_bytes($postLimit)
            ),
            413
        );
    }
}

/**
 * Signed stream URL for an admin audition.
 *
 * user_id -1 marks the link as an admin preview: stream.php skips the
 * listener-account lookup and does NOT count the play as a download, so
 * auditioning a track in the panel never inflates the catalogue stats.
 */
function admin_stream_token(int $songId, int $ttl = 3600): string
{
    $secret = stream_secret_key();
    $expiry = time() + $ttl;
    $data = "-1|$songId|$expiry";
    $hmac = hash_hmac('sha256', $data, $secret);
    return base64_encode("$data|$hmac");
}

/**
 * Whether a song row has something playable behind it, and why not when it
 * does not. The catalog uses this to flag broken rows instead of offering a
 * play button that silently does nothing.
 */
function admin_song_audio_state(array $row): array
{
    $type = (string)($row['mp3_type'] ?? '');
    if ($type === 'server_url') {
        $url = trim((string)($row['mp3_url'] ?? ''));
        return $url === '' ? [false, 'No audio URL set'] : [true, ''];
    }

    $file = basename((string)($row['mp3_url'] ?? ''));
    if ($file === '') return [false, 'No audio file uploaded'];
    foreach (['uploads/' . $file, __DIR__ . '/../uploads/' . $file] as $path) {
        if (is_file($path)) return [true, ''];
    }
    return [false, 'Audio file is missing from the server'];
}

/** Absolute thumbnail/full image URL from a bare stored filename. */
function admin_image_url(?string $file, bool $thumb = false): string
{
    if (!$file) return '';
    return admin_abs_url(($thumb ? 'images/thumbs/' : 'images/') . $file);
}

/**
 * Store an uploaded image in images/ (+ 200x200 thumb), mirroring add_mp3.php:
 * png/jpg/jpeg only, finfo MIME check, compress non-png.
 * Returns the stored filename, or null when $file carries no new upload.
 * Failures abort with admin_api_err().
 */
function admin_store_image(array $file, string $prefix = 'img'): ?string
{
    if (!isset($file['name']) || $file['name'] === '' || ($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    // Size first: an oversized image used to fail the MIME check below and
    // report "Invalid image content.", which reads like a corrupt file.
    admin_guard_upload_size($file, 'The image');
    $allowed_ext = ['png', 'jpg', 'jpeg'];
    $allowed_mime = ['image/png', 'image/jpeg'];
    $ext = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, $allowed_ext, true)) {
        admin_api_err('Invalid image type. Allowed: png, jpg, jpeg', 422);
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $realMime = $finfo->file($file['tmp_name']);
    if (!in_array($realMime, $allowed_mime, true)) {
        admin_api_err('Invalid image content.', 422);
    }
    if (($file['size'] ?? 0) <= 0) {
        admin_api_err('Empty image upload.', 422);
    }

    $name = rand(0, 99999) . '_' . $prefix . '_img.' . $ext;
    $dest = 'images/' . $name;
    if ($ext === 'png') {
        if (!move_uploaded_file($file['tmp_name'], $dest)) admin_api_err('Image upload failed.', 500);
    } elseif (function_exists('imagecreatetruecolor')) {
        if (!compress_image($file['tmp_name'], $dest, 80)) admin_api_err('Image processing failed.', 500);
    } else {
        // GD unavailable — store the original rather than fataling.
        if (!move_uploaded_file($file['tmp_name'], $dest)) admin_api_err('Image upload failed.', 500);
    }
    if (function_exists('imagecreatetruecolor')) {
        @create_thumb_image($dest, 'images/thumbs/' . $name, 200, 200);
    }
    return $name;
}

/** Absolute file URL for a song row (local vs remote). */
function admin_song_file_url(array $row): string
{
    if (($row['mp3_type'] ?? '') === 'server_url') {
        return $row['mp3_url'] ?? '';
    }
    $file = basename((string)($row['mp3_url'] ?? ''));
    return $file === '' ? '' : admin_abs_url('uploads/' . $file);
}

/** Shape a tbl_mp3 row for the UI. */
function admin_map_song(array $r): array
{
    [$audioOk, $audioNote] = admin_song_audio_state($r);
    return [
        'id' => intval($r['id']),
        'cat_id' => intval($r['cat_id'] ?? 0),
        'album_id' => intval($r['album_id'] ?? 0),
        'category_name' => $r['category_name'] ?? '',
        'mp3_type' => $r['mp3_type'] ?? '',
        'mp3_title' => $r['mp3_title'] ?? '',
        'mp3_url' => $r['mp3_url'] ?? '',
        'stream_url' => admin_song_file_url($r),
        // Can this row actually be played? The panel shows a "file missing"
        // badge instead of a play button that would do nothing.
        'audio_ok' => $audioOk,
        'audio_note' => $audioNote,
        'mp3_thumbnail' => $r['mp3_thumbnail'] ?? '',
        'thumbnail' => admin_image_url($r['mp3_thumbnail'] ?? ''),
        'thumbnail_thumb' => admin_image_url($r['mp3_thumbnail'] ?? '', true),
        'mp3_duration' => $r['mp3_duration'] ?? '',
        'mp3_artist' => $r['mp3_artist'] ?? '',
        'mp3_description' => $r['mp3_description'] ?? '',
        'status' => intval($r['status'] ?? 1),
        'total_views' => intval($r['total_views'] ?? 0),
        'total_download' => intval($r['total_download'] ?? 0),
        'rate_avg' => intval($r['rate_avg'] ?? 0),
    ];
}

/**
 * Content action router. Returns false when the action is not a content
 * action (caller falls through to 404); handles + exits otherwise.
 */
function admin_api_content_action($mysqli, string $action, string $method): bool
{
    $handled = [
        'list_songs', 'list_categories', 'list_artists', 'list_albums',
        'list_playlists', 'list_banners', 'list_users', 'list_reports',
        'list_suggestions', 'form_options', 'search_global',
        'row_save', 'row_delete', 'row_status', 'song_save', 'song_delete',
        'user_status', 'moderation_delete', 'song_audio',
    ];
    if (!in_array($action, $handled, true)) return false;

    $isGet = $method === 'GET';
    $isPost = $method === 'POST';
    if ((in_array($action, ['row_save', 'row_delete', 'row_status', 'song_save', 'song_delete', 'user_status', 'moderation_delete'], true) && !$isPost) ||
        (strpos($action, 'list_') === 0 && !$isGet) ||
        ($action === 'song_audio' && !$isGet) ||
        (($action === 'form_options' || $action === 'search_global') && !$isGet)) {
        admin_api_err('Method not allowed', 405);
    }

    // ------------------------------------------------------------------
    // AUDITION: a fresh, playable URL for one song
    // ------------------------------------------------------------------
    //
    // The catalog list cannot carry the URL: local files are streamed through
    // a signed, expiring stream.php link, so the panel asks for one when the
    // admin actually presses play.
    if ($action === 'song_audio') {
        $songId = intval($_GET['id'] ?? 0);
        if ($songId <= 0) admin_api_err('Missing song id', 422);

        $stmt = $mysqli->prepare('SELECT id, mp3_title, mp3_type, mp3_url, status FROM tbl_mp3 WHERE id = ? LIMIT 1');
        if (!$stmt) admin_api_err('Database error', 500);
        $stmt->bind_param('i', $songId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        if (!$row) admin_api_err('Song not found', 404);

        // Unpublished songs are not streamed (stream.php refuses them), so the
        // panel says so up front instead of firing a request that 404s.
        if (intval($row['status']) !== 1) {
            admin_api_err('This song is not published yet — publish it before auditioning.', 409);
        }

        if ((string)$row['mp3_type'] === 'server_url') {
            $url = trim((string)$row['mp3_url']);
            if ($url === '') admin_api_err('This song has no audio URL', 422);
            admin_api_ok([
                'url' => $url,
                'type' => 'server_url',
                'title' => $row['mp3_title'],
            ]);
        }

        $file = basename((string)$row['mp3_url']);
        if ($file === '') admin_api_err('This song has no audio file', 422);
        $exists = false;
        foreach (['uploads/' . $file, __DIR__ . '/../uploads/' . $file] as $path) {
            if (is_file($path)) { $exists = true; break; }
        }
        if (!$exists) admin_api_err('The audio file is missing from the server', 404);

        admin_api_ok([
            'url' => admin_abs_url('stream.php?token=' . urlencode(admin_stream_token($songId))),
            'type' => 'local',
            'title' => $row['mp3_title'],
        ]);
    }

    // ------------------------------------------------------------------
    // LIST: songs (paginated, searchable, filterable)
    // ------------------------------------------------------------------
    if ($action === 'list_songs') {
        [$page, $perPage] = admin_page_params();
        $search = trim((string)($_GET['search'] ?? ''));
        $catId = intval($_GET['cat_id'] ?? 0);
        $albumId = intval($_GET['album_id'] ?? 0);
        $status = (isset($_GET['status']) && $_GET['status'] !== '') ? intval($_GET['status']) : -1;

        $where = [];
        $types = '';
        $vals = [];
        if ($search !== '') {
            $where[] = '(m.mp3_title LIKE ? OR m.mp3_artist LIKE ? OR c.category_name LIKE ?)';
            $like = '%' . $search . '%';
            $types .= 'sss';
            $vals[] = $like;
            $vals[] = $like;
            $vals[] = $like;
        }
        if ($catId > 0) {
            $where[] = 'm.cat_id = ?';
            $types .= 'i';
            $vals[] = $catId;
        }
        if ($albumId > 0) {
            $where[] = 'm.album_id = ?';
            $types .= 'i';
            $vals[] = $albumId;
        }
        if ($status >= 0) {
            $where[] = 'm.status = ?';
            $types .= 'i';
            $vals[] = $status;
        }
        if (array_key_exists('ids', $_GET)) {
            $ids = admin_id_list((string)$_GET['ids']);
            if ($ids === null) {
                $where[] = '1 = 0';
            } elseif ($ids) {
                $where[] = 'm.id IN (' . implode(',', $ids) . ')';
            }
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';

        $from = 'tbl_mp3 m LEFT JOIN tbl_category c ON c.cid = m.cat_id';
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM $from$whereSql",
            "SELECT m.*, c.category_name FROM $from$whereSql ORDER BY m.id DESC",
            $types, $vals, $page, $perPage
        );
        $pageData['rows'] = array_map('admin_map_song', $pageData['rows']);
        admin_api_ok($pageData);
    }

    // ------------------------------------------------------------------
    // LIST: small tables (paged + searchable + ?ids= lookup)
    // ------------------------------------------------------------------
    if ($action === 'list_categories') {
        [$page, $perPage] = admin_page_params();
        $where = [];
        $types = '';
        $vals = [];
        admin_list_filters($where, $types, $vals, 'c.category_name', 'c.cid');
        // Optional status filter (feeds the Visible/Hidden chips in the admin UI).
        $status = $_GET['status'] ?? '';
        if ($status === '0' || $status === '1') {
            $where[] = 'c.status = ?';
            $types .= 'i';
            $vals[] = intval($status);
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_category c$whereSql",
            "SELECT c.cid AS id, c.category_name, c.category_image, c.status,
                    COUNT(m.id) AS song_count
             FROM tbl_category c
             LEFT JOIN tbl_mp3 m ON m.cat_id = c.cid
             $whereSql
             GROUP BY c.cid, c.category_name, c.category_image, c.status
             ORDER BY c.cid DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['image'] = admin_image_url($r['category_image']);
            $r['status'] = intval($r['status']);
            $r['song_count'] = intval($r['song_count']);
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_artists') {
        [$page, $perPage] = admin_page_params();
        $where = [];
        $types = '';
        $vals = [];
        admin_list_filters($where, $types, $vals, 'a.artist_name', 'a.id');
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        // Artists link to songs through their albums (tbl_album.artist_ids is a
        // CSV of artist ids), so track/play totals and the latest release are
        // aggregated across the artist's albums.
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_artist a$whereSql",
            "SELECT a.id, a.artist_name, a.artist_image,
                    COUNT(DISTINCT m.id) AS song_count,
                    COALESCE(SUM(m.total_views), 0) AS play_count,
                    GROUP_CONCAT(DISTINCT al.album_name ORDER BY al.album_name SEPARATOR ' | ') AS album_names,
                    SUBSTRING_INDEX(GROUP_CONCAT(m.mp3_title ORDER BY m.id DESC SEPARATOR ','), ',', 1) AS latest_track
             FROM tbl_artist a
             LEFT JOIN tbl_album al ON FIND_IN_SET(a.id, al.artist_ids) > 0
             LEFT JOIN tbl_mp3 m ON m.album_id = al.aid
             $whereSql
             GROUP BY a.id, a.artist_name, a.artist_image
             ORDER BY a.id DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['image'] = admin_image_url($r['artist_image']);
            $r['song_count'] = intval($r['song_count']);
            $r['play_count'] = intval($r['play_count']);
            $r['album_names'] = (string)($r['album_names'] ?? '');
            $r['latest_track'] = (string)($r['latest_track'] ?? '');
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_albums') {
        [$page, $perPage] = admin_page_params();
        $where = [];
        $types = '';
        $vals = [];
        admin_list_filters($where, $types, $vals, 'al.album_name', 'al.aid');
        $status = $_GET['status'] ?? '';
        if ($status === '0' || $status === '1') {
            $where[] = 'al.status = ?';
            $types .= 'i';
            $vals[] = intval($status);
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        // Songs attach through tbl_mp3.album_id and artists through the album's
        // CSV artist_ids, so play totals / latest track are scalar subqueries
        // (survive the join) while names use GROUP_CONCAT.
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_album al$whereSql",
            "SELECT al.aid AS id, al.album_name, al.album_image, al.artist_ids, al.status,
                    COUNT(DISTINCT m.id) AS song_count,
                    (SELECT COALESCE(SUM(m2.total_views), 0) FROM tbl_mp3 m2 WHERE m2.album_id = al.aid) AS play_count,
                    GROUP_CONCAT(DISTINCT a.artist_name ORDER BY a.artist_name SEPARATOR ' | ') AS artist_names,
                    (SELECT m3.mp3_title FROM tbl_mp3 m3 WHERE m3.album_id = al.aid ORDER BY m3.id DESC LIMIT 1) AS latest_track
             FROM tbl_album al
             LEFT JOIN tbl_mp3 m ON m.album_id = al.aid
             LEFT JOIN tbl_artist a ON FIND_IN_SET(a.id, al.artist_ids) > 0
             $whereSql
             GROUP BY al.aid, al.album_name, al.album_image, al.artist_ids, al.status
             ORDER BY al.aid DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['image'] = admin_image_url($r['album_image']);
            $r['status'] = intval($r['status']);
            $r['song_count'] = intval($r['song_count']);
            $r['play_count'] = intval($r['play_count']);
            $r['artist_names'] = (string)($r['artist_names'] ?? '');
            $r['latest_track'] = (string)($r['latest_track'] ?? '');
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_playlists') {
        [$page, $perPage] = admin_page_params();
        $where = [];
        $types = '';
        $vals = [];
        admin_list_filters($where, $types, $vals, 'pl.playlist_name', 'pl.pid');
        $status = $_GET['status'] ?? '';
        if ($status === '0' || $status === '1') {
            $where[] = 'pl.status = ?';
            $types .= 'i';
            $vals[] = intval($status);
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        // Playlist songs are a CSV of tbl_mp3 ids — join them to count real
        // tracks, sum audience plays and surface the three newest titles.
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_playlist pl$whereSql",
            "SELECT pl.pid AS id, pl.playlist_name, pl.playlist_image, pl.playlist_songs, pl.status,
                    COUNT(DISTINCT m.id) AS song_count,
                    COALESCE(SUM(m.total_views), 0) AS play_count,
                    SUBSTRING_INDEX(GROUP_CONCAT(m.mp3_title ORDER BY m.id DESC SEPARATOR ' | '), ' | ', 3) AS sample_tracks
             FROM tbl_playlist pl
             LEFT JOIN tbl_mp3 m ON FIND_IN_SET(m.id, pl.playlist_songs) > 0
             $whereSql
             GROUP BY pl.pid, pl.playlist_name, pl.playlist_image, pl.playlist_songs, pl.status
             ORDER BY pl.pid DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['image'] = admin_image_url($r['playlist_image']);
            $r['song_count'] = intval($r['song_count']);
            $r['play_count'] = intval($r['play_count']);
            $r['sample_tracks'] = (string)($r['sample_tracks'] ?? '');
            $r['status'] = intval($r['status']);
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_banners') {
        [$page, $perPage] = admin_page_params();
        $where = [];
        $types = '';
        $vals = [];
        admin_list_filters($where, $types, $vals, 'b.banner_title', 'b.bid');
        $status = $_GET['status'] ?? '';
        if ($status === '0' || $status === '1') {
            $where[] = 'b.status = ?';
            $types .= 'i';
            $vals[] = intval($status);
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        // Banner songs are a CSV of tbl_mp3 ids — join them to count linked
        // tracks, sum audience plays and surface the newest titles.
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_banner b$whereSql",
            "SELECT b.bid AS id, b.banner_title, b.banner_sort_info, b.banner_image, b.banner_songs, b.status,
                    COUNT(DISTINCT m.id) AS song_count,
                    COALESCE(SUM(m.total_views), 0) AS play_count,
                    SUBSTRING_INDEX(GROUP_CONCAT(m.mp3_title ORDER BY m.id DESC SEPARATOR ' | '), ' | ', 3) AS sample_tracks
             FROM tbl_banner b
             LEFT JOIN tbl_mp3 m ON FIND_IN_SET(m.id, b.banner_songs) > 0
             $whereSql
             GROUP BY b.bid, b.banner_title, b.banner_sort_info, b.banner_image, b.banner_songs, b.status
             ORDER BY b.bid DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['image'] = admin_image_url($r['banner_image']);
            $r['song_count'] = intval($r['song_count']);
            $r['play_count'] = intval($r['play_count']);
            $r['sample_tracks'] = (string)($r['sample_tracks'] ?? '');
            $r['status'] = intval($r['status']);
        }
        unset($r);
        admin_api_ok($pageData);
    }

    // ------------------------------------------------------------------
    // LIST: users / reports / suggestions (paginated)
    // ------------------------------------------------------------------
    if ($action === 'list_users') {
        [$page, $perPage] = admin_page_params();
        $search = trim((string)($_GET['search'] ?? ''));
        $status = (isset($_GET['status']) && $_GET['status'] !== '') ? intval($_GET['status']) : -1;
        $where = ' WHERE id <> 0';
        $types = '';
        $vals = [];
        if ($search !== '') {
            $where .= ' AND (name LIKE ? OR email LIKE ?)';
            $types .= 'ss';
            $like = '%' . $search . '%';
            $vals[] = $like;
            $vals[] = $like;
        }
        if ($status >= 0) {
            $where .= ' AND status = ?';
            $types .= 'i';
            $vals[] = $status;
        }
        $pageData = admin_paged(
            $mysqli,
            "SELECT COUNT(*) AS c FROM tbl_users$where",
            "SELECT id, user_type, name, email, phone, registered_on, status FROM tbl_users$where ORDER BY id DESC",
            $types, $vals, $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['registered_on'] = intval($r['registered_on']);
            $r['status'] = intval($r['status']);
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_reports') {
        [$page, $perPage] = admin_page_params();
        $pageData = admin_paged(
            $mysqli,
            'SELECT COUNT(*) AS c FROM tbl_reports',
            "SELECT r.id, r.song_id, r.user_id, r.report, m.mp3_title, u.name AS user_name
             FROM tbl_reports r
             LEFT JOIN tbl_mp3 m ON m.id = r.song_id
             LEFT JOIN tbl_users u ON u.id = r.user_id
             ORDER BY r.id DESC",
            '', [], $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['song_id'] = intval($r['song_id']);
            $r['user_id'] = intval($r['user_id']);
        }
        unset($r);
        admin_api_ok($pageData);
    }

    if ($action === 'list_suggestions') {
        [$page, $perPage] = admin_page_params();
        $pageData = admin_paged(
            $mysqli,
            'SELECT COUNT(*) AS c FROM tbl_song_suggest',
            "SELECT s.id, s.user_id, s.song_title, s.song_image, s.message, u.name AS user_name, u.email AS user_email
             FROM tbl_song_suggest s
             LEFT JOIN tbl_users u ON u.id = s.user_id
             ORDER BY s.id DESC",
            '', [], $page, $perPage
        );
        foreach ($pageData['rows'] as &$r) {
            $r['id'] = intval($r['id']);
            $r['user_id'] = intval($r['user_id']);
            $r['image'] = $r['song_image'] ? admin_image_url($r['song_image']) : '';
        }
        unset($r);
        admin_api_ok($pageData);
    }

    // ------------------------------------------------------------------
    // form_options — categories + albums + artists for forms/sheets in one call
    // ------------------------------------------------------------------
    if ($action === 'form_options') {
        $categories = $albums = $artists = [];
        if ($res = mysqli_query($mysqli, 'SELECT cid AS id, category_name FROM tbl_category WHERE status = 1 ORDER BY category_name')) {
            while ($r = mysqli_fetch_assoc($res)) $categories[] = ['id' => intval($r['id']), 'name' => $r['category_name']];
        }
        if ($res = mysqli_query($mysqli, 'SELECT aid AS id, album_name FROM tbl_album WHERE status = 1 ORDER BY album_name')) {
            while ($r = mysqli_fetch_assoc($res)) $albums[] = ['id' => intval($r['id']), 'name' => $r['album_name']];
        }
        if ($res = mysqli_query($mysqli, 'SELECT id, artist_name FROM tbl_artist ORDER BY artist_name')) {
            while ($r = mysqli_fetch_assoc($res)) $artists[] = ['id' => intval($r['id']), 'name' => $r['artist_name']];
        }
        admin_api_ok(['categories' => $categories, 'albums' => $albums, 'artists' => $artists]);
    }

    // ------------------------------------------------------------------
    // search_global — feeds gooey-search / search-modal / command palette
    // ------------------------------------------------------------------
    if ($action === 'search_global') {
        $q = trim((string)($_GET['q'] ?? ''));
        if ($q === '') admin_api_ok(['songs' => [], 'users' => [], 'categories' => []]);

        $like = '%' . $q . '%';
        $songs = [];
        $users = [];
        $cats = [];

        $stmt = $mysqli->prepare('SELECT id, mp3_title, mp3_thumbnail FROM tbl_mp3 WHERE mp3_title LIKE ? ORDER BY id DESC LIMIT 8');
        if ($stmt) {
            $stmt->bind_param('s', $like);
            $stmt->execute();
            $res = $stmt->get_result();
            while ($r = $res->fetch_assoc()) {
                $songs[] = [
                    'id' => intval($r['id']),
                    'title' => $r['mp3_title'],
                    'thumbnail' => admin_image_url($r['mp3_thumbnail'], true),
                ];
            }
            $stmt->close();
        }

        $stmt = $mysqli->prepare("SELECT id, name, email FROM tbl_users WHERE id <> 0 AND (name LIKE ? OR email LIKE ?) ORDER BY id DESC LIMIT 5");
        if ($stmt) {
            $stmt->bind_param('ss', $like, $like);
            $stmt->execute();
            $res = $stmt->get_result();
            while ($r = $res->fetch_assoc()) {
                $users[] = ['id' => intval($r['id']), 'name' => $r['name'], 'email' => $r['email']];
            }
            $stmt->close();
        }

        $stmt = $mysqli->prepare('SELECT cid AS id, category_name FROM tbl_category WHERE category_name LIKE ? LIMIT 5');
        if ($stmt) {
            $stmt->bind_param('s', $like);
            $stmt->execute();
            $res = $stmt->get_result();
            while ($r = $res->fetch_assoc()) {
                $cats[] = ['id' => intval($r['id']), 'name' => $r['category_name']];
            }
            $stmt->close();
        }

        admin_api_ok(['songs' => $songs, 'users' => $users, 'categories' => $cats]);
    }

    // ------------------------------------------------------------------
    // row_save — generic create/update for whitelisted tables (Sheet forms)
    // ------------------------------------------------------------------
    if ($action === 'row_save') {
        $body = admin_api_body();
        $key = (string)($body['table'] ?? '');
        $map = admin_row_tables();
        if (!isset($map[$key])) admin_api_err('Unknown table', 400);
        $cfg = $map[$key];
        $id = intval($body['id'] ?? 0);

        $fields = [];
        foreach ($cfg['cols'] as $col) {
            if (array_key_exists($col, $body)) {
                $fields[$col] = is_numeric($body[$col]) && in_array($col, ['status'], true)
                    ? intval($body[$col])
                    : trim((string)$body[$col]);
            }
        }
        if (!isset($fields[$cfg['required']]) || $fields[$cfg['required']] === '') {
            admin_api_err('Missing required field: ' . $cfg['required'], 422);
        }

        // Optional image upload (multipart only).
        if (!empty($_FILES['image'])) {
            $stored = admin_store_image($_FILES['image'], $key);
            if ($stored !== null) $fields[$cfg['image_col']] = $stored;
        }

        if ($id > 0) {
            if (!$fields) admin_api_err('Nothing to update', 422);
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($fields)));
            $sql = "UPDATE `{$cfg['table']}` SET $set WHERE `{$cfg['pk']}` = ?";
            if (!$stmt = $mysqli->prepare($sql)) admin_api_err('Update failed', 500);
            $types = '';
            $vals = [];
            foreach ($fields as $v) {
                $types .= is_int($v) ? 'i' : 's';
                $vals[] = $v;
            }
            $types .= 'i';
            $vals[] = $id;
            $stmt->bind_param($types, ...$vals);
            $ok = $stmt->execute();
            $stmt->close();
            if (!$ok) admin_api_err('Update failed', 500);
            // Optional song attach (multi-select picker in the edit sheet).
            $attached = array_key_exists('song_ids', $body)
                ? admin_attach_songs($mysqli, $key, $id, $body['song_ids'])
                : 0;
            admin_api_ok(['id' => $id, 'updated' => true, 'attached' => $attached]);
        }

        // Insert
        $cols = array_keys($fields);
        $sql = "INSERT INTO `{$cfg['table']}` (`" . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')';
        if (!$stmt = $mysqli->prepare($sql)) admin_api_err('Insert failed', 500);
        $types = '';
        $vals = [];
        foreach ($fields as $v) {
            $types .= is_int($v) ? 'i' : 's';
            $vals[] = $v;
        }
        $stmt->bind_param($types, ...$vals);
        $ok = $stmt->execute();
        $newId = intval($stmt->insert_id);
        $stmt->close();
        if (!$ok) admin_api_err('Insert failed', 500);
        $attached = array_key_exists('song_ids', $body)
            ? admin_attach_songs($mysqli, $key, $newId, $body['song_ids'])
            : 0;
        admin_api_ok(['id' => $newId, 'created' => true, 'attached' => $attached], 201);
    }

    // ------------------------------------------------------------------
    // row_delete / row_status
    // ------------------------------------------------------------------
    if ($action === 'row_delete') {
        $body = admin_api_body();
        $key = (string)($body['table'] ?? '');
        $map = admin_row_tables();
        if (!isset($map[$key])) admin_api_err('Unknown table', 400);
        $cfg = $map[$key];
        $id = intval($body['id'] ?? 0);
        if ($id <= 0) admin_api_err('Missing id', 422);

        $stmt = $mysqli->prepare("DELETE FROM `{$cfg['table']}` WHERE `{$cfg['pk']}` = ?");
        if (!$stmt) admin_api_err('Delete failed', 500);
        $stmt->bind_param('i', $id);
        $ok = $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();
        if (!$ok) admin_api_err('Delete failed', 500);
        admin_api_ok(['id' => $id, 'deleted' => $affected > 0]);
    }

    if ($action === 'row_status') {
        $body = admin_api_body();
        $key = (string)($body['table'] ?? '');
        $map = admin_row_tables();
        if (!isset($map[$key])) admin_api_err('Unknown table', 400);
        $cfg = $map[$key];
        if (!in_array('status', $cfg['cols'], true)) admin_api_err('Table has no status column', 400);
        $id = intval($body['id'] ?? 0);
        $status = intval($body['status'] ?? 0);
        if ($id <= 0) admin_api_err('Missing id', 422);

        $stmt = $mysqli->prepare("UPDATE `{$cfg['table']}` SET status = ? WHERE `{$cfg['pk']}` = ?");
        if (!$stmt) admin_api_err('Update failed', 500);
        $stmt->bind_param('ii', $status, $id);
        $ok = $stmt->execute();
        $stmt->close();
        if (!$ok) admin_api_err('Update failed', 500);
        admin_api_ok(['id' => $id, 'status' => $status]);
    }

    // ------------------------------------------------------------------
    // song_save — multipart create/update mirroring add_mp3.php
    // ------------------------------------------------------------------
    if ($action === 'song_save') {
        $body = admin_api_body();
        // A body over post_max_size is dropped by PHP before the handler
        // runs, so $_POST is empty and every field looks "missing". Say what
        // actually happened instead of "Title is required".
        admin_guard_upload_size(null, 'The upload');
        $id = intval($body['id'] ?? 0);
        $title = trim((string)($body['mp3_title'] ?? ''));
        $catId = intval($body['cat_id'] ?? 0);
        $albumId = intval($body['album_id'] ?? 0);
        $mp3Type = (string)($body['mp3_type'] ?? 'server_url');
        if (!in_array($mp3Type, ['server_url', 'local'], true)) $mp3Type = 'server_url';
        $status = intval($body['status'] ?? 1);
        $duration = trim((string)($body['mp3_duration'] ?? '')) ?: '-';
        $artist = is_array($body['mp3_artist'] ?? null) ? implode(',', $body['mp3_artist']) : trim((string)($body['mp3_artist'] ?? ''));
        $description = trim((string)($body['mp3_description'] ?? ''));
        $url = trim((string)($body['mp3_url'] ?? ''));

        if ($title === '') admin_api_err('Title is required', 422);
        if ($catId <= 0) admin_api_err('Category is required', 422);

        // Fetch existing row on update (keeps file fields when no new upload).
        $existing = null;
        if ($id > 0) {
            $stmt = $mysqli->prepare('SELECT id, mp3_url, mp3_thumbnail FROM tbl_mp3 WHERE id = ? LIMIT 1');
            if ($stmt) {
                $stmt->bind_param('i', $id);
                $stmt->execute();
                $existing = $stmt->get_result()->fetch_assoc();
                $stmt->close();
            }
            if (!$existing) admin_api_err('Song not found', 404);
        }

        // --- Audio source ---
        if ($mp3Type === 'local') {
            $hasFile = isset($_FILES['mp3_local']) && ($_FILES['mp3_local']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
            if ($hasFile) {
                // Size before the MIME check: an oversized file used to be
                // reported as "Invalid audio content.".
                admin_guard_upload_size($_FILES['mp3_local'], 'The audio file');
                $allowedExt = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
                $allowedMime = ['audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/flac'];
                $ext = strtolower(pathinfo((string)$_FILES['mp3_local']['name'], PATHINFO_EXTENSION));
                if (!in_array($ext, $allowedExt, true)) admin_api_err('Invalid audio type. Allowed: mp3, wav, ogg, m4a, aac, flac', 422);
                $finfo = new finfo(FILEINFO_MIME_TYPE);
                $realMime = $finfo->file($_FILES['mp3_local']['tmp_name']);
                if (!in_array($realMime, $allowedMime, true)) admin_api_err('Invalid audio content.', 422);
                if ($_FILES['mp3_local']['size'] <= 0) admin_api_err('Empty audio upload.', 422);

                $storedName = rand(0, 99999) . '_' . sanitize_filename((string)$_FILES['mp3_local']['name']);
                if (!move_uploaded_file($_FILES['mp3_local']['tmp_name'], 'uploads/' . $storedName)) {
                    admin_api_err('Audio upload failed.', 500);
                }
                $url = $storedName;
            } elseif ($id > 0 && $existing) {
                $url = (string)$existing['mp3_url']; // keep stored file
            } else {
                admin_api_err('Audio file is required for server-stored songs', 422);
            }
        } else {
            $mp3Type = 'server_url';
            if ($url === '' && $id > 0 && $existing) $url = (string)$existing['mp3_url'];
            if ($url === '') admin_api_err('Audio URL is required', 422);
        }

        // --- Thumbnail (optional) ---
        $thumbnail = $id > 0 && $existing ? (string)$existing['mp3_thumbnail'] : '';
        $newThumb = admin_store_image($_FILES['mp3_thumbnail'] ?? [], 'song');
        if ($newThumb !== null) $thumbnail = $newThumb;

        $fields = [
            'cat_id' => $catId,
            'album_id' => $albumId,
            'mp3_type' => $mp3Type,
            'mp3_title' => $title,
            'mp3_url' => $url,
            'mp3_thumbnail' => $thumbnail,
            'mp3_duration' => $duration,
            'mp3_artist' => $artist,
            'mp3_description' => $description,
            'status' => $status,
        ];

        $types = '';
        foreach ($fields as $v) {
            $types .= is_int($v) ? 'i' : 's';
        }

        if ($id > 0) {
            $set = implode(', ', array_map(fn($c) => "`$c` = ?", array_keys($fields)));
            if (!$stmt = $mysqli->prepare("UPDATE tbl_mp3 SET $set WHERE id = ?")) admin_api_err('Update failed', 500);
            $updateTypes = $types . 'i';
            $vals = array_values($fields);
            $vals[] = $id;
            $stmt->bind_param($updateTypes, ...$vals);
            $ok = $stmt->execute();
            $stmt->close();
            if (!$ok) admin_api_err('Update failed', 500);
            admin_api_ok(['id' => $id, 'updated' => true]);
        }

        $cols = array_keys($fields);
        $sql = 'INSERT INTO tbl_mp3 (`' . implode('`,`', $cols) . '`) VALUES (' . implode(',', array_fill(0, count($cols), '?')) . ')';
        if (!$stmt = $mysqli->prepare($sql)) admin_api_err('Insert failed', 500);
        $vals = array_values($fields);
        $stmt->bind_param($types, ...$vals);
        $ok = $stmt->execute();
        $newId = intval($stmt->insert_id);
        $stmt->close();
        if (!$ok) admin_api_err('Insert failed', 500);
        admin_api_ok(['id' => $newId, 'created' => true], 201);
    }

    if ($action === 'song_delete') {
        $body = admin_api_body();
        $id = intval($body['id'] ?? 0);
        if ($id <= 0) admin_api_err('Missing id', 422);
        $stmt = $mysqli->prepare('DELETE FROM tbl_mp3 WHERE id = ?');
        if (!$stmt) admin_api_err('Delete failed', 500);
        $stmt->bind_param('i', $id);
        $ok = $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();
        if (!$ok) admin_api_err('Delete failed', 500);
        admin_api_ok(['id' => $id, 'deleted' => $affected > 0]);
    }

    // ------------------------------------------------------------------
    // user_status / moderation_delete
    // ------------------------------------------------------------------
    if ($action === 'user_status') {
        $body = admin_api_body();
        $id = intval($body['id'] ?? 0);
        $status = intval($body['status'] ?? 0);
        if ($id <= 0) admin_api_err('Missing id', 422);
        $stmt = $mysqli->prepare('UPDATE tbl_users SET status = ? WHERE id = ? AND id <> 0');
        if (!$stmt) admin_api_err('Update failed', 500);
        $stmt->bind_param('ii', $status, $id);
        $ok = $stmt->execute();
        $stmt->close();
        if (!$ok) admin_api_err('Update failed', 500);
        admin_api_ok(['id' => $id, 'status' => $status]);
    }

    if ($action === 'moderation_delete') {
        $body = admin_api_body();
        $type = (string)($body['type'] ?? '');
        $id = intval($body['id'] ?? 0);
        if ($id <= 0) admin_api_err('Missing id', 422);
        $table = $type === 'report' ? 'tbl_reports' : ($type === 'suggestion' ? 'tbl_song_suggest' : null);
        if ($table === null) admin_api_err('Unknown moderation type', 400);
        $stmt = $mysqli->prepare("DELETE FROM `$table` WHERE id = ?");
        if (!$stmt) admin_api_err('Delete failed', 500);
        $stmt->bind_param('i', $id);
        $ok = $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();
        if (!$ok) admin_api_err('Delete failed', 500);
        admin_api_ok(['id' => $id, 'deleted' => $affected > 0]);
    }

    return true;
}
