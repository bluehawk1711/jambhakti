<?php
/**
 * User-created playlists — the cross-platform counterpart to the editorial
 * tbl_playlist tables. Created from the mobile app and the web player alike,
 * so a playlist made on one platform shows up on the other (both clients used
 * to keep their own local copy: SQLite on mobile, localStorage on web).
 *
 * Dispatched from api.php after checkSignSalt() has validated the request:
 *   user_playlists        {user_id}                 -> all playlists + songs
 *   user_playlist_songs   {user_id, playlist_id}    -> one playlist + songs
 *   create_user_playlist  {user_id, name}           -> playlist_id
 *   rename_user_playlist  {user_id, playlist_id, name}
 *   delete_user_playlist  {user_id, playlist_id}
 *   add_user_playlist_songs     {user_id, playlist_id, song_ids}   (array|csv)
 *   remove_user_playlist_song   {user_id, playlist_id, song_id}
 *   reorder_user_playlist       {user_id, playlist_id, order}      (array|csv)
 *
 * Song rows use the exact shape of the editorial playlist_songs handler so
 * both clients can feed them through their existing adapters.
 */

/** Accept params sent either as a real array or a comma-separated string. */
function upl_id_list($value): array
{
    if (is_array($value)) {
        $parts = $value;
    } else {
        $parts = explode(',', (string)$value);
    }
    $ids = [];
    foreach ($parts as $p) {
        $n = intval($p);
        if ($n > 0) $ids[] = $n;
    }
    return $ids;
}

/**
 * Older production databases predate the shared playlist feature: the tables
 * exist only in install/database.sql, not in any migration. Creating them on
 * the first create request makes a code-only deploy work immediately; the
 * canonical schema still lives in migrations/010 for planned upgrades.
 */
function upl_ensure_tables($mysqli): void
{
    $mysqli->query(
        "CREATE TABLE IF NOT EXISTS `tbl_user_playlists` (
            `id` int NOT NULL AUTO_INCREMENT,
            `user_id` int NOT NULL,
            `playlist_name` varchar(191) NOT NULL,
            `created_at` int NOT NULL DEFAULT 0,
            `updated_at` int NOT NULL DEFAULT 0,
            PRIMARY KEY (`id`),
            KEY `idx_user` (`user_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
    $mysqli->query(
        "CREATE TABLE IF NOT EXISTS `tbl_user_playlist_songs` (
            `id` int NOT NULL AUTO_INCREMENT,
            `playlist_id` int NOT NULL,
            `song_id` int NOT NULL,
            `position` int NOT NULL DEFAULT 0,
            `added_at` int NOT NULL DEFAULT 0,
            PRIMARY KEY (`id`),
            KEY `idx_playlist` (`playlist_id`),
            KEY `idx_song` (`song_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
    );
}

/** Ownership check — a user may only touch their own playlists. Returns row or null. */
function upl_owned_playlist($mysqli, int $playlistId, int $userId, bool $lock = false)
{
    $row = null;
    $stmt = $mysqli->prepare(
        "SELECT id, user_id, playlist_name, created_at, updated_at
         FROM tbl_user_playlists WHERE id = ? AND user_id = ? LIMIT 1" .
        ($lock ? " FOR UPDATE" : "")
    );
    if (!$stmt) return null;
    $stmt->bind_param('ii', $playlistId, $userId);
    $stmt->execute();
    $res = $stmt->get_result();
    if ($res) $row = $res->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

/** Song ids of a playlist in position order. */
function upl_song_ids($mysqli, int $playlistId, bool $throwOnFailure = false): array
{
    $ids = [];
    $stmt = $mysqli->prepare(
        "SELECT song_id FROM tbl_user_playlist_songs
         WHERE playlist_id = ? ORDER BY position ASC, id ASC"
    );
    if (!$stmt) {
        if ($throwOnFailure) throw new RuntimeException('Could not prepare playlist song lookup');
        return $ids;
    }
    $stmt->bind_param('i', $playlistId);
    $res = $stmt->execute() ? $stmt->get_result() : false;
    if (!$res && $throwOnFailure) {
        $stmt->close();
        throw new RuntimeException('Could not read playlist songs');
    }
    while ($r = $res ? $res->fetch_assoc() : null) {
        $ids[] = intval($r['song_id']);
    }
    $stmt->close();
    return $ids;
}

/** Build one song row exactly like the editorial playlist_songs handler. */
function upl_song_row(array $data1, string $filePath, int $userId, array $favourites): array
{
    $row = array();
    $row['id'] = $data1['id'];
    $row['cat_id'] = $data1['cat_id'];
    $row['mp3_type'] = $data1['mp3_type'];
    $row['mp3_title'] = $data1['mp3_title'];
    $row['mp3_duration'] = $data1['mp3_duration'] ?? '';

    // Signed URL for local files, plain URL for remote ones.
    if ($data1['mp3_type'] == 'local') {
        $row['mp3_url'] = generate_stream_url($filePath, $data1['id'], $userId);
    } else {
        $row['mp3_url'] = $data1['mp3_url'];
    }

    $row['mp3_thumbnail_b'] = $filePath . 'images/' . $data1['mp3_thumbnail'];
    $row['mp3_thumbnail_s'] = $filePath . 'images/thumbs/' . $data1['mp3_thumbnail'];
    $row['mp3_artist'] = $data1['mp3_artist'];
    $row['mp3_description'] = $data1['mp3_description'];
    $row['total_rate'] = $data1['total_rate'];
    $row['rate_avg'] = $data1['rate_avg'];
    $row['total_views'] = $data1['total_views'];
    $row['total_download'] = $data1['total_download'];
    $row['is_favourite'] = isset($favourites[intval($data1['id'])]);
    $row['cid'] = $data1['cid'];
    $row['category_name'] = $data1['category_name'];
    $row['category_image'] = $filePath . 'images/' . $data1['category_image'];
    $row['category_image_thumb'] = $filePath . 'images/thumbs/' . $data1['category_image'];
    return $row;
}

/** Fetch full song rows for an id set, in the given order, with favourites flags. */
function upl_songs_for($mysqli, array $orderedIds, string $filePath, int $userId): array
{
    if (empty($orderedIds)) return [];
    $favourites = get_user_favourites($mysqli, $userId);
    $in = implode(',', array_map('intval', $orderedIds));
    $map = [];
    $sql = mysqli_query($mysqli,
        "SELECT * FROM tbl_mp3
         LEFT JOIN tbl_category ON tbl_mp3.`cat_id` = tbl_category.`cid`
         WHERE tbl_mp3.`id` IN ($in) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'"
    );
    while ($sql && ($data = mysqli_fetch_assoc($sql))) {
        $map[intval($data['id'])] = upl_song_row($data, $filePath, $userId, $favourites);
    }
    // Preserve playlist order (not the DB's IN() order).
    $out = [];
    foreach ($orderedIds as $id) {
        if (isset($map[$id])) $out[] = $map[$id];
    }
    return $out;
}

/** One JSON response, same envelope as every other api.php method. */
function upl_reply(array $payload)
{
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ONLINE_MP3' => $payload], JSON_UNESCAPED_UNICODE);
    die();
}

function upl_ok(string $msg, array $extra = [])
{
    upl_reply([array_merge(['success' => 1, 'msg' => $msg], $extra)]);
}

function upl_fail(string $msg, int $code = 0)
{
    upl_reply([['success' => $code, 'msg' => $msg]]);
}

function handle_user_playlist_method($mysqli, array $get_method, string $file_path): void
{
    $method = (string)$get_method['method_name'];
    $user_id = isset($get_method['user_id']) ? intval($get_method['user_id']) : 0;
    if ($user_id <= 0) {
        upl_fail('User id is required');
    }
    $playlist_id = isset($get_method['playlist_id']) ? intval($get_method['playlist_id']) : 0;

    // ---------------------------------------------------------------- list
    if ($method === 'user_playlists') {
        $jsonObj = [];
        $total = 0;
        $res = mysqli_query($mysqli,
            "SELECT id, playlist_name, created_at, updated_at
             FROM tbl_user_playlists WHERE user_id = " . $user_id . "
             ORDER BY updated_at DESC, id DESC"
        );
        while ($res && ($data = mysqli_fetch_assoc($res))) {
            $total++;
            $pid = intval($data['id']);
            $song_ids = upl_song_ids($mysqli, $pid);
            $row = [
                'total_records' => 0, // patched below once the count is known
                'playlist_id' => $pid,
                'playlist_name' => $data['playlist_name'],
                'total_songs' => count($song_ids),
                'created_at' => intval($data['created_at']),
                'updated_at' => intval($data['updated_at']),
                'songs_list' => upl_songs_for($mysqli, $song_ids, $file_path, $user_id),
            ];
            $jsonObj[] = $row;
        }
        foreach ($jsonObj as &$row) {
            $row['total_records'] = $total;
        }
        unset($row);
        upl_reply($jsonObj);
    }

    // -------------------------------------------------------------- detail
    if ($method === 'user_playlist_songs') {
        $owned = upl_owned_playlist($mysqli, $playlist_id, $user_id);
        if (!$owned) upl_fail('Playlist not found');
        $song_ids = upl_song_ids($mysqli, $playlist_id);
        upl_reply([[
            'total_records' => 1,
            'playlist_id' => $playlist_id,
            'playlist_name' => $owned['playlist_name'],
            'total_songs' => count($song_ids),
            'created_at' => intval($owned['created_at']),
            'updated_at' => intval($owned['updated_at']),
            'songs_list' => upl_songs_for($mysqli, $song_ids, $file_path, $user_id),
        ]]);
    }

    // ------------------------------------------------------------- create
    if ($method === 'create_user_playlist') {
        upl_ensure_tables($mysqli);
        $name = trim((string)($get_method['name'] ?? ''));
        if ($name === '') upl_fail('Playlist name is required');
        $now = time();
        $stmt = $mysqli->prepare(
            "INSERT INTO tbl_user_playlists (user_id, playlist_name, created_at, updated_at)
             VALUES (?, ?, ?, ?)"
        );
        if (!$stmt) upl_fail('Could not create playlist', 0);
        $stmt->bind_param('isii', $user_id, $name, $now, $now);
        $ok = $stmt->execute();
        $newId = intval($stmt->insert_id);
        $stmt->close();
        if (!$ok) upl_fail('Could not create playlist');
        upl_ok('Playlist created', ['playlist_id' => $newId, 'playlist_name' => $name]);
    }

    // ------------------------------------------------------------- rename
    if ($method === 'rename_user_playlist') {
        $name = trim((string)($get_method['name'] ?? ''));
        if ($name === '') upl_fail('Playlist name is required');
        if (!upl_owned_playlist($mysqli, $playlist_id, $user_id)) upl_fail('Playlist not found');
        $now = time();
        $stmt = $mysqli->prepare(
            "UPDATE tbl_user_playlists SET playlist_name = ?, updated_at = ? WHERE id = ? AND user_id = ?"
        );
        $stmt->bind_param('siii', $name, $now, $playlist_id, $user_id);
        $ok = $stmt->execute();
        $stmt->close();
        if (!$ok) upl_fail('Could not rename playlist');
        upl_ok('Playlist renamed', ['playlist_id' => $playlist_id, 'playlist_name' => $name]);
    }

    // ------------------------------------------------------------- delete
    if ($method === 'delete_user_playlist') {
        if (!upl_owned_playlist($mysqli, $playlist_id, $user_id)) upl_fail('Playlist not found');
        $stmt = $mysqli->prepare("DELETE FROM tbl_user_playlists WHERE id = ? AND user_id = ?");
        $stmt->bind_param('ii', $playlist_id, $user_id);
        $stmt->execute();
        $stmt->close();
        $stmt = $mysqli->prepare("DELETE FROM tbl_user_playlist_songs WHERE playlist_id = ?");
        $stmt->bind_param('i', $playlist_id);
        $stmt->execute();
        $stmt->close();
        upl_ok('Playlist deleted', ['playlist_id' => $playlist_id]);
    }

    // --------------------------------------------------------- add songs
    if ($method === 'add_user_playlist_songs') {
        if (!upl_owned_playlist($mysqli, $playlist_id, $user_id)) upl_fail('Playlist not found');
        $ids = upl_id_list($get_method['song_ids'] ?? []);
        if (empty($ids)) upl_fail('No songs provided');
        $existing = upl_song_ids($mysqli, $playlist_id);
        $known = array_flip($existing);
        $position = count($existing);
        $added = 0;
        $now = time();
        foreach ($ids as $songId) {
            if (isset($known[$songId])) continue; // no duplicates
            $stmt = $mysqli->prepare(
                "INSERT INTO tbl_user_playlist_songs (playlist_id, song_id, position, added_at)
                 VALUES (?, ?, ?, ?)"
            );
            if (!$stmt) continue;
            $stmt->bind_param('iiii', $playlist_id, $songId, $position, $now);
            if ($stmt->execute()) {
                $added++;
                $position++;
            }
            $stmt->close();
        }
        // Adding content counts as an update (keeps "recently changed" ordering).
        $upd = $mysqli->prepare("UPDATE tbl_user_playlists SET updated_at = ? WHERE id = ?");
        $upd->bind_param('ii', $now, $playlist_id);
        $upd->execute();
        $upd->close();
        upl_ok('Added', ['playlist_id' => $playlist_id, 'added' => $added]);
    }

    // ------------------------------------------------------- remove song
    if ($method === 'remove_user_playlist_song') {
        if (!upl_owned_playlist($mysqli, $playlist_id, $user_id)) upl_fail('Playlist not found');
        $songId = intval($get_method['song_id'] ?? 0);
        $stmt = $mysqli->prepare(
            "DELETE FROM tbl_user_playlist_songs WHERE playlist_id = ? AND song_id = ?"
        );
        $stmt->bind_param('ii', $playlist_id, $songId);
        $stmt->execute();
        $stmt->close();
        // Close the gap so positions stay dense.
        $ids = upl_song_ids($mysqli, $playlist_id);
        foreach ($ids as $i => $id) {
            $pos = $i + 1;
            $stmt = $mysqli->prepare(
                "UPDATE tbl_user_playlist_songs SET position = ? WHERE playlist_id = ? AND song_id = ?"
            );
            $stmt->bind_param('iii', $pos, $playlist_id, $id);
            $stmt->execute();
            $stmt->close();
        }
        upl_ok('Removed', ['playlist_id' => $playlist_id, 'song_id' => $songId]);
    }

    // ----------------------------------------------------------- reorder
    if ($method === 'reorder_user_playlist') {
        $order = upl_id_list($get_method['order'] ?? []);
        try {
            if (!$mysqli->begin_transaction()) throw new RuntimeException('Could not start playlist reorder');
            // Serialize reorders on the same playlist before looking up the song order.
            if (!upl_owned_playlist($mysqli, $playlist_id, $user_id, true)) {
                $mysqli->rollback();
                upl_fail('Playlist not found');
            }
            $existing = upl_song_ids($mysqli, $playlist_id, true);
            // Keep only songs still present and append songs omitted by the client.
            $final = array_values(array_unique(array_merge(array_intersect($order, $existing), $existing)));
            $stmt = $mysqli->prepare(
                "UPDATE tbl_user_playlist_songs SET position = ? WHERE playlist_id = ? AND song_id = ?"
            );
            if (!$stmt) throw new RuntimeException('Could not prepare playlist reorder');
            $pos = $id = 0;
            $stmt->bind_param('iii', $pos, $playlist_id, $id);
            foreach ($final as $i => $id) {
                $pos = $i + 1;
                if (!$stmt->execute()) throw new RuntimeException('Could not update playlist position');
            }
            $stmt->close();
            $now = time();
            $upd = $mysqli->prepare("UPDATE tbl_user_playlists SET updated_at = ? WHERE id = ?");
            if (!$upd) throw new RuntimeException('Could not prepare playlist timestamp');
            $upd->bind_param('ii', $now, $playlist_id);
            if (!$upd->execute()) throw new RuntimeException('Could not update playlist timestamp');
            $upd->close();
            if (!$mysqli->commit()) throw new RuntimeException('Could not commit playlist reorder');
        } catch (Throwable $error) {
            $mysqli->rollback();
            error_log('Playlist reorder failed: ' . $error->getMessage());
            upl_fail('Could not reorder playlist');
        }
        upl_ok('Reordered', ['playlist_id' => $playlist_id]);
    }

    upl_fail('Unknown user playlist method', -1);
}
