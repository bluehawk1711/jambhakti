<?php 
    require_once("includes/connection.php");
    require_once("includes/function.php");
    require_once __DIR__ . '/includes/admin_guard.php';
    require("language/language.php");

    // Select2 autocomplete for the admin forms only (add_banner, add_playlist,
    // manage_mp3, send_notification). It is a read-only catalogue lookup, but
    // there is no reason for it to answer anonymous callers.
    admin_guard_json();

    $pageEnd = 10;
    $page = isset($_GET['page']) ? intval($_GET['page']) : 1;
    if ($page < 1) $page = 1;
    $pageStart = ($page - 1) * $pageEnd;

    $type = isset($_GET['type']) ? trim($_GET['type']) : '';
    $search = isset($_GET['search']) ? trim($_GET['search']) : '';

    $items = array();

    if (!isset($_GET['page']))
        $items[] = array("id" => 0, "text" => '---Select---');

    function escapeLikePattern($input) {
        $pattern = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $input);
        return '%' . $pattern . '%';
    }

    if ($type == 'category') {
        if ($search !== '') {
            $likePattern = escapeLikePattern($search);

            $stmt = $mysqli->prepare("SELECT * FROM tbl_category WHERE `status`='1' AND `category_name` LIKE ?");
            $stmt->bind_param("s", $likePattern);
            $stmt->execute();
            $sql_total = $stmt->get_result();
            $stmt->close();

            $stmt = $mysqli->prepare("SELECT * FROM tbl_category WHERE `status`='1' AND `category_name` LIKE ? LIMIT ?, ?");
            $stmt->bind_param("sii", $likePattern, $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        } else {
            $sql_total = $mysqli->query("SELECT * FROM tbl_category WHERE `status`='1'");

            $stmt = $mysqli->prepare("SELECT * FROM tbl_category WHERE `status`='1' LIMIT ?, ?");
            $stmt->bind_param("ii", $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        }

        $total_items = mysqli_num_rows($sql_total);

        if ($res && mysqli_num_rows($res) > 0) {
            while ($row = mysqli_fetch_array($res)) {
                $items[] = array("id" => $row['cid'], "text" => $row['category_name']);
            }
        } else {
            if (count($items) > 0)
                $items[] = array("id" => "0", "text" => "No Results Found...");
        }
    }
    else if ($type == 'artist') {
        if ($search !== '') {
            $likePattern = escapeLikePattern($search);

            $stmt = $mysqli->prepare("SELECT * FROM tbl_artist WHERE `artist_name` LIKE ?");
            $stmt->bind_param("s", $likePattern);
            $stmt->execute();
            $sql_total = $stmt->get_result();
            $stmt->close();

            $stmt = $mysqli->prepare("SELECT * FROM tbl_artist WHERE `artist_name` LIKE ? LIMIT ?, ?");
            $stmt->bind_param("sii", $likePattern, $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        } else {
            $sql_total = $mysqli->query("SELECT * FROM tbl_artist");

            $stmt = $mysqli->prepare("SELECT * FROM tbl_artist LIMIT ?, ?");
            $stmt->bind_param("ii", $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        }

        $total_items = mysqli_num_rows($sql_total);

        if ($res && mysqli_num_rows($res) > 0) {
            while ($row = mysqli_fetch_array($res)) {
                $items[] = array("id" => $row['id'], "text" => stripslashes($row['artist_name']));
            }
        } else {
            if (count($items) > 0)
                $items[] = array("id" => "0", "text" => "No Results Found...");
        }
    }
    else if ($type == 'album') {
        if ($search !== '') {
            $likePattern = escapeLikePattern($search);

            $stmt = $mysqli->prepare("SELECT * FROM tbl_album WHERE `status`='1' AND `album_name` LIKE ?");
            $stmt->bind_param("s", $likePattern);
            $stmt->execute();
            $sql_total = $stmt->get_result();
            $stmt->close();

            $stmt = $mysqli->prepare("SELECT * FROM tbl_album WHERE `status`='1' AND `album_name` LIKE ? LIMIT ?, ?");
            $stmt->bind_param("sii", $likePattern, $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        } else {
            $sql_total = $mysqli->query("SELECT * FROM tbl_album WHERE `status`='1'");

            $stmt = $mysqli->prepare("SELECT * FROM tbl_album WHERE `status`='1' LIMIT ?, ?");
            $stmt->bind_param("ii", $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        }

        $total_items = mysqli_num_rows($sql_total);

        if ($res && mysqli_num_rows($res) > 0) {
            while ($row = mysqli_fetch_array($res)) {
                $items[] = array("id" => $row['aid'], "text" => $row['album_name']);
            }
        } else {
            if (count($items) > 0)
                $items[] = array("id" => "0", "text" => "No Results Found...");
        }
    }
    else if ($type == 'song') {
        if ($search !== '') {
            $likePattern = escapeLikePattern($search);

            $stmt = $mysqli->prepare("SELECT * FROM tbl_mp3 WHERE `status`='1' AND `mp3_title` LIKE ?");
            $stmt->bind_param("s", $likePattern);
            $stmt->execute();
            $sql_total = $stmt->get_result();
            $stmt->close();

            $stmt = $mysqli->prepare("SELECT * FROM tbl_mp3 WHERE `status`='1' AND `mp3_title` LIKE ? LIMIT ?, ?");
            $stmt->bind_param("sii", $likePattern, $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        } else {
            $sql_total = $mysqli->query("SELECT * FROM tbl_mp3 WHERE `status`='1'");

            $stmt = $mysqli->prepare("SELECT * FROM tbl_mp3 WHERE `status`='1' LIMIT ?, ?");
            $stmt->bind_param("ii", $pageStart, $pageEnd);
            $stmt->execute();
            $res = $stmt->get_result();
            $stmt->close();
        }

        $total_items = mysqli_num_rows($sql_total);

        if ($res && mysqli_num_rows($res) > 0) {
            while ($row = mysqli_fetch_array($res)) {
                $items[] = array("id" => $row['id'], "text" => $row['mp3_title']);
            }
        } else {
            if (count($items) > 0)
                $items[] = array("id" => "0", "text" => "No Results Found...");
        }
    }

    $response = array('items' => $items, 'total_count' => $total_items);

    echo json_encode($response);
?>