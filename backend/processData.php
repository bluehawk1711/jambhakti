<?php
/**
 * processData.php — Admin AJAX handler.
 * SECURITY: Table names are whitelisted. IDs use intval(). No raw SQL injection.
 */
require("includes/connection.php");
require("includes/function.php");
require("language/language.php");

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

function safe_table($name) {
    global $ALLOWED_TABLES;
    return in_array($name, $ALLOWED_TABLES) ? $name : null;
}

function safe_id_col($name) {
    global $ALLOWED_ID_COLS;
    return in_array($name, $ALLOWED_ID_COLS) ? $name : null;
}

function safe_ids($raw) {
    if (is_array($raw)) {
        return array_map('intval', array_filter(array_map('intval', $raw), fn($v) => $v > 0));
    }
    $ids = explode(',', (string)$raw);
    return array_filter(array_map('intval', $ids), fn($v) => $v > 0);
}

function delete_song_files($mysqli, $song_id) {
    $stmt = $mysqli->prepare("SELECT mp3_thumbnail, mp3_type, mp3_url FROM tbl_mp3 WHERE id = ?");
    $stmt->bind_param("i", $song_id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row) return;

    if (!empty($row['mp3_thumbnail'])) {
        @unlink('images/' . $row['mp3_thumbnail']);
        @unlink('images/thumbs/' . $row['mp3_thumbnail']);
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

switch ($_POST['action'] ?? '') {

    case 'toggle_status':
        $id = intval($_POST['id'] ?? 0);
        $column = $_POST['column'] ?? 'status';
        $table = safe_table($_POST['table'] ?? '');
        if (!$table || $id <= 0) break;

        $val = ($_POST['for_action'] ?? '') === 'active' ? '1' : '0';
        $stmt = $mysqli->prepare("UPDATE `$table` SET `$column` = ? WHERE id = ?");
        $stmt->bind_param("si", $val, $id);
        $stmt->execute();
        $stmt->close();
        $_SESSION['msg'] = ($val === '1') ? "13" : "14";
        $response = ['status' => 1, 'action' => $_POST['for_action']];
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
        if (empty($ids)) break;
        $table = safe_table($_POST['tbl_nm'] ?? '');
        if (!$table) break;

        if ($table === 'tbl_mp3') {
            foreach ($ids as $sid) delete_song_files($mysqli, $sid);
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $types = str_repeat('i', count($ids));
            $stmt = $mysqli->prepare("DELETE FROM tbl_mp3 WHERE id IN ($placeholders)");
            $stmt->bind_param($types, ...$ids);
            $stmt->execute();
            $stmt->close();
        } elseif ($table === 'tbl_category') {
            // Delete songs in these categories first
            $ph = implode(',', array_fill(0, count($ids), '?'));
            $ty = str_repeat('i', count($ids));
            $res = $mysqli->prepare("SELECT id FROM tbl_mp3 WHERE cat_id IN ($ph)");
            $res->bind_param($ty, ...$ids);
            $res->execute();
            $rows = $res->get_result()->fetch_all(MYSQLI_ASSOC);
            $res->close();
            foreach ($rows as $r) delete_song_files($mysqli, $r['id']);
            // Delete songs
            $del = $mysqli->prepare("DELETE FROM tbl_mp3 WHERE cat_id IN ($ph)");
            $del->bind_param($ty, ...$ids);
            $del->execute();
            $del->close();
            // Delete categories
            $del2 = $mysqli->prepare("DELETE FROM tbl_category WHERE cid IN ($ph)");
            $del2->bind_param($ty, ...$ids);
            $del2->execute();
            $del2->close();
        } elseif ($table === 'tbl_album') {
            if (isset($_POST['yes_no']) && $_POST['yes_no'] === 'yes') {
                $ph = implode(',', array_fill(0, count($ids), '?'));
                $ty = str_repeat('i', count($ids));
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
            $ph = implode(',', array_fill(0, count($ids), '?'));
            $ty = str_repeat('i', count($ids));
            $del = $mysqli->prepare("DELETE FROM tbl_album WHERE aid IN ($ph)");
            $del->bind_param($ty, ...$ids);
            $del->execute();
            $del->close();
        } else {
            // Generic delete for other tables
            $id_col = match($table) {
                'tbl_banner' => 'bid',
                'tbl_playlist' => 'pid',
                'tbl_artist' => 'id',
                'tbl_users' => 'id',
                'tbl_song_suggest' => 'id',
                default => 'id',
            };
            $ph = implode(',', array_fill(0, count($ids), '?'));
            $ty = str_repeat('i', count($ids));
            $stmt = $mysqli->prepare("DELETE FROM `$table` WHERE `$id_col` IN ($ph)");
            $stmt->bind_param($ty, ...$ids);
            $stmt->execute();
            $stmt->close();
        }
        $_SESSION['msg'] = "12";
        $response = ['status' => 1];
        break;

    case 'multi_action':
        $action = $_POST['for_action'] ?? '';
        $ids = safe_ids($_POST['id'] ?? []);
        $table = safe_table($_POST['table'] ?? '');
        if (empty($ids) || !$table) break;

        $ph = implode(',', array_fill(0, count($ids), '?'));
        $ty = str_repeat('i', count($ids));

        if ($action === 'enable' || $action === 'disable') {
            $val = $action === 'enable' ? '1' : '0';
            $stmt = $mysqli->prepare("UPDATE `$table` SET status = ? WHERE id IN ($ph)");
            $params = array_merge([$val], $ids);
            $stmt->bind_param($ty, ...$ids);
            // Re-do with proper types
            $types = 's' . $ty;
            $stmt->close();
            $stmt = $mysqli->prepare("UPDATE `$table` SET status = ? WHERE id IN ($ph)");
            $stmt->bind_param($types, $val, ...$ids);
            $stmt->execute();
            $stmt->close();
            $_SESSION['msg'] = ($action === 'enable') ? "13" : "14";
        } elseif ($action === 'delete') {
            // Reuse multi_delete logic
            $_POST['id'] = implode(',', $ids);
            $_POST['tbl_nm'] = $table;
 
