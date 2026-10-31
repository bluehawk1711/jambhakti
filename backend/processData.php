<?php
/**
 * processData.php — Admin AJAX handler.
 *
 * SECURITY: admin session required (admin_guard_json) + CSRF token on every
 * mutation. Table names, ID columns AND status columns are whitelisted; IDs
 * use intval(). This file performs cascading deletes and unlinks files from
 * disk, so it must never be reachable unauthenticated.
 *
 * NOTE: the `multi_action` → delete branch used to re-enter the switch by
 * rewriting $_POST, which left the file truncated mid-block (PHP parse
 * error — every request 500'd). The delete logic now lives in
 * do_multi_delete() and both call sites share it.
 */
require_once("includes/connection.php");
require_once("includes/function.php");
require_once("includes/admin_guard.php");
require("language/language.php");

// Every action below mutates data — authenticate, then verify the CSRF token.
admin_guard_json();
admin_csrf_check(true);

$response = [];
$_SESSION['class'] = "success";

// Whitelist of allowed table names
$ALLOWED_TABLES = [
    'tbl_mp3', 'tbl_category', 'tbl_album', 'tbl_artist',
    'tbl_banner', 'tbl_playlist', 'tbl_users', 'tbl_song_suggest',
    'tbl_favourite', 'tbl_rating', 'tbl_reports', 'tbl_mp3_views',
];

// Whitelist of allowed ID column names
$ALLOWED_ID_COLS = ['id', 'cid', 'aid', 'bid', 'pid'];

// Whitelist of columns toggle_status may write. Previously this came
// straight from $_POST and was interpolated between backticks, which let a
// caller break out and append arbitrary assignments (e.g. setting
// tbl_users.password) to the UPDATE.
$ALLOWED_TOGGLE_COLS = ['status', 'is_featured', 'featured'];

function safe_table($name) {
    global $ALLOWED_TABLES;
    return in_array($name, $ALLOWED_TABLES, true) ? $name : null;
}

function safe_id_col($name) {
    global $ALLOWED_ID_COLS;
    return in_array($name, $ALLOWED_ID_COLS, true) ? $name : null;
}

function safe_toggle_col($name) {
    global $ALLOWED_TOGGLE_COLS;
    return in_array($name, $ALLOWED_TOGGLE_COLS, true) ? $name : null;
}

function safe_ids($raw) {
    if (is_array($raw)) {
        return array_values(array_filter(array_map('intval', $raw), fn($v) => $v > 0));
    }
    $ids = explode(',', (string)$raw);
    return array_values(array_filter(array_map('intval', $ids), fn($v) => $v > 0));
}

function delete_song_files($mysqli, $song_id) {
    $stmt = $mysqli->prepare("SELECT mp3_thumbnail, mp3_type, mp3_url FROM tbl_mp3 WHERE id = ?");
    $stmt->bind_param("i", $song_id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) return;

    if (!empty($row['mp3_thumbnail'])) {
        @unlink('images/' . basename($row['mp3_thumbnail']));
        @unlink('images/thumbs/' . basename($row['mp3_thumbnail']));
    }
    if ($row['mp3_type'] === 'local' && !empty($row['mp3_url'])) {
        @unlink('uploads/' . basename($row['mp3_url']));
    }
    // Cascade delete related records
    foreach (['tbl_favourite' => 'post_id', 'tbl_rating' => 'post_id', 'tbl_reports' => 'song_id', 'tbl_mp3_views' => 'mp3_id'] as $tbl => $col) {
        $s = $mysqli->prepare("DELETE FROM $tbl WHERE $col = ?");
        $s->bind_param("i", $song_id);
        $s->execute();
        $s->close();
    }
}

/**
 * Bulk delete for an already-whitelisted table and already-intval'd ids.
 * Shared by the `multi_delete` and `multi_action`(delete) cases.
 *
 * $cascadeAlbumSongs mirrors the old `yes_no=yes` flag: delete the songs
 * belonging to the albums too, not just the album rows.
 */
function do_multi_delete($mysqli, string $table, array $ids, bool $cascadeAlbumSongs = false): void
{
    if (empty($ids)) return;

    $ph = implode(',', array_fill(0, count($ids), '?'));
    $ty = str_repeat('i', count($ids));

    if ($table === 'tbl_mp3') {
        foreach ($ids as $sid) delete_song_files($mysqli, $sid);
        $stmt = $mysqli->prepare("DELETE FROM tbl_mp3 WHERE id IN ($ph)");
        $stmt->bind_param($ty, ...$ids);
        $stmt->execute();
        $stmt->close();
        return;
    }

    if ($table === 'tbl_category') {
        // Delete songs in these categories first
        $res = $mysqli->prepare("SELECT id FROM tbl_mp3 WHERE cat_id IN ($ph)");
        $res->bind_param($ty, ...$ids);
        $res->execute();
        $rows = $res->get_result()->fetch_all(MYSQLI_ASSOC);
        $res->close();
        foreach ($rows as $r) delete_song_files($mysqli, $r['id']);

        $del = $mysqli->prepare("DELETE FROM tbl_mp3 WHERE cat_id IN ($ph)");
        $del->bind_param($ty, ...$ids);
        $del->execute();
        $del->close();

        $del2 = $mysqli->prepare("DELETE FROM tbl_category WHERE cid IN ($ph)");
        $del2->bind_param($ty, ...$ids);
        $del2->execute();
        $del2->close();
        return;
    }

    if ($table === 'tbl_album') {
        if ($cascadeAlbumSongs) {
            $res = $mysqli->prepare("SELECT id FROM tbl_mp3 WHERE album_id IN ($ph)");
            $res->bind_param($ty, ...$ids);
            $res->execute();
            $rows = $res->get_result()->fetch_all(MYSQLI_ASSOC);
            $res->close();
            foreach ($rows as $r) delete_song_files($mysqli, $r['id']);

            $del = $mysqli->prepare("DELETE FROM tbl_mp3 WHERE album_id IN ($ph)");
            $del->bind_param($ty, ...$ids);
            $del->execute();
            $del->close();
        }
        $del2 = $mysqli->prepare("DELETE FROM tbl_album WHERE aid IN ($ph)");
        $del2->bind_param($ty, ...$ids);
        $del2->execute();
        $del2->close();
        return;
    }

    // Generic delete for other tables
    $id_col = match($table) {
        'tbl_banner'       => 'bid',
        'tbl_playlist'     => 'pid',
        'tbl_artist'       => 'id',
        'tbl_users'        => 'id',
        'tbl_song_suggest' => 'id',
        default            => 'id',
    };
    $stmt = $mysqli->prepare("DELETE FROM `$table` WHERE `$id_col` IN ($ph)");
    $stmt->bind_param($ty, ...$ids);
    $stmt->execute();
    $stmt->close();
}

switch ($_POST['action'] ?? '') {

    case 'toggle_status':
        $id = intval($_POST['id'] ?? 0);
        $column = safe_toggle_col($_POST['column'] ?? 'status');
        $table = safe_table($_POST['table'] ?? '');
        if (!$table || !$column || $id <= 0) break;

        $val = ($_POST['for_action'] ?? '') === 'active' ? '1' : '0';
        $stmt = $mysqli->prepare("UPDATE `$table` SET `$column` = ? WHERE id = ?");
        $stmt->bind_param("si", $val, $id);
        $stmt->execute();
        $stmt->close();
        $_SESSION['msg'] = ($val === '1') ? "13" : "14";
        $response = ['status' => 1, 'action' => $_POST['for_action'] ?? ''];
        break;

    case 'removeData':
        $id = intval($_POST['id'] ?? 0);
        $table = safe_table($_POST['tbl_nm'] ?? '');
        $col = safe_id_col($_POST['tbl_id'] ?? 'id');
        if (!$table || !$col || $id <= 0) break;

        // Cascade for users
        if ($table === 'tbl_users') {
            foreach (['tbl_comments' => 'user_id', 'tbl_song_suggest' => 'user_id', 'tbl_reports' => 'user_id'] as $t => $c) {
                $s = $mysqli->prepare("DELETE FROM $t WHERE $c = ?");
                $s->bind_param("i", $id);
                $s->execute();
                $s->close();
            }
        }
        $stmt = $mysqli->prepare("DELETE FROM `$table` WHERE `$col` = ?");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $stmt->close();
        $_SESSION['msg'] = "12";
        $response = ['status' => 1];
        break;

    case 'multi_delete':
        $ids = safe_ids($_POST['id'] ?? []);
        $table = safe_table($_POST['tbl_nm'] ?? '');
        if (empty($ids) || !$table) break;

        $cascade = isset($_POST['yes_no']) && $_POST['yes_no'] === 'yes';
        do_multi_delete($mysqli, $table, $ids, $cascade);

        $_SESSION['msg'] = "12";
        $response = ['status' => 1];
        break;

    case 'multi_action':
        $action = $_POST['for_action'] ?? '';
        $ids = safe_ids($_POST['id'] ?? []);
        $table = safe_table($_POST['table'] ?? '');
        if (empty($ids) || !$table) break;

        if ($action === 'enable' || $action === 'disable') {
            $ph = implode(',', array_fill(0, count($ids), '?'));
            $val = $action === 'enable' ? '1' : '0';
            $types = 's' . str_repeat('i', count($ids));

            $stmt = $mysqli->prepare("UPDATE `$table` SET `status` = ? WHERE id IN ($ph)");
            $stmt->bind_param($types, $val, ...$ids);
            $stmt->execute();
            $stmt->close();

            $_SESSION['msg'] = ($action === 'enable') ? "13" : "14";
            $response = ['status' => 1];
        } elseif ($action === 'delete') {
            $cascade = isset($_POST['yes_no']) && $_POST['yes_no'] === 'yes';
            do_multi_delete($mysqli, $table, $ids, $cascade);
            $_SESSION['msg'] = "12";
            $response = ['status' => 1];
        }
        break;
}

header('Content-Type: application/json; charset=utf-8');
echo json_encode($response ?: ['status' => 0]);
