<?php
/**
 * Song-count smoke check. Admin-only: the raw catalogue size is not something
 * an anonymous visitor should be able to poll.
 */
include_once("includes/connection.php");
require_once __DIR__ . '/includes/admin_guard.php';

admin_guard_json();

$res = mysqli_query($mysqli, "SELECT COUNT(*) as num FROM tbl_mp3");
$row = mysqli_fetch_assoc($res);

header('Content-Type: application/json; charset=utf-8');
echo json_encode(['total_songs' => intval($row['num'])]);
