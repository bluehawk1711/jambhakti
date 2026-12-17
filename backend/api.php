<?php

// CORS must be handled BEFORE any output or session_start
require_once __DIR__ . '/includes/cors.php';

include_once 'includes/connection.php';
include_once 'includes/function.php';
include_once 'includes/bcrypt.php';
include_once 'includes/user_auth.php';
include_once 'includes/google_auth.php';
include 'language/app_language.php';
include 'smtp_email.php';

define('APP_FROM_EMAIL', $settings_details['email_from']);

/*
 * Package gate. Prefer the Settings row, but fall back to .env / the app
 * default when it is blank. checkSignSalt() compares this for equality on
 * every request, so a blank setting rejects EVERY client with
 * "Invalid package name" — no value an app could send can ever match, which
 * looks like a client bug while the API is simply unconfigured.
 */
$resolved_package_name = trim(
    (string) ($settings_details['package_name'] ?? '')
);
if ($resolved_package_name === '' && function_exists('app_env')) {
    $resolved_package_name = trim((string) app_env('API_PACKAGE_NAME', ''));
}
if ($resolved_package_name === '') {
    $resolved_package_name = 'com.jambhbhakti.app';
}
define('PACKAGE_NAME', $resolved_package_name);

date_default_timezone_set('Asia/Kolkata');

// Health check endpoint (no auth required, bypasses everything).
// Deliberately does NOT report php_version — that told an attacker which
// interpreter CVEs to try, and no client needs it.
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['health'])) {
    $db_status = 'disconnected';
    if (isset($mysqli) && $mysqli) {
        $db_status = $mysqli->ping() ? 'connected' : 'disconnected';
    }
    header('Content-Type: application/json');
    echo json_encode([
        'status' => 'ok',
        'timestamp' => time(),
        'database' => $db_status,
    ]);
    exit();
}

// Client IP for rate limiting — shared hardened helper (trusted-proxy gate +
// last hop + validate) lives in includes/function.php as jb_client_ip().
// admin_api.php uses the same one, so there is a single definition.
function api_client_ip(): string
{
    return jb_client_ip();
}

// Rate limiting: max 60 requests per minute per IP.
$client_ip = api_client_ip();
$rate_limit_file = sys_get_temp_dir() . '/api_rate_' . md5($client_ip);
$rate_limit = 60;
$rate_window = 60; // seconds

if (file_exists($rate_limit_file)) {
    $rate_data = json_decode(file_get_contents($rate_limit_file), true);
    if ($rate_data && time() - $rate_data['start'] < $rate_window) {
        $rate_data['count']++;
        if ($rate_data['count'] > $rate_limit) {
            header('Content-Type: application/json; charset=utf-8');
            header('HTTP/1.1 429 Too Many Requests');
            echo json_encode([
                'ONLINE_MP3' => [
                    [
                        'success' => -1,
                        'msg' => 'Rate limit exceeded. Please try again later.',
                    ],
                ],
            ]);
            exit();
        }
    } else {
        $rate_data = ['start' => time(), 'count' => 1];
    }
} else {
    $rate_data = ['start' => time(), 'count' => 1];
}
file_put_contents($rate_limit_file, json_encode($rate_data));

// Input length validation - prevent abuse via oversized payloads
if (isset($_POST['data'])) {
    $raw_data = $_POST['data'];
    if (strlen($raw_data) > 102400) {
        // 100KB max
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'ONLINE_MP3' => [['success' => -1, 'msg' => 'Request too large']],
        ]);
        exit();
    }
}

$file_path = getBaseUrl();

function generateRandomPassword($length = 10)
{
    $characters =
        '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    $charactersLength = strlen($characters);
    $randomString = '';
    for ($i = 0; $i < $length; $i++) {
        $randomString .= $characters[random_int(0, $charactersLength - 1)];
    }
    return $randomString;
}

/**
 * Sanitize a comma-separated list of IDs (from DB) to prevent SQL injection.
 * Only allows digits and commas.
 */
function sanitize_ids_string($raw)
{
    $ids = explode(',', trim($raw));
    $safe = array_filter(
        array_map(function ($id) {
            return intval(trim($id));
        }, $ids),
        function ($v) {
            return $v > 0;
        }
    );
    return implode(',', $safe);
}

/**
 * True when migrations/007 has added tbl_users.avatar_url.
 *
 * Cached per request. Every avatar read/write is guarded by this so an
 * unmigrated host keeps signing people in instead of failing on an unknown
 * column — the clients just show the initial-based avatar.
 */
function user_avatar_column_exists($mysqli): bool
{
    static $exists = null;
    if ($exists === null) {
        $res = $mysqli->query("SHOW COLUMNS FROM tbl_users LIKE 'avatar_url'");
        $exists = $res && $res->num_rows > 0;
    }
    return $exists;
}

/**
 * Accept only https images hosted by Google.
 *
 * The value ends up in <img src> / RN <Image>, and although it comes from a
 * signed ID token, validating scheme and host keeps a future provider change
 * from turning that claim into an arbitrary URL load.
 */
function user_avatar_url_from_picture(string $picture): string
{
    $picture = trim($picture);
    if ($picture === '' || strlen($picture) > 512) {
        return '';
    }
    $parts = parse_url($picture);
    if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https') {
        return '';
    }
    $host = strtolower((string) ($parts['host'] ?? ''));
    $google_suffix = '.googleusercontent.com';
    // substr(), not str_ends_with(): the backend targets PHP 7.4 and
    // str_ends_with() only exists from PHP 8.0.
    if (
        $host === '' ||
        !(
            $host === 'googleusercontent.com' ||
            (
                strlen($host) > strlen($google_suffix) &&
                substr($host, -strlen($google_suffix)) === $google_suffix
            )
        )
    ) {
        return '';
    }
    return $picture;
}

// is_favourite() is defined in includes/function.php with prepared statements.
// Do NOT redefine it here — the local version bypasses SQL injection protection.

/**
 * Generate a signed stream URL for local songs.
 * Prevents hotlinking and requires auth.
 */
function generate_stream_url($file_path, $song_id, $user_id)
{
    // Secret comes from backend/.env (STREAM_SECRET). It used to be a
    // literal committed to git, so every published copy of the repo could
    // mint valid stream tokens forever. stream.php reads the same key.
    $secret_key = stream_secret_key();
    $expiry = time() + 3600; // 1 hour

    $data = "$user_id|$song_id|$expiry";
    $hmac = hash_hmac('sha256', $data, $secret_key);
    $token = base64_encode("$data|$hmac");

    return $file_path . 'stream.php?token=' . urlencode($token);
}

/**
 * Build a song row from tbl_mp3 JOIN tbl_category result.
 * Eliminates the 10x duplicated song row building code.
 */
function build_song_row($mysqli, $data, $user_id, $file_path)
{
    // Generate signed URL for local files
    if ($data['mp3_type'] === 'local') {
        $mp3_file = generate_stream_url($file_path, $data['id'], $user_id);
    } else {
        $mp3_file = $data['mp3_url'];
    }

    return [
        'id' => $data['id'],
        'cat_id' => $data['cat_id'],
        'mp3_type' => $data['mp3_type'],
        'mp3_title' => $data['mp3_title'],
        'mp3_duration' => $data['mp3_duration'] ?? '',
        'mp3_url' => $mp3_file,
        'mp3_thumbnail_b' => $file_path . 'images/' . $data['mp3_thumbnail'],
        'mp3_thumbnail_s' =>
            $file_path . 'images/thumbs/' . $data['mp3_thumbnail'],
        'mp3_artist' => $data['mp3_artist'],
        'mp3_description' => $data['mp3_description'],
        'total_rate' => $data['total_rate'],
        'rate_avg' => $data['rate_avg'],
        'total_views' => $data['total_views'],
        'total_download' => $data['total_download'],
        'is_favourite' => is_favourite($mysqli, $data['id'], $user_id),
        'cid' => $data['cid'],
        'category_name' => $data['category_name'],
        'category_image' => $file_path . 'images/' . $data['category_image'],
        'category_image_thumb' =>
            $file_path . 'images/thumbs/' . $data['category_image'],
    ];
}

/** Matches album_songs visibility without fetching each album's song list. */
function album_song_count_sql(): string
{
    return "(SELECT COUNT(*) FROM tbl_mp3 m
        INNER JOIN tbl_category c ON c.cid = m.cat_id AND c.status = '1'
        WHERE m.album_id = tbl_album.aid AND m.status = '1') AS total_songs";
}

$get_method = checkSignSalt($_POST['data']);

// Enforce a locked minimum Android build on API access as well as in the
// mobile update screen. Keep app_details public to this gate so an older
// client can still retrieve the store link and update message.
$client_platform = strtolower(trim((string)($get_method['app_platform'] ?? '')));
$client_version_code = filter_var(
    $get_method['app_version_code'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 0, 'max_range' => 2100000000]]
);
$update_settings = $settings_details ?? [];
$update_mode = strtolower(trim((string)($update_settings['app_update_mode'] ?? '')));
if (!in_array($update_mode, ['off', 'reminder', 'lock'], true)) {
    $legacy_update_enabled = in_array(
        strtolower(trim((string)($update_settings['app_update_status'] ?? 'false'))),
        ['true', '1'],
        true
    );
    $legacy_cancel_enabled = in_array(
        strtolower(trim((string)($update_settings['cancel_update_status'] ?? 'false'))),
        ['true', '1'],
        true
    );
    $update_mode = !$legacy_update_enabled ? 'off' : ($legacy_cancel_enabled ? 'reminder' : 'lock');
}
$minimum_version_code = max(1, (int)($update_settings['app_min_version_code'] ?? 0));
if (
    $get_method['method_name'] !== 'app_details' &&
    $client_platform === 'android' &&
    $update_mode === 'lock' &&
    $client_version_code !== false &&
    $client_version_code < $minimum_version_code
) {
    http_response_code(426);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ONLINE_MP3' => [[
        'success' => -4,
        'msg' => 'This app build is no longer supported. Update the app to continue.',
    ]]]);
    exit();
}

if ($get_method['method_name'] == 'home') {
    $limit = API_LATEST_LIMIT;

    $jsonObj_1 = [];

    $query1 =
        "SELECT * FROM tbl_banner WHERE status='1' ORDER BY tbl_banner.`bid` DESC";
    $sql1 = mysqli_query($mysqli, $query1);

    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    // Pre-fetch all user favourites for the home page (single query)
    $favourites = get_user_favourites($mysqli, $user_id);

    while ($data1 = mysqli_fetch_assoc($sql1)) {
        $row1['bid'] = $data1['bid'];
        $row1['banner_title'] = $data1['banner_title'];
        $row1['banner_sort_info'] = $data1['banner_sort_info'];
        $row1['banner_image'] = $file_path . 'images/' . $data1['banner_image'];
        $row1['banner_image_thumb'] =
            $file_path . 'images/thumbs/' . $data1['banner_image'];

        $songs_ids = sanitize_ids_string($data1['banner_songs']);

        $query01 = "SELECT * FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
				WHERE tbl_mp3.`id` IN ($songs_ids) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'";

        $sql01 = mysqli_query($mysqli, $query01);

        $row1['total_songs'] = mysqli_num_rows($sql01);

        if (mysqli_num_rows($sql01) > 0) {
            while ($data01 = mysqli_fetch_assoc($sql01)) {
                $row01['id'] = $data01['id'];
                $row01['cat_id'] = $data01['cat_id'];
                $row01['mp3_type'] = $data01['mp3_type'];
                $row01['mp3_title'] = $data01['mp3_title'];
                $row01['mp3_duration'] = $data01['mp3_duration'] ?? '';

                // Generate signed URL for local files
                if ($data01['mp3_type'] == 'local') {
                    $mp3_file = generate_stream_url(
                        $file_path,
                        $data01['id'],
                        $user_id
                    );
                } else {
                    $mp3_file = $data01['mp3_url'];
                }

                $row01['mp3_url'] = $mp3_file;

                $row01['mp3_thumbnail_b'] =
                    $file_path . 'images/' . $data01['mp3_thumbnail'];
                $row01['mp3_thumbnail_s'] =
                    $file_path . 'images/thumbs/' . $data01['mp3_thumbnail'];

                $row01['mp3_artist'] = $data01['mp3_artist'];
                $row01['mp3_description'] = $data01['mp3_description'];
                $row01['total_rate'] = $data01['total_rate'];
                $row01['rate_avg'] = $data01['rate_avg'];
                $row01['total_views'] = $data01['total_views'];
                $row01['total_download'] = $data01['total_download'];

                $row01['is_favourite'] = isset(
                    $favourites[intval($data01['id'])]
                );

                $row01['cid'] = $data01['cid'];
                $row01['category_name'] = $data01['category_name'];
                $row01['category_image'] =
                    $file_path . 'images/' . $data01['category_image'];
                $row01['category_image_thumb'] =
                    $file_path . 'images/thumbs/' . $data01['category_image'];

                $row1['songs_list'][] = $row01;
            }
        } else {
            $row1['songs_list'] = [];
        }

        array_push($jsonObj_1, $row1);

        unset($row1['songs_list']);
    }

    $row['home_banner'] = $jsonObj_1;

    $jsonObj4 = [];

    $query4 = "SELECT tbl_album.*, " . album_song_count_sql() . " FROM tbl_album WHERE status='1' ORDER BY tbl_album.`aid` DESC LIMIT $limit";
    $sql4 = mysqli_query($mysqli, $query4);

    while ($data4 = mysqli_fetch_assoc($sql4)) {
        $row4['aid'] = $data4['aid'];
        $row4['album_name'] = $data4['album_name'];
        $row4['total_songs'] = (int)$data4['total_songs'];
        $row4['album_image'] = $file_path . 'images/' . $data4['album_image'];
        $row4['album_image_thumb'] =
            $file_path . 'images/thumbs/' . $data4['album_image'];

        array_push($jsonObj4, $row4);
    }

    $row['latest_album'] = $jsonObj4;

    $jsonObj3 = [];

    $query3 = "SELECT id,artist_name,artist_image FROM tbl_artist ORDER BY tbl_artist.`id` DESC LIMIT $limit";
    $sql3 = mysqli_query($mysqli, $query3);

    while ($data3 = mysqli_fetch_assoc($sql3)) {
        $row3['id'] = $data3['id'];
        $row3['artist_name'] = $data3['artist_name'];
        $row3['artist_image'] = $file_path . 'images/' . $data3['artist_image'];
        $row3['artist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data3['artist_image'];

        array_push($jsonObj3, $row3);
    }

    $row['latest_artist'] = $jsonObj3;

    $jsonObj = [];
    $data_arr = [];

    // Step 1: Get trending song IDs (single query)
    $sql_views =
        'SELECT DISTINCT tbl_mp3_views.`mp3_id`, `tbl_mp3_views`.`views` FROM tbl_mp3_views WHERE (tbl_mp3_views.`date` BETWEEN DATE_SUB(NOW(), INTERVAL 1 MONTH) AND NOW()) ORDER BY `tbl_mp3_views`.`views` DESC LIMIT 50';
    $res_views = mysqli_query($mysqli, $sql_views);

    $trending_ids = [];
    while ($row_views = mysqli_fetch_assoc($res_views)) {
        $trending_ids[] = intval($row_views['mp3_id']);
    }

    // Step 2: Batch fetch all trending songs (single query instead of N+1)
    if (!empty($trending_ids)) {
        $ids_csv = implode(',', $trending_ids);
        $favourites = get_user_favourites($mysqli, $user_id);

        $sql_trending = "SELECT * FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
				WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`id` IN ($ids_csv)";
        $result_trending = mysqli_query($mysqli, $sql_trending);

        while ($data = mysqli_fetch_assoc($result_trending)) {
            $data_arr['id'] = $data['id'];
            $data_arr['cat_id'] = $data['cat_id'];
            $data_arr['mp3_type'] = $data['mp3_type'];
            $data_arr['mp3_title'] = $data['mp3_title'];
            $data_arr['mp3_duration'] = $data['mp3_duration'] ?? '';

            // Generate signed URL for local files
            if ($data['mp3_type'] == 'local') {
                $mp3_file = generate_stream_url(
                    $file_path,
                    $data['id'],
                    $user_id
                );
            } else {
                $mp3_file = $data['mp3_url'];
            }

            $data_arr['mp3_url'] = $mp3_file;

            $data_arr['mp3_thumbnail_b'] =
                $file_path . 'images/' . $data['mp3_thumbnail'];
            $data_arr['mp3_thumbnail_s'] =
                $file_path . 'images/thumbs/' . $data['mp3_thumbnail'];

            $data_arr['mp3_artist'] = $data['mp3_artist'];
            $data_arr['mp3_description'] = $data['mp3_description'];
            $data_arr['total_rate'] = $data['total_rate'];
            $data_arr['rate_avg'] = $data['rate_avg'];
            $data_arr['total_views'] = $data['total_views'];
            $data_arr['total_download'] = $data['total_download'];

            $data_arr['is_favourite'] = isset($favourites[intval($data['id'])]);

            $data_arr['cid'] = $data['cid'];
            $data_arr['category_name'] = $data['category_name'];
            $data_arr['category_image'] =
                $file_path . 'images/' . $data['category_image'];
            $data_arr['category_image_thumb'] =
                $file_path . 'images/thumbs/' . $data['category_image'];

            array_push($jsonObj, $data_arr);
        }
    }

    $row['trending_songs'] = $jsonObj;

    $set['ONLINE_MP3'] = $row;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'home_new') {
    $limit = API_LATEST_LIMIT;

    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $jsonObj = [];
    $data_arr = [];

    $sql =
        "SELECT * FROM tbl_banner WHERE status='1' ORDER BY tbl_banner.`bid` DESC";
    $result = mysqli_query($mysqli, $sql);

    while ($data = mysqli_fetch_assoc($result)) {
        $data_arr['bid'] = $data['bid'];
        $data_arr['banner_title'] = $data['banner_title'];
        $data_arr['banner_sort_info'] = $data['banner_sort_info'];
        $data_arr['banner_image'] =
            $file_path . 'images/' . $data['banner_image'];
        $data_arr['banner_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['banner_image'];

        $songs_ids = sanitize_ids_string($data['banner_songs']);

        $query01 = "SELECT * FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
				WHERE tbl_mp3.`id` IN ($songs_ids) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'";

        $sql01 = mysqli_query($mysqli, $query01);

        $data_arr['total_songs'] = mysqli_num_rows($sql01);

        $data_arr['songs_list'] = [];

        array_push($jsonObj, $data_arr);
    }

    $row['home_banner'] = $jsonObj;

    mysqli_free_result($result);

    $jsonObj = [];
    $data_arr = [];

    $sql = "SELECT * FROM tbl_album WHERE status='1' ORDER BY tbl_album.`aid` DESC LIMIT $limit";
    $result = mysqli_query($mysqli, $sql);

    while ($data = mysqli_fetch_assoc($result)) {
        $data_arr['aid'] = $data['aid'];
        $data_arr['album_name'] = $data['album_name'];
        $data_arr['album_image'] =
            $file_path . 'images/' . $data['album_image'];
        $data_arr['album_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['album_image'];

        array_push($jsonObj, $data_arr);
    }

    $row['latest_album'] = $jsonObj;

    mysqli_free_result($result);
    $jsonObj = [];
    $data_arr = [];

    $sql = "SELECT id,artist_name,artist_image FROM tbl_artist ORDER BY tbl_artist.`id` DESC LIMIT $limit";
    $result = mysqli_query($mysqli, $sql);

    while ($data = mysqli_fetch_assoc($result)) {
        $data_arr['id'] = $data['id'];
        $data_arr['artist_name'] = $data['artist_name'];
        $data_arr['artist_image'] =
            $file_path . 'images/' . $data['artist_image'];
        $data_arr['artist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['artist_image'];

        array_push($jsonObj, $data_arr);
    }

    $row['latest_artist'] = $jsonObj;

    mysqli_free_result($result);
    $jsonObj = [];
    $data_arr = [];

    // Step 1: Get trending song IDs (single query)
    $sql_views =
        'SELECT DISTINCT tbl_mp3_views.`mp3_id`, `tbl_mp3_views`.`views` FROM tbl_mp3_views WHERE (tbl_mp3_views.`date` BETWEEN DATE_SUB(NOW(), INTERVAL 1 MONTH) AND NOW()) ORDER BY `tbl_mp3_views`.`views` DESC LIMIT 50';

    $res_views = mysqli_query($mysqli, $sql_views);

    $trending_ids = [];
    while ($row_views = mysqli_fetch_assoc($res_views)) {
        $trending_ids[] = intval($row_views['mp3_id']);
    }

    // Step 2: Batch fetch all trending songs + favourites (single query instead of N+1)
    if (!empty($trending_ids)) {
        $ids_csv = implode(',', $trending_ids);
        $favourites = get_user_favourites($mysqli, $user_id);

        $sql_trending = "SELECT * FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
				WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`id` IN ($ids_csv)";
        $result_trending = mysqli_query($mysqli, $sql_trending);

        while ($data = mysqli_fetch_assoc($result_trending)) {
            $data_arr['id'] = $data['id'];
            $data_arr['cat_id'] = $data['cat_id'];
            $data_arr['mp3_type'] = $data['mp3_type'];
            $data_arr['mp3_title'] = $data['mp3_title'];
            $data_arr['mp3_duration'] = $data['mp3_duration'] ?? '';

            // Generate signed URL for local files
            if ($data['mp3_type'] == 'local') {
                $mp3_file = generate_stream_url(
                    $file_path,
                    $data['id'],
                    $user_id
                );
            } else {
                $mp3_file = $data['mp3_url'];
            }

            $data_arr['mp3_url'] = $mp3_file;

            $data_arr['mp3_thumbnail_b'] =
                $file_path . 'images/' . $data['mp3_thumbnail'];
            $data_arr['mp3_thumbnail_s'] =
                $file_path . 'images/thumbs/' . $data['mp3_thumbnail'];

            $data_arr['mp3_artist'] = $data['mp3_artist'];
            $data_arr['mp3_description'] = $data['mp3_description'];
            $data_arr['total_rate'] = $data['total_rate'];
            $data_arr['rate_avg'] = $data['rate_avg'];
            $data_arr['total_views'] = $data['total_views'];
            $data_arr['total_download'] = $data['total_download'];

            $data_arr['is_favourite'] = isset($favourites[intval($data['id'])]);

            $data_arr['cid'] = $data['cid'];
            $data_arr['category_name'] = $data['category_name'];
            $data_arr['category_image'] =
                $file_path . 'images/' . $data['category_image'];
            $data_arr['category_image_thumb'] =
                $file_path . 'images/thumbs/' . $data['category_image'];

            array_push($jsonObj, $data_arr);
        }
    }

    $row['trending_songs'] = $jsonObj;

    $set['ONLINE_MP3'] = $row;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'all_songs') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1'";
    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' ORDER BY tbl_mp3.`id` DESC LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['total_songs'] = $total_pages['num'];
        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'latest') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' ORDER BY tbl_mp3.`id`";

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = API_LATEST_LIMIT;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' ORDER BY tbl_mp3.`id` DESC LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['total_records'] = $total_pages['num'];
        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'banner_songs') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $post_order_by = API_CAT_POST_ORDER_BY;

    $banner_id = intval($get_method['banner_id']);

    $sql_banner = "SELECT * FROM tbl_banner WHERE status='1' AND `bid`='$banner_id' ORDER BY tbl_banner.`bid` DESC";
    $res_banner = mysqli_query($mysqli, $sql_banner);
    $row_banner = mysqli_fetch_assoc($res_banner);

    $songs_ids = sanitize_ids_string($row_banner['banner_songs']);

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
			WHERE tbl_mp3.`id` IN ($songs_ids) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'";

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $sql = "SELECT * FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
			WHERE tbl_mp3.`id` IN ($songs_ids) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1' ORDER BY tbl_mp3.`id` $post_order_by LIMIT $limit, $page_limit";

    $result = mysqli_query($mysqli, $sql);

    while ($data = mysqli_fetch_assoc($result)) {
        $row['total_records'] = $total_pages['num'];
        $row['id'] = $data['id'];
        $row['cat_id'] = $data['cat_id'];
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['album_id'] = $data['album_id'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;
    mysqli_free_result($result);

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'cat_list') {
    $query_rec = 'SELECT COUNT(*) as num FROM tbl_category WHERE status=1';

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $cat_order = API_CAT_ORDER_BY;

    $query =
        'SELECT cid,category_name,category_image FROM tbl_category WHERE status=1 ORDER BY tbl_category.' .
        $cat_order .
        " LIMIT $limit, $page_limit";
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];

        $row['cid'] = $data['cid'];
        $row['category_name'] = $data['category_name'];
        $row['category_image'] =
            $file_path . 'images/' . $data['category_image'];
        $row['category_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['category_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'cat_songs') {
    $post_order_by = API_CAT_POST_ORDER_BY;

    $cat_id = intval($get_method['cat_id']);

    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`cat_id`='$cat_id' AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'";
    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query =
        "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`cat_id`='$cat_id' AND tbl_category.`status`='1' AND tbl_mp3.`status`='1' ORDER BY tbl_mp3.`id` " .
        $post_order_by .
        " LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['total_records'] = $total_pages['num'];
        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'recent_artist_list') {
    $jsonObj = [];

    $query =
        'SELECT id,artist_name,artist_image FROM tbl_artist ORDER BY tbl_artist.`id` DESC LIMIT 10';
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['id'] = $data['id'];
        $row['artist_name'] = $data['artist_name'];
        $row['artist_image'] = $file_path . 'images/' . $data['artist_image'];
        $row['artist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['artist_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'artist_list') {
    $query_rec =
        'SELECT COUNT(*) as num FROM tbl_artist ORDER BY tbl_artist.`id`';

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT id,artist_name,artist_image FROM tbl_artist ORDER BY tbl_artist.`id` LIMIT $limit, $page_limit";
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];

        $row['id'] = $data['id'];
        $row['artist_name'] = $data['artist_name'];
        $row['artist_image'] = $file_path . 'images/' . $data['artist_image'];
        $row['artist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['artist_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'artist_album_list') {
    $artist_id = intval($get_method['artist_id']);
    $query_rec =
        "SELECT COUNT(*) as num FROM tbl_album WHERE status='1' AND FIND_IN_SET(" .
        $artist_id .
        ',tbl_album.artist_ids) ORDER BY tbl_album.`aid` DESC';

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query =
        "SELECT tbl_album.*, " . album_song_count_sql() . " FROM tbl_album WHERE status='1' AND FIND_IN_SET(" .
        $artist_id .
        ",tbl_album.artist_ids) ORDER BY tbl_album.`aid` DESC LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];

        $row['aid'] = $data['aid'];
        $row['artist_ids'] = $data['artist_ids'];
        $row['total_songs'] = (int)$data['total_songs'];
        $row['album_name'] = $data['album_name'];
        $row['album_image'] = $file_path . 'images/' . $data['album_image'];
        $row['album_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['album_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'artist_name_songs') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $post_order_by = API_CAT_POST_ORDER_BY;

    $artist_name = addslashes(trim($get_method['artist_name']));

    $query_rec =
        "SELECT COUNT(*) as num FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
		WHERE FIND_IN_SET('" .
        $artist_name .
        "',tbl_mp3.`mp3_artist`) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'";
    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query =
        "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
		WHERE FIND_IN_SET('" .
        $artist_name .
        "',tbl_mp3.`mp3_artist`) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1' ORDER BY tbl_mp3.`id` DESC LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['total_records'] = $total_pages['num'];
        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'album_list') {
    $query_rec =
        "SELECT COUNT(*) as num FROM tbl_album WHERE `status`='1' ORDER BY tbl_album.`aid` DESC";

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT tbl_album.*, " . album_song_count_sql() . " FROM tbl_album WHERE `status`='1' ORDER BY tbl_album.`aid` DESC LIMIT $limit, $page_limit";
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];
        $row['total_songs'] = (int)$data['total_songs'];

        $row['aid'] = $data['aid'];
        $row['album_name'] = $data['album_name'];
        $row['album_image'] = $file_path . 'images/' . $data['album_image'];
        $row['album_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['album_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'album_songs') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $post_order_by = API_CAT_POST_ORDER_BY;

    $album_id = intval($get_method['album_id']);

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
		LEFT JOIN tbl_album ON tbl_mp3.`album_id`= tbl_album.`aid` 
		WHERE tbl_mp3.`album_id`='$album_id' AND tbl_category.`status`='1' AND tbl_album.`status`='1' AND tbl_mp3.`status`='1'";
    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query =
        "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
		LEFT JOIN tbl_album ON tbl_mp3.`album_id`= tbl_album.`aid` 
		WHERE tbl_mp3.`album_id`='$album_id' AND tbl_category.`status`='1' AND tbl_album.`status`='1' AND tbl_mp3.`status`='1' ORDER BY tbl_mp3.`id` " .
        $post_order_by .
        " LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];
        $row['id'] = $data['id'];
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['album_id'] = $data['album_id'];

        $row['aid'] = $data['aid'];
        $row['album_name'] = $data['album_name'];
        $row['album_image'] = $file_path . 'images/' . $data['album_image'];
        $row['album_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['album_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'playlist') {
    $query_rec =
        "SELECT COUNT(*) as num FROM tbl_playlist WHERE status='1' ORDER BY tbl_playlist.`pid` DESC";

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page_limit = 10;

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT * FROM tbl_playlist WHERE status='1' ORDER BY tbl_playlist.`pid` DESC LIMIT $limit, $page_limit";
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['total_records'] = $total_pages['num'];

        $row['pid'] = $data['pid'];
        $row['playlist_name'] = $data['playlist_name'];
        $row['playlist_image'] =
            $file_path . 'images/' . $data['playlist_image'];
        $row['playlist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['playlist_image'];

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'playlist_songs') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $post_order_by = API_CAT_POST_ORDER_BY;

    $playlist_id = intval($get_method['playlist_id']);

    $jsonObj = [];

    $query =
        "SELECT * FROM tbl_playlist
		where tbl_playlist.`status`='1' AND pid='" .
        $playlist_id .
        "'";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['pid'] = $data['pid'];
        $row['playlist_name'] = $data['playlist_name'];
        $row['playlist_image'] =
            $file_path . 'images/' . $data['playlist_image'];
        $row['playlist_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['playlist_image'];

        $songs_list = explode(',', $data['playlist_songs']);
        $total_records = count($songs_list);

        // Batch fetch all songs in playlist (single query instead of N+1)
        if (!empty($songs_list)) {
            $safe_ids = array_filter(
                array_map('intval', $songs_list),
                function ($v) {
                    return $v > 0;
                }
            );
            $ids_csv = implode(',', $safe_ids);
            $favourites = get_user_favourites($mysqli, $user_id);

            $page_limit = 10;
            $page = max(1, intval($get_method['page']));
            $offset = ($page - 1) * $page_limit;

            $query1 = "SELECT * FROM tbl_mp3
					LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
					WHERE tbl_mp3.`id` IN ($ids_csv) AND tbl_category.`status`='1' AND tbl_mp3.`status`='1'
					ORDER BY tbl_mp3.id DESC
					LIMIT $offset, $page_limit";

            $sql1 = mysqli_query($mysqli, $query1);

            while ($data1 = mysqli_fetch_assoc($sql1)) {
                $row1['total_records'] = "$total_records";

                $row1['id'] = $data1['id'];
                $row1['cat_id'] = $data1['cat_id'];
                $row1['mp3_type'] = $data1['mp3_type'];
                $row1['mp3_title'] = $data1['mp3_title'];
                $row1['mp3_duration'] = $data1['mp3_duration'] ?? '';

                // Generate signed URL for local files
                if ($data1['mp3_type'] == 'local') {
                    $mp3_file = generate_stream_url(
                        $file_path,
                        $data1['id'],
                        $user_id
                    );
                } else {
                    $mp3_file = $data1['mp3_url'];
                }

                $row1['mp3_url'] = $mp3_file;

                $row1['mp3_thumbnail_b'] =
                    $file_path . 'images/' . $data1['mp3_thumbnail'];
                $row1['mp3_thumbnail_s'] =
                    $file_path . 'images/thumbs/' . $data1['mp3_thumbnail'];

                $row1['mp3_artist'] = $data1['mp3_artist'];
                $row1['mp3_description'] = $data1['mp3_description'];
                $row1['total_rate'] = $data1['total_rate'];
                $row1['rate_avg'] = $data1['rate_avg'];
                $row1['total_views'] = $data1['total_views'];
                $row1['total_download'] = $data1['total_download'];

                $row1['is_favourite'] = isset(
                    $favourites[intval($data1['id'])]
                );

                $row1['cid'] = $data1['cid'];
                $row1['category_name'] = $data1['category_name'];
                $row1['category_image'] =
                    $file_path . 'images/' . $data1['category_image'];
                $row1['category_image_thumb'] =
                    $file_path . 'images/thumbs/' . $data1['category_image'];

                $row['songs_list'][] = $row1;
            }
        }

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif (
    in_array(
        $get_method['method_name'],
        [
            'user_playlists',
            'user_playlist_songs',
            'create_user_playlist',
            'rename_user_playlist',
            'delete_user_playlist',
            'add_user_playlist_songs',
            'remove_user_playlist_song',
            'reorder_user_playlist',
        ],
        true
    )
) {
    // User-created playlists (shared by mobile + web) — includes/user_playlists.php
    require_once __DIR__ . '/includes/user_playlists.php';
    handle_user_playlist_method($mysqli, $get_method, $file_path);
} elseif ($get_method['method_name'] == 'single_song') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    $jsonObj = [];

    $song_id = intval($get_method['song_id']);
    $query =
        "SELECT * FROM tbl_mp3
		LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
		WHERE tbl_mp3.`id`='" .
        $song_id .
        "' AND tbl_category.`status`='1' AND tbl_mp3.status='1'";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['id'] = $data['id'];
        $row['cat_id'] = $data['cat_id'];
        $row['mp3_type'] = $data['mp3_type'];
        $row['mp3_title'] = $data['mp3_title'];
        $row['mp3_duration'] = $data['mp3_duration'] ?? '';

        // Generate signed URL for local files
        if ($data['mp3_type'] == 'local') {
            $mp3_file = generate_stream_url($file_path, $data['id'], $user_id);
        } else {
            $mp3_file = $data['mp3_url'];
        }

        $row['mp3_url'] = $mp3_file;

        $row['mp3_thumbnail_b'] =
            $file_path . 'images/' . $data['mp3_thumbnail'];
        $row['mp3_thumbnail_s'] =
            $file_path . 'images/thumbs/' . $data['mp3_thumbnail'];

        $row['mp3_artist'] = $data['mp3_artist'];
        $row['mp3_description'] = $data['mp3_description'];
        $row['total_rate'] = $data['total_rate'];
        $row['rate_avg'] = $data['rate_avg'];
        $row['total_views'] = $data['total_views'];
        $row['total_download'] = $data['total_download'];

        $row['is_favourite'] = is_favourite($mysqli, $data['id'], $user_id);

        $row['cid'] = $data['cid'];
        $row['category_name'] = $data['category_name'];
        $row['category_image'] =
            $file_path . 'images/' . $data['category_image'];
        $row['category_image_thumb'] =
            $file_path . 'images/thumbs/' . $data['category_image'];

        if ($get_method['user_id']) {
            $query1 = mysqli_query(
                $mysqli,
                "SELECT * FROM tbl_rating WHERE post_id  = '" .
                    $song_id .
                    "' AND `ip` = '" .
                    intval($get_method['user_id']) .
                    "' "
            );
            $data1 = mysqli_fetch_assoc($query1);

            // Truthiness, not count(): $data1 is null when the user has not
            // rated this song, and count(null) is a TypeError on PHP 8 — the
            // @ suppressor only hides warnings, so it turned this request into
            // an empty HTTP 500 for every signed-in listener.
            if ($data1) {
                $row['user_rate'] = $data1['rate'];
            } else {
                $row['user_rate'] = 0;
            }
        }

        array_push($jsonObj, $row);
    }

    $view_qry = mysqli_query(
        $mysqli,
        "UPDATE tbl_mp3 SET total_views = total_views + 1 WHERE id = '" .
            $song_id .
            "'"
    );

    $mp3_id = $song_id;
    $date = date('Y-m-d');

    $start =
        date('D') != 'Mon'
            ? date('Y-m-d', strtotime('last Monday'))
            : date('Y-m-d');
    $finish =
        date('D') != 'Sat'
            ? date('Y-m-d', strtotime('next Saturday'))
            : date('Y-m-d');

    $query = "SELECT * FROM tbl_mp3_views WHERE mp3_id='$mp3_id' and date BETWEEN '$start' AND '$finish'";
    $sql = mysqli_query($mysqli, $query);

    if (mysqli_num_rows($sql) > 0) {
        $query1 = "UPDATE tbl_mp3_views SET views=views+1 WHERE mp3_id='$mp3_id' and date BETWEEN '$start' AND '$finish'";
        $sql1 = mysqli_query($mysqli, $query1);
    } else {
        $data = [
            'mp3_id' => $mp3_id,
            'views' => 1,
            'date' => $date,
        ];

        $qry = Insert('tbl_mp3_views', $data);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'song_download') {
    $jsonObj = [];

    $song_id = intval($get_method['song_id']);
    $view_qry = mysqli_query(
        $mysqli,
        "UPDATE tbl_mp3 SET total_download = total_download + 1 WHERE id = '" .
            $song_id .
            "'"
    );

    $total_dw_sql = "SELECT * FROM tbl_mp3 WHERE id='" . $song_id . "'";
    $total_dw_res = mysqli_query($mysqli, $total_dw_sql);
    $total_dw_row = mysqli_fetch_assoc($total_dw_res);

    $jsonObj = ['total_download' => $total_dw_row['total_download']];

    $set['ONLINE_MP3'][] = $jsonObj;
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'song_search') {
    $user_id = isset($get_method['user_id']) ? $get_method['user_id'] : 0;

    // Pre-fetch all user favourites for search results (single query)
    $favourites = get_user_favourites($mysqli, $user_id);

    if ($get_method['search_type'] == 'songs') {
        $query_rec =
            "SELECT COUNT(*) as num FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
			WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`mp3_title` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_mp3.mp3_title";

        $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

        $page_limit = 10;

        $page = max(1, intval($get_method['page']));
        $limit = ($page - 1) * $page_limit;

        $jsonObj0 = [];

        $query0 =
            "SELECT * FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
			WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`mp3_title` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_mp3.mp3_title LIMIT $limit, $page_limit";

        $sql0 = mysqli_query($mysqli, $query0);

        while ($data0 = mysqli_fetch_assoc($sql0)) {
            $row0['total_data'] = $total_pages['num'];
            $row0['id'] = $data0['id'];
            $row0['cat_id'] = $data0['cat_id'];
            $row0['mp3_type'] = $data0['mp3_type'];
            $row0['mp3_title'] = $data0['mp3_title'];
            $row0['mp3_duration'] = $data0['mp3_duration'] ?? '';

            // Generate signed URL for local files
            if ($data0['mp3_type'] == 'local') {
                $mp3_file = generate_stream_url(
                    $file_path,
                    $data0['id'],
                    $user_id
                );
            } else {
                $mp3_file = $data0['mp3_url'];
            }

            $row0['mp3_url'] = $mp3_file;

            $row0['mp3_thumbnail_b'] =
                $file_path . 'images/' . $data0['mp3_thumbnail'];
            $row0['mp3_thumbnail_s'] =
                $file_path . 'images/thumbs/' . $data0['mp3_thumbnail'];

            $row0['mp3_artist'] = $data0['mp3_artist'];
            $row0['mp3_description'] = $data0['mp3_description'];
            $row0['total_rate'] = $data0['total_rate'];
            $row0['rate_avg'] = $data0['rate_avg'];
            $row0['total_views'] = $data0['total_views'];
            $row0['total_download'] = $data0['total_download'];

            $row0['is_favourite'] = isset($favourites[intval($data0['id'])]);

            $row0['cid'] = $data0['cid'];
            $row0['category_name'] = $data0['category_name'];
            $row0['category_image'] =
                $file_path . 'images/' . $data0['category_image'];
            $row0['category_image_thumb'] =
                $file_path . 'images/thumbs/' . $data0['category_image'];

            array_push($jsonObj0, $row0);
        }

        $set['ONLINE_MP3'] = $jsonObj0;
    } elseif ($get_method['search_type'] == 'artist') {
        $query_rec =
            "SELECT COUNT(*) as num FROM tbl_artist
			WHERE tbl_artist.`artist_name` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_artist.artist_name";
        $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

        $page_limit = 10;

        $page = max(1, intval($get_method['page']));
        $limit = ($page - 1) * $page_limit;

        $jsonObj2 = [];

        $query2 =
            "SELECT * FROM tbl_artist
			WHERE tbl_artist.`artist_name` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_artist.artist_name LIMIT $limit, $page_limit";

        $sql2 = mysqli_query($mysqli, $query2);

        while ($data2 = mysqli_fetch_assoc($sql2)) {
            $row2['total_data'] = $total_pages['num'];
            $row2['id'] = $data2['id'];
            $row2['artist_name'] = $data2['artist_name'];
            $row2['artist_image'] =
                $file_path . 'images/' . $data2['artist_image'];
            $row2['artist_image_thumb'] =
                $file_path . 'images/thumbs/' . $data2['artist_image'];

            array_push($jsonObj2, $row2);
        }

        $set['ONLINE_MP3'] = $jsonObj2;
    } elseif ($get_method['search_type'] == 'album') {
        $query_rec =
            "SELECT COUNT(*) as num FROM tbl_album
			WHERE tbl_album.`album_name` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' AND tbl_album.`status`='1'
			ORDER BY tbl_album.album_name";
        $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

        $page_limit = 10;

        $page = max(1, intval($get_method['page']));
        $limit = ($page - 1) * $page_limit;

        $jsonObj1 = [];

        $query1 =
            "SELECT * FROM tbl_album
			WHERE tbl_album.`album_name` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' AND tbl_album.`status`='1'
			ORDER BY tbl_album.album_name LIMIT $limit, $page_limit";

        $sql1 = mysqli_query($mysqli, $query1);

        while ($data1 = mysqli_fetch_assoc($sql1)) {
            $row1['total_data'] = $total_pages['num'];
            $row1['aid'] = $data1['aid'];
            $row1['artist_ids'] = $data1['artist_ids']
                ? $data1['artist_ids']
                : '';
            $row1['album_name'] = $data1['album_name'];
            $row1['album_image'] =
                $file_path . 'images/' . $data1['album_image'];
            $row1['album_image_thumb'] =
                $file_path . 'images/thumbs/' . $data1['album_image'];

            array_push($jsonObj1, $row1);
        }

        $set['ONLINE_MP3'] = $jsonObj1;
    } else {
        $query_rec =
            "SELECT COUNT(*) as num FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
			WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`mp3_title` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_mp3.mp3_title";
        $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

        $page_limit = 10;

        $page = max(1, intval($get_method['page']));
        $limit = ($page - 1) * $page_limit;

        $jsonObj0 = [];

        $query0 =
            "SELECT * FROM tbl_mp3
			LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid`
			WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`mp3_title` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_mp3.mp3_title LIMIT $limit, $page_limit";

        $sql0 = mysqli_query($mysqli, $query0);

        while ($data0 = mysqli_fetch_assoc($sql0)) {
            $row0['total_data'] = $total_pages['num'];
            $row0['id'] = $data0['id'];
            $row0['cat_id'] = $data0['cat_id'];
            $row0['mp3_type'] = $data0['mp3_type'];
            $row0['mp3_title'] = $data0['mp3_title'];
            $row0['mp3_duration'] = $data0['mp3_duration'] ?? '';

            // Generate signed URL for local files
            if ($data0['mp3_type'] == 'local') {
                $mp3_file = generate_stream_url(
                    $file_path,
                    $data0['id'],
                    $user_id
                );
            } else {
                $mp3_file = $data0['mp3_url'];
            }

            $row0['mp3_url'] = $mp3_file;

            $row0['mp3_thumbnail_b'] =
                $file_path . 'images/' . $data0['mp3_thumbnail'];
            $row0['mp3_thumbnail_s'] =
                $file_path . 'images/thumbs/' . $data0['mp3_thumbnail'];

            $row0['mp3_artist'] = $data0['mp3_artist'];
            $row0['mp3_description'] = $data0['mp3_description'];
            $row0['total_rate'] = $data0['total_rate'];
            $row0['rate_avg'] = $data0['rate_avg'];
            $row0['total_views'] = $data0['total_views'];
            $row0['total_download'] = $data0['total_download'];

            $row0['is_favourite'] = isset($favourites[intval($data0['id'])]);

            $row0['cid'] = $data0['cid'];
            $row0['category_name'] = $data0['category_name'];
            $row0['category_image'] =
                $file_path . 'images/' . $data0['category_image'];
            $row0['category_image_thumb'] =
                $file_path . 'images/thumbs/' . $data0['category_image'];

            array_push($jsonObj0, $row0);
        }

        $row['search_songs'] = $jsonObj0;

        $jsonObj1 = [];

        $query1 =
            "SELECT * FROM tbl_album
			WHERE tbl_album.`status`='1' AND tbl_album.`album_name` like '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_album.album_name LIMIT 20";

        $sql1 = mysqli_query($mysqli, $query1);

        while ($data1 = mysqli_fetch_assoc($sql1)) {
            $row1['aid'] = $data1['aid'];
            $row1['artist_ids'] = $data1['artist_ids']
                ? $data1['artist_ids']
                : '';
            $row1['album_name'] = $data1['album_name'];
            $row1['album_image'] =
                $file_path . 'images/' . $data1['album_image'];
            $row1['album_image_thumb'] =
                $file_path . 'images/thumbs/' . $data1['album_image'];

            array_push($jsonObj1, $row1);
        }

        $row['search_album'] = $jsonObj1;

        $jsonObj2 = [];

        $query2 =
            "SELECT * FROM tbl_artist WHERE tbl_artist.`artist_name` LIKE '%" .
            like_escape($get_method['search_text']) .
            "%' ESCAPE '!' 
			ORDER BY tbl_artist.artist_name LIMIT 20";

        $sql2 = mysqli_query($mysqli, $query2);

        while ($data2 = mysqli_fetch_assoc($sql2)) {
            $row2['id'] = $data2['id'];
            $row2['artist_name'] = $data2['artist_name'];
            $row2['artist_image'] =
                $file_path . 'images/' . $data2['artist_image'];
            $row2['artist_image_thumb'] =
                $file_path . 'images/thumbs/' . $data2['artist_image'];

            array_push($jsonObj2, $row2);
        }

        $row['search_artist'] = $jsonObj2;

        $set['ONLINE_MP3'] = $row;
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'song_rating') {
    // All three were previously taken with only trim() and interpolated
    // straight into the queries below — SQL injection on an endpoint any
    // client can reach. They are integers; treat them as integers.
    $user_id = intval($get_method['user_id'] ?? 0);
    $post_id = intval($get_method['post_id'] ?? 0);
    $therate = intval($get_method['rate'] ?? 0);

    // Clamp the rating to the 1–5 scale the average is computed against.
    if ($therate < 1) {
        $therate = 1;
    }
    if ($therate > 5) {
        $therate = 5;
    }

    $rate_db1 = [];
    $stmt = $mysqli->prepare(
        'SELECT id FROM tbl_rating WHERE `post_id` = ? AND `ip` = ?'
    );
    $stmt->bind_param('ii', $post_id, $user_id);
    $stmt->execute();
    $rate_db1 = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    $stmt->close();

    if (count($rate_db1) == 0) {
        $ins = $mysqli->prepare(
            'INSERT INTO tbl_rating (post_id, rate, ip) VALUES (?, ?, ?)'
        );
        $ins->bind_param('iii', $post_id, $therate, $user_id);
        $ins->execute();
        $ins->close();

        //Total rate result
        $rate_db = [];
        $sum_rates = [];
        $sel = $mysqli->prepare(
            'SELECT rate FROM tbl_rating WHERE `post_id` = ?'
        );
        $sel->bind_param('i', $post_id);
        $sel->execute();
        $rows = $sel->get_result()->fetch_all(MYSQLI_ASSOC);
        $sel->close();

        foreach ($rows as $data) {
            $rate_db[] = $data;
            $sum_rates[] = $data['rate'];
        }

        // $rate_db is always an array here; plain count() is PHP 8 safe.
        if (count($rate_db) > 0) {
            $rate_times = count($rate_db);
            $sum_rates = array_sum($sum_rates);
            $rate_value = $sum_rates / $rate_times;
            $rate_bg = ($rate_value / 5) * 100;
        } else {
            $rate_times = 0;
            $rate_value = 0;
            $rate_bg = 0;
        }

        $rate_avg = round($rate_value);

        $upd = $mysqli->prepare(
            'UPDATE tbl_mp3 SET `total_rate` = `total_rate` + 1, `rate_avg` = ? WHERE `id` = ?'
        );
        $upd->bind_param('di', $rate_avg, $post_id);
        $upd->execute();
        $upd->close();

        $tot = $mysqli->prepare(
            'SELECT total_rate, rate_avg FROM tbl_mp3 WHERE id = ?'
        );
        $tot->bind_param('i', $post_id);
        $tot->execute();
        $total_rat_row = $tot->get_result()->fetch_assoc();
        $tot->close();

        $set['ONLINE_MP3'][] = [
            'total_rate' => $total_rat_row['total_rate'],
            'rate_avg' => $total_rat_row['rate_avg'],
            'msg' => $app_lang['rate_success'],
            'success' => '1',
        ];
    } else {
        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['rate_already'],
            'success' => '0',
        ];
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'song_report') {
    // addslashes() only escapes SQL quotes — HTML tags passed straight
    // through and manage_reports.php echoed them raw, so any user could
    // run script in an admin's session. cleanInput() strips tags; the
    // admin page also escapes on output (defence in depth).
    $report = cleanInput((string) ($get_method['report'] ?? ''));
    $r_user = intval($get_method['user_id'] ?? 0);
    $r_song = intval($get_method['song_id'] ?? 0);

    if (mb_strlen($report) > 2000) {
        $report = mb_substr($report, 0, 2000);
    }

    $stmt = $mysqli->prepare(
        'INSERT INTO tbl_reports (`user_id`,`song_id`,`report`) VALUES (?, ?, ?)'
    );
    $stmt->bind_param('iis', $r_user, $r_song, $report);
    $stmt->execute();
    $stmt->close();

    $set['ONLINE_MP3'][] = [
        'msg' => $app_lang['report_success'],
        'success' => '1',
    ];

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'song_suggest') {
    $user_id = intval($get_method['user_id']);
    // cleanInput() strips tags — these land in manage_suggestion.php,
    // which used to echo them unescaped into the admin page.
    $song_title = cleanInput((string) ($get_method['song_title'] ?? ''));
    $message = cleanInput((string) ($get_method['message'] ?? ''));
    if (mb_strlen($song_title) > 200) {
        $song_title = mb_substr($song_title, 0, 200);
    }
    if (mb_strlen($message) > 2000) {
        $message = mb_substr($message, 0, 2000);
    }

    if ($_FILES['song_image']['name'] != '') {
        $allowed_img_exts = ['png', 'jpg', 'jpeg'];
        $allowed_img_mimes = ['image/png', 'image/jpeg', 'image/gif'];

        $suggest_ext = strtolower(
            pathinfo($_FILES['song_image']['name'], PATHINFO_EXTENSION)
        );
        if (!in_array($suggest_ext, $allowed_img_exts)) {
            $set['ONLINE_MP3'][] = [
                'msg' => 'Invalid image type. Allowed: png, jpg, jpeg',
                'success' => '0',
            ];
        } else {
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $real_mime = $finfo->file($_FILES['song_image']['tmp_name']);
            if (!in_array($real_mime, $allowed_img_mimes)) {
                $set['ONLINE_MP3'][] = [
                    'msg' => 'Invalid image content.',
                    'success' => '0',
                ];
            } else {
                $song_image =
                    rand(0, 99999) .
                    '_' .
                    sanitize_filename($_FILES['song_image']['name']);
                $tpath1 = 'images/' . $song_image;
                compress_image($_FILES['song_image']['tmp_name'], $tpath1, 80);

                $stmt = $mysqli->prepare(
                    'INSERT INTO tbl_song_suggest (`user_id`,`song_title`,`song_image`,`message`) VALUES (?, ?, ?, ?)'
                );
                $stmt->bind_param(
                    'isss',
                    $user_id,
                    $song_title,
                    $song_image,
                    $message
                );
                $stmt->execute();
                $stmt->close();

                $set['ONLINE_MP3'][] = [
                    'msg' => $app_lang['suggest_success'],
                    'success' => '1',
                ];
            }
        }
    } else {
        $stmt = $mysqli->prepare(
            'INSERT INTO tbl_song_suggest (`user_id`,`song_title`,`message`) VALUES (?, ?, ?)'
        );
        $stmt->bind_param('iss', $user_id, $song_title, $message);
        $stmt->execute();
        $stmt->close();

        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['suggest_success'],
            'success' => '1',
        ];
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'user_register') {
    // NOTE: the Google/Facebook registration branches were removed.
    //  - No client ever sent type=google/facebook (mobile and web both
    //    hardcode type:"Normal"), so they were dead code.
    //  - They never verified an OAuth/ID token with the provider, so
    //    knowing a victim's email was enough to claim their account.
    //  - They stored the client-supplied `password` value in PLAINTEXT.
    // If social sign-in is added later, verify the provider ID token
    // server-side before trusting any identity claim.

    $name = trim((string) ($get_method['name'] ?? ''));
    $email = trim((string) ($get_method['email'] ?? ''));
    $password = (string) ($get_method['password'] ?? '');
    $phone = trim((string) ($get_method['phone'] ?? ''));

    $set = ['ONLINE_MP3' => []];

    // Limits mirror the tbl_users column widths in install/database.sql
    // (name varchar(150), email varchar(100), phone varchar(50)) so the
    // user gets a field-specific message instead of a generic
    // "Registration is failed" when MySQL rejects an oversized value.
    if ($name === '' || mb_strlen($name) > 150) {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Name is required (max 150 characters)',
            'success' => '0',
        ];
    } elseif (
        !filter_var($email, FILTER_VALIDATE_EMAIL) ||
        strlen($email) > 100
    ) {
        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['invalid_email_format'],
            'success' => '0',
        ];
    } elseif (strlen($phone) > 50) {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Phone number is too long (max 50 characters)',
            'success' => '0',
        ];
    } elseif (strlen($password) < 8 || strlen($password) > 200) {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Password must be at least 8 characters',
            'success' => '0',
        ];
    } else {
        // Duplicate check — prepared, no string interpolation.
        $stmt = $mysqli->prepare(
            'SELECT id FROM tbl_users WHERE email = ? LIMIT 1'
        );
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $exists = $stmt->get_result()->num_rows > 0;
        $stmt->close();

        if ($exists) {
            $set['ONLINE_MP3'][] = [
                'msg' => $app_lang['email_exist'],
                'success' => '0',
            ];
        } else {
            $hashed = hash_password($password);
            $registered = time();
            $user_type = 'Normal';
            $status = '1';

            $ins = $mysqli->prepare(
                "INSERT INTO tbl_users (user_type, name, email, password, phone, registered_on, status)
					 VALUES (?, ?, ?, ?, ?, ?, ?)"
            );
            $ins->bind_param(
                'sssssis',
                $user_type,
                $name,
                $email,
                $hashed,
                $phone,
                $registered,
                $status
            );
            $ok = $ins->execute();
            $user_id = $ok ? $mysqli->insert_id : 0;
            $ins->close();

            if (!$ok || $user_id <= 0) {
                $set['ONLINE_MP3'][] = [
                    'msg' => $app_lang['register_fail'],
                    'success' => '0',
                ];
            } else {
                $token = user_auth_issue($mysqli, $user_id);

                // Empty token => the account exists but no session can be
                // created. See the matching note in user_login.
                if ($token === '') {
                    error_log(
                        '[jambhakti] user_auth_issue failed for new user ' .
                            $user_id .
                            ' — run migrations/004_create_tbl_user_tokens.sql'
                    );
                    header('Content-Type: application/json; charset=utf-8');
                    http_response_code(500);
                    echo json_encode(
                        [
                            'ONLINE_MP3' => [
                                [
                                    'msg' =>
                                        'Account created, but sign-in failed. Please log in.',
                                    'success' => '0',
                                ],
                            ],
                        ],
                        JSON_UNESCAPED_UNICODE
                    );
                    die();
                }

                $subject = str_replace(
                    '###',
                    APP_NAME,
                    $app_lang['register_mail_lbl']
                );
                $message =
                    '<div style="background-color: #eee;" align="center"><br />
							  <table style="font-family: OpenSans,sans-serif; color: #666666;" border="0" width="600" cellspacing="0" cellpadding="0" align="center" bgcolor="#FFFFFF">
							    <tbody>
							      <tr>
							        <td colspan="2" bgcolor="#FFFFFF" align="center" ><img src="' .
                    $file_path .
                    'images/' .
                    APP_LOGO .
                    '" alt="logo" style="width:100px;height:auto"/></td>
							      </tr>
							      <br>
							      <br>
							      <tr>
							        <td colspan="2" bgcolor="#FFFFFF" align="center" style="padding-top:25px;">
							          <img src="' .
                    $file_path .
                    'assets/images/thankyoudribble.gif" alt="header" auto-height="100" width="50%"/>
							        </td>
							      </tr>
							      <tr>
							        <td width="600" valign="top" bgcolor="#FFFFFF">
							          <table style="font-family:OpenSans,sans-serif; color: #666666; font-size: 10px; padding: 15px;" border="0" width="100%" cellspacing="0" cellpadding="0" align="left">
							            <tbody>
							              <tr>
							                <td valign="top">
							                  <table border="0" align="left" cellpadding="0" cellspacing="0" style="font-family:OpenSans,sans-serif; color: #666666; font-size: 10px; width:100%;">
							                    <tbody>
							                      <tr>
							                        <td>
							                        	<p style="color: #717171; font-size: 24px; margin-top:0px; margin:0 auto; text-align:center;"><strong>' .
                    $app_lang['welcome_lbl'] .
                    ', ' .
                    htmlspecialchars($name, ENT_QUOTES, 'UTF-8') .
                    '</strong></p>
							                          	<br>
							                          	<p style="color:#15791c; font-size:18px; line-height:32px;font-weight:500;margin-bottom:30px; margin:0 auto; text-align:center;">' .
                    $app_lang['normal_register_msg'] .
                    '<br /></p>
							                          	<br/>
							                          	<p style="color:#999; font-size:17px; line-height:32px;font-weight:500;">' .
                    $app_lang['thank_you_lbl'] .
                    ' ' .
                    APP_NAME .
                    '</p>
							                            </td>
							                      </tr>
							                    </tbody>
							                  </table>
							                </td>
							              </tr>
							            </tbody>
							          </table>
							        </td>
							      </tr>
							      <tr>
							        <td style="color: #262626; padding: 20px 0; font-size: 18px; border-top:5px solid #52bfd3;" colspan="2" align="center" bgcolor="#ffffff">' .
                    $app_lang['email_copyright'] .
                    ' ' .
                    APP_NAME .
                    '.</td>
							      </tr>
							    </tbody>
							  </table>
							</div>';

                // Only send on success — the old code called send_email()
                // unconditionally, firing a mail with an undefined $message
                // on every validation failure.
                @send_email($email, $name, $subject, $message);

                $set['ONLINE_MP3'][] = [
                    'user_id' => strval($user_id),
                    'name' => $name,
                    'email' => $email,
                    'token' => $token,
                    'auth_id' => $token, // legacy field name kept for older clients
                    'msg' => $app_lang['register_success'],
                    'success' => '1',
                ];
            }
        }
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'user_login') {
    // Social login branches removed — see the note on user_register.
    // `type` is accepted but ignored; only password login is supported.
    $email = trim((string) ($get_method['email'] ?? ''));
    $password = (string) ($get_method['password'] ?? '');

    $set = ['ONLINE_MP3' => []];

    // Validate the fields here as well as in each client. Older accounts may
    // have passwords shorter than today's registration minimum, so sign-in
    // only requires a non-empty password.
    $input_error = '';
    if ($email === '') {
        $input_error = 'Enter your email address.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) {
        $input_error = 'Enter a valid email address (for example, name@example.com).';
    } elseif ($password === '') {
        $input_error = 'Enter your password.';
    }

    if ($input_error !== '') {
        $set['ONLINE_MP3'][] = ['msg' => $input_error, 'success' => '0'];
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($set, JSON_UNESCAPED_UNICODE);
        die();
    }

    // Rate limit: 10 failures per email and 30 attempts per IP, 15 min
    // windows. Stops credential stuffing against the song-app accounts.
    $ip = api_client_ip();
    $email_key = 'login_email_' . strtolower($email);
    $ip_key = 'login_ip_' . $ip;

    if (
        !user_auth_rate_ok($email_key, 10, 900) ||
        !user_auth_rate_ok($ip_key, 30, 900)
    ) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(429);
        echo json_encode(
            [
                'ONLINE_MP3' => [
                    [
                        'msg' =>
                            'Too many sign-in attempts. Please wait 15 minutes before trying again.',
                        'success' => '0',
                    ],
                ],
            ],
            JSON_UNESCAPED_UNICODE
        );
        die();
    }
    user_auth_rate_hit($ip_key, 900);

    // Prepared statement — $email used to be interpolated straight into
    // the query, which allowed authentication bypass via SQL injection.
    try {
        $avatar_select = user_avatar_column_exists($mysqli)
            ? ', avatar_url'
            : '';
        $stmt = $mysqli->prepare(
            "SELECT id, name, email, password, status, user_type{$avatar_select} FROM tbl_users
             WHERE email = ? AND LOWER(user_type) IN ('normal', 'google') AND id <> 0
             LIMIT 1"
        );
        if (!$stmt) {
            throw new RuntimeException('Could not prepare listener login lookup');
        }
        $stmt->bind_param('s', $email);
        if (!$stmt->execute()) {
            throw new RuntimeException('Could not execute listener login lookup');
        }
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
    } catch (Throwable $e) {
        error_log('[jambhakti] user_login lookup failed: ' . $e->getMessage());
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(503);
        echo json_encode(
            ['ONLINE_MP3' => [['msg' => 'Sign-in is temporarily unavailable. Please try again shortly.', 'success' => '0']]],
            JSON_UNESCAPED_UNICODE
        );
        die();
    }

    if (!$row) {
        user_auth_rate_hit($email_key, 900);
        $set['ONLINE_MP3'][] = [
            'msg' => 'No account was found for this email. Check the address or create an account.',
            'success' => '0',
        ];
    } elseif ($row['status'] != 1) {
        user_auth_rate_hit($email_key, 900);
        $set['ONLINE_MP3'][] = [
            'msg' => 'This account is suspended. Please contact support.',
            'success' => '0',
        ];
    } else {
        $pw_verify = verify_password($password, $row['password']);

        if (!$pw_verify['ok']) {
            user_auth_rate_hit($email_key, 900);
            $is_google_account = strtolower((string) ($row['user_type'] ?? '')) === 'google';
            $set['ONLINE_MP3'][] = [
                'msg' => $is_google_account
                    ? 'This account was created with Google. Choose Continue with Google to sign in. If you want password sign-in, set a password in Profile after signing in.'
                    : 'That password does not match this account. Check it and try again, or use Forgot password to reset it.',
                'success' => '0',
            ];
        } else {
            $user_id = intval($row['id']);

            // Upgrade legacy MD5 to bcrypt on first successful login.
            if (
                $pw_verify['needs_upgrade'] &&
                !empty($pw_verify['upgraded_hash'])
            ) {
                try {
                    $up = $mysqli->prepare(
                        'UPDATE tbl_users SET password = ? WHERE id = ?'
                    );
                    if ($up) {
                        $up->bind_param('si', $pw_verify['upgraded_hash'], $user_id);
                        $up->execute();
                        $up->close();
                    }
                } catch (Throwable $e) {
                    // A legacy hash upgrade is best-effort; the verified
                    // password still grants this login if the write fails.
                    error_log('[jambhakti] user_login password upgrade failed: ' . $e->getMessage());
                }
            }

            // Active log (prepared; was string-interpolated).
            try {
                $now = time();
                $chk = $mysqli->prepare(
                    'SELECT id FROM tbl_active_log WHERE user_id = ? LIMIT 1'
                );
                if (!$chk) {
                    throw new RuntimeException('Could not prepare active log lookup');
                }
                $chk->bind_param('i', $user_id);
                if (!$chk->execute()) {
                    throw new RuntimeException('Could not execute active log lookup');
                }
                $has_log = $chk->get_result()->num_rows > 0;
                $chk->close();

                if ($has_log) {
                    $lg = $mysqli->prepare(
                        'UPDATE tbl_active_log SET date_time = ? WHERE user_id = ?'
                    );
                    if (!$lg) {
                        throw new RuntimeException('Could not prepare active log update');
                    }
                    $lg->bind_param('ii', $now, $user_id);
                } else {
                    $lg = $mysqli->prepare(
                        'INSERT INTO tbl_active_log (user_id, date_time) VALUES (?, ?)'
                    );
                    if (!$lg) {
                        throw new RuntimeException('Could not prepare active log insert');
                    }
                    $lg->bind_param('ii', $user_id, $now);
                }
                $lg->execute();
                $lg->close();
            } catch (Throwable $e) {
                // Analytics/bookkeeping failures must not reject valid login.
                error_log('[jambhakti] user_login active log failed: ' . $e->getMessage());
            }

            try {
                $token = user_auth_issue($mysqli, $user_id);
            } catch (Throwable $e) {
                error_log('[jambhakti] user_login token issue failed: ' . $e->getMessage());
                $token = '';
            }

            // user_auth_issue() returns '' if tbl_user_tokens is missing
            // or the insert failed (e.g. the DB user lacks CREATE on a
            // shared host). Reporting success:1 with an empty token sends
            // the client into a login -> 401 -> logout loop with no error
            // shown anywhere, so fail loudly instead.
            if ($token === '') {
                error_log(
                    '[jambhakti] user_auth_issue failed for user ' .
                        $user_id .
                        ' — run migrations/004_create_tbl_user_tokens.sql'
                );
                header('Content-Type: application/json; charset=utf-8');
                http_response_code(500);
                echo json_encode(
                    [
                        'ONLINE_MP3' => [
                            [
                                'msg' =>
                                    'Could not start a session. Please try again later.',
                                'success' => '0',
                            ],
                        ],
                    ],
                    JSON_UNESCAPED_UNICODE
                );
                die();
            }

            $set['ONLINE_MP3'][] = [
                'user_id' => strval($user_id),
                'name' => $row['name'],
                'email' => $row['email'],
                'avatar_url' => (string) ($row['avatar_url'] ?? ''),
                'token' => $token,
                'auth_id' => $token, // legacy field name kept for older clients
                'msg' => $app_lang['login_success'],
                'success' => '1',
            ];
        }
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'user_google_login') {
    // Google Sign-In. The client signs in with Google (expo-auth-session in
    // the app, Google Identity Services on the site) and posts the resulting
    // ID token here. includes/google_auth.php verifies Google's RS256
    // signature, audience, issuer and expiry before the email inside it is
    // trusted — a client-supplied email/name is NEVER accepted.
    $id_token = trim((string) ($get_method['id_token'] ?? ''));
    $set = ['ONLINE_MP3' => []];

    // Same shape as user_login's limiter: a token is expensive to verify
    // (JWKS fetch on a cold cache), so cap attempts per IP.
    $ip = api_client_ip();
    $rate_key = 'google_ip_' . $ip;
    if (!user_auth_rate_ok($rate_key, 30, 900)) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(429);
        echo json_encode(
            [
                'ONLINE_MP3' => [
                    [
                        'msg' =>
                            'Too many sign-in attempts. Please try again later.',
                        'success' => '0',
                    ],
                ],
            ],
            JSON_UNESCAPED_UNICODE
        );
        die();
    }
    user_auth_rate_hit($rate_key, 900);

    $identity = null;
    try {
        $identity = google_verify_id_token($id_token);
    } catch (GoogleAuthError $e) {
        // The messages are safe to show: they never echo the token or
        // Google's internal errors.
        $set['ONLINE_MP3'][] = ['msg' => $e->getMessage(), 'success' => '0'];
    } catch (Throwable $e) {
        error_log(
            '[jambhakti] google_verify_id_token failed: ' . $e->getMessage()
        );
        $set['ONLINE_MP3'][] = [
            'msg' => 'Google sign-in failed. Please try again.',
            'success' => '0',
        ];
    }

    if ($identity !== null) {
        // google_sub ships in migrations/006. Detect it so a host that skipped
        // the migration reports one clear error instead of failing every
        // prepare() silently.
        $col = $mysqli->query("SHOW COLUMNS FROM tbl_users LIKE 'google_sub'");
        if (!$col || $col->num_rows === 0) {
            error_log(
                '[jambhakti] user_google_login: tbl_users.google_sub missing — run migrations/006_add_tbl_users_google_sub.sql'
            );
            $set['ONLINE_MP3'][] = [
                'msg' =>
                    'Google sign-in is not available right now. Please sign in with email.',
                'success' => '0',
            ];
        } else {
            $sub = (string) $identity['sub'];
            $email = (string) $identity['email'];
            $user_id = 0;
            $user_name = '';
            $user_email = '';
            $login_error = '';
            $has_avatar = user_avatar_column_exists($mysqli);
            $avatar_col = $has_avatar ? ', avatar_url' : '';
            $picture = user_avatar_url_from_picture(
                (string) ($identity['picture'] ?? '')
            );
            $user_avatar = '';

            // 1. Already linked: Google's stable account id wins over the
            // email, which a Google account can change.
            $stmt = $mysqli->prepare(
                'SELECT id, name, email, google_sub, status' .
                    $avatar_col .
                    ' FROM tbl_users WHERE google_sub = ? LIMIT 1'
            );
            if ($stmt) {
                $stmt->bind_param('s', $sub);
                $stmt->execute();
                $linked = $stmt->get_result()->fetch_assoc();
                $stmt->close();

                if ($linked) {
                    if (intval($linked['status']) !== 1) {
                        $login_error = $app_lang['account_deactive'];
                    } else {
                        $user_id = intval($linked['id']);
                        $user_name = $linked['name'];
                        $user_email = $linked['email'];
                        $user_avatar = (string) ($linked['avatar_url'] ?? '');
                    }
                }
            } else {
                $login_error =
                    'Google sign-in is not available right now. Please sign in with email.';
            }

            // 2. First Google sign-in for this address: link the existing
            // password account (only because Google proved the address), or
            // create a password-less Google account.
            if ($user_id === 0 && $login_error === '') {
                $stmt = $mysqli->prepare(
                    'SELECT id, name, email, google_sub, status' .
                        $avatar_col .
                        ' FROM tbl_users WHERE email = ? ORDER BY id ASC LIMIT 1'
                );
                if ($stmt) {
                    $stmt->bind_param('s', $email);
                    $stmt->execute();
                    $existing = $stmt->get_result()->fetch_assoc();
                    $stmt->close();

                    if ($existing) {
                        $existing_sub =
                            (string) ($existing['google_sub'] ?? '');
                        if (intval($existing['status']) !== 1) {
                            $login_error = $app_lang['account_deactive'];
                        } elseif (
                            $existing_sub !== '' &&
                            $existing_sub !== $sub
                        ) {
                            $login_error =
                                'This email is already linked to a different Google account.';
                        } else {
                            if ($existing_sub === '') {
                                $link = $mysqli->prepare(
                                    "UPDATE tbl_users SET google_sub = ? WHERE id = ? AND (google_sub IS NULL OR google_sub = '')"
                                );
                                if ($link) {
                                    $link_user_id = intval($existing['id']);
                                    $link->bind_param(
                                        'si',
                                        $sub,
                                        $link_user_id
                                    );
                                    $link->execute();
                                    $link->close();
                                }
                            }
                            $user_id = intval($existing['id']);
                            $user_name = $existing['name'];
                            $user_email = $existing['email'];
                            $user_avatar = (string) ($existing['avatar_url'] ?? '');
                        }
                    } else {
                        // Random password: a Google account has no password to guess,
                        // and user_login only accepts Normal accounts anyway.
                        $hashed = hash_password(bin2hex(random_bytes(32)));
                        $user_type = 'Google';
                        $status = '1';
                        $registered = time();
                        $phone = '';

                        $ins = $mysqli->prepare(
                            "INSERT INTO tbl_users (user_type, name, email, password, phone, auth_id, google_sub, registered_on, status)
								 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
                        );
                        if ($ins) {
                            $ins->bind_param(
                                'sssssssss',
                                $user_type,
                                $identity['name'],
                                $email,
                                $hashed,
                                $phone,
                                $sub,
                                $sub,
                                $registered,
                                $status
                            );
                            $ok = $ins->execute();
                            $user_id = $ok ? intval($mysqli->insert_id) : 0;
                            $ins->close();
                        }

                        if ($user_id > 0) {
                            $user_name = $identity['name'];
                            $user_email = $email;
                        } else {
                            $login_error = $app_lang['register_fail'];
                        }
                    }
                } else {
                    $login_error =
                        'Google sign-in is not available right now. Please sign in with email.';
                }
            }

            if ($user_id > 0) {
                // Active log (same bookkeeping as user_login).
                $now = time();
                $chk = $mysqli->prepare(
                    'SELECT id FROM tbl_active_log WHERE user_id = ? LIMIT 1'
                );
                if ($chk) {
                    $chk->bind_param('i', $user_id);
                    $chk->execute();
                    $has_log = $chk->get_result()->num_rows > 0;
                    $chk->close();

                    if ($has_log) {
                        $lg = $mysqli->prepare(
                            'UPDATE tbl_active_log SET date_time = ? WHERE user_id = ?'
                        );
                        if ($lg) {
                            $lg->bind_param('ii', $now, $user_id);
                            $lg->execute();
                            $lg->close();
                        }
                    } else {
                        $lg = $mysqli->prepare(
                            'INSERT INTO tbl_active_log (user_id, date_time) VALUES (?, ?)'
                        );
                        if ($lg) {
                            $lg->bind_param('ii', $user_id, $now);
                            $lg->execute();
                            $lg->close();
                        }
                    }
                }

                // Refresh the stored photo from the verified token on every
                // sign-in — Google's picture URL changes when the listener
                // updates their avatar.
                if ($has_avatar && $picture !== '') {
                    $avatar_up = $mysqli->prepare(
                        'UPDATE tbl_users SET avatar_url = ? WHERE id = ?'
                    );
                    if ($avatar_up) {
                        $avatar_up->bind_param('si', $picture, $user_id);
                        $avatar_up->execute();
                        $avatar_up->close();
                    }
                    $user_avatar = $picture;
                }

                // Before migrations/007 the photo cannot be stored, but the
                // verified token still carries it — return it for this session
                // so Google users get their avatar immediately.
                if ($user_avatar === '' && $picture !== '') {
                    $user_avatar = $picture;
                }

                $token = user_auth_issue($mysqli, $user_id);
                if ($token === '') {
                    error_log(
                        '[jambhakti] user_auth_issue failed for Google user ' .
                            $user_id .
                            ' — run migrations/004_create_tbl_user_tokens.sql'
                    );
                    header('Content-Type: application/json; charset=utf-8');
                    http_response_code(500);
                    echo json_encode(
                        [
                            'ONLINE_MP3' => [
                                [
                                    'msg' =>
                                        'Could not start a session. Please try again later.',
                                    'success' => '0',
                                ],
                            ],
                        ],
                        JSON_UNESCAPED_UNICODE
                    );
                    die();
                }

                $set['ONLINE_MP3'][] = [
                    'user_id' => strval($user_id),
                    'name' => $user_name,
                    'email' => $user_email,
                    'avatar_url' => $user_avatar,
                    'token' => $token,
                    'auth_id' => $token, // legacy field name kept for older clients
                    'msg' => $app_lang['login_success'],
                    'success' => '1',
                ];
            } else {
                $set['ONLINE_MP3'][] = [
                    'msg' =>
                        $login_error !== ''
                            ? $login_error
                            : 'Google sign-in failed. Please try again.',
                    'success' => '0',
                ];
            }
        }
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'user_logout') {
    // Revoke the presented token so a stolen copy stops working.
    $token = (string) ($get_method['token'] ?? ($get_method['auth_id'] ?? ''));
    $revoked = user_auth_revoke($mysqli, $token);

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(
        [
            'ONLINE_MP3' => [
                [
                    'msg' => 'Logged out',
                    'revoked' => $revoked ? '1' : '0',
                    'success' => '1',
                ],
            ],
        ],
        JSON_UNESCAPED_UNICODE
    );
    die();
} elseif ($get_method['method_name'] == 'user_profile') {
    $jsonObj = [];

    $user_id = $get_method['user_id'];
    $qry = "SELECT * FROM tbl_users WHERE id = '" . intval($user_id) . "'";
    $result = mysqli_query($mysqli, $qry);

    $row = mysqli_fetch_assoc($result);

    $data['success'] = '1';
    $data['user_id'] = $row['id'];
    $data['name'] = $row['name'];
    $data['email'] = $row['email'] != '' ? $row['email'] : '';
    $data['phone'] = $row['phone'] != '' ? $row['phone'] : '';
    $data['avatar_url'] = (string) ($row['avatar_url'] ?? '');

    array_push($jsonObj, $data);

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo $val = json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'user_profile_update') {
    $jsonObj = [];
    $new_password = trim((string) ($get_method['password'] ?? ''));

    $user_id_safe = intval($get_method['user_id']);
    $sql = "SELECT * FROM tbl_users WHERE `id` = '" . $user_id_safe . "'";
    $result = mysqli_query($mysqli, $sql);
    $row = mysqli_fetch_assoc($result);

    if (
        $new_password !== '' &&
        (strlen($new_password) < 8 || strlen($new_password) > 200)
    ) {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Password must be between 8 and 200 characters.',
            'success' => '0',
        ];

        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($set, JSON_UNESCAPED_UNICODE);
        exit();
    } elseif (!filter_var($get_method['email'], FILTER_VALIDATE_EMAIL)) {
        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['invalid_email_format'],
            'success' => '0',
        ];

        header('Content-Type: application/json; charset=utf-8');
        $json = json_encode($set);
        echo $json;
        exit();
    } elseif (
        $row['email'] == $get_method['email'] and
        $row['id'] != $user_id_safe
    ) {
        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['email_exist'],
            'success' => '0',
        ];
    } else {
        $data = [
            'name' => cleanInput($get_method['name']),
            'email' => trim($get_method['email']),
            'phone' => cleanInput($get_method['phone']),
        ];

        $password_changed = false;
        if ($new_password !== '') {
            $data = array_merge($data, [
                'password' => hash_password($new_password),
            ]);
            $password_changed = true;
        }

        $user_edit = Update(
            'tbl_users',
            $data,
            "WHERE id = '" . $user_id_safe . "'"
        );

        // A password change must invalidate every other session, or a
        // stolen token keeps working for the full 30-day TTL — which is
        // exactly why someone changes their password. forgot_pass already
        // does this; this path did not.
        if ($password_changed) {
            user_auth_revoke_all($mysqli, $user_id_safe);
            $fresh_token = user_auth_issue($mysqli, $user_id_safe);
            $set['ONLINE_MP3'][] = [
                'msg' => $app_lang['update_success'],
                'token' => $fresh_token,
                'auth_id' => $fresh_token,
                'user_id' => (string) $user_id_safe,
                'success' => '1',
            ];
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode($set, JSON_UNESCAPED_UNICODE);
            die();
        }

        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['update_success'],
            'success' => '1',
        ];
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'forgot_pass') {
    // Step 1 of 2 — email a short reset CODE. The password is NOT changed
    // here: that only happens in reset_password once the real code is
    // presented.
    //
    // The old flow REPLACED the listener's password on every
    // unauthenticated request and emailed the new password in clear
    // text. Anyone could lock a listener out of their account (and
    // revoke every session) by hitting this endpoint, and the reply
    // said "Email not found" for unknown addresses, which turned it
    // into a user-enumeration oracle.
    //
    // 3 per email and 10 per IP per hour.
    $email = trim((string) ($get_method['user_email'] ?? ''));

    if (
        !user_auth_rate_ok('forgot_' . strtolower($email), 3, 3600) ||
        !user_auth_rate_ok('forgot_ip_' . api_client_ip(), 10, 3600)
    ) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(429);
        echo json_encode(
            [
                'ONLINE_MP3' => [
                    [
                        'msg' =>
                            'Too many reset requests. Please try again later.',
                        'success' => '0',
                    ],
                ],
            ],
            JSON_UNESCAPED_UNICODE
        );
        die();
    }
    user_auth_rate_hit('forgot_' . strtolower($email), 3600);
    user_auth_rate_hit('forgot_ip_' . api_client_ip(), 3600);

    $set = ['ONLINE_MP3' => []];

    $stmt = $mysqli->prepare(
        "SELECT id, name, email FROM tbl_users WHERE email = ? AND `user_type`='Normal' AND `id` <> 0 LIMIT 1"
    );
    $stmt->bind_param('s', $email);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    // Mail the code only when the account exists; otherwise fall through
    // to the same generic answer, so the endpoint cannot be used to
    // discover which addresses are registered.
    if ($row && trim((string) $row['email']) !== '') {
        user_auth_ensure_reset_table($mysqli);
        $user_id = intval($row['id']);

        // Invalidate any earlier outstanding code for this listener.
        if (
            $inv = $mysqli->prepare(
                'UPDATE tbl_user_password_resets SET used = 1 WHERE user_id = ? AND used = 0'
            )
        ) {
            $inv->bind_param('i', $user_id);
            $inv->execute();
            $inv->close();
        }

        $code = user_auth_reset_code(8);
        $code_hash = hash('sha256', $code);
        $now = time();
        $expires_at = $now + 1800; // 30 minutes

        // Only mail a code that actually reached the table: if the
        // migration was skipped (or the DB user cannot write), emailing a
        // code that reset_password can never match is worse than silence.
        $code_stored = false;
        if (
            $ins = $mysqli->prepare(
                "INSERT INTO tbl_user_password_resets (user_id, code_hash, expires_at, used, attempts, created_at)
				 VALUES (?, ?, ?, 0, 0, ?)"
            )
        ) {
            $ins->bind_param('isii', $user_id, $code_hash, $expires_at, $now);
            $code_stored = $ins->execute();
            $ins->close();
        } else {
            error_log(
                '[jambhakti] forgot_pass: could not insert reset code — run migrations/007_create_tbl_user_password_resets.sql'
            );
        }

        // Opportunistic cleanup of long-dead rows.
        $mysqli->query(
            'DELETE FROM tbl_user_password_resets WHERE expires_at < ' .
                ($now - 86400)
        );

        // subject
        $subject = str_replace(
            '###',
            APP_NAME,
            $app_lang['forgot_password_sub_lbl']
        );

        $app_name = APP_NAME;
        $logo_url = $file_path . 'images/' . APP_LOGO;
        $safe_name = htmlspecialchars(
            (string) $row['name'],
            ENT_QUOTES,
            'UTF-8'
        );
        $message = <<<HTML
<div style="background-color:#f9f9f9;" align="center"><br />
<table style="font-family:OpenSans,sans-serif;color:#666666;" border="0" width="600" cellspacing="0" cellpadding="0" align="center" bgcolor="#FFFFFF">
<tbody>
<tr>
<td colspan="2" bgcolor="#FFFFFF" align="center"><img src="{$logo_url}" alt="header" style="width:100px;height:auto"/></td>
</tr>
<tr>
<td width="600" valign="top" bgcolor="#FFFFFF"><br>
<table style="font-family:OpenSans,sans-serif;color:#666666;font-size:10px;padding:15px;" border="0" width="100%" cellspacing="0" cellpadding="0" align="left">
<tbody>
<tr>
<td valign="top"><table border="0" align="left" cellpadding="0" cellspacing="0" style="font-family:OpenSans,sans-serif;color:#666666;font-size:10px;width:100%;">
<tbody>
<tr>
<td>
<p style="color:#262626;font-size:24px;margin-top:0px;"><strong>{$app_lang['dear_lbl']} {$safe_name}</strong></p>
<p style="color:#262626;font-size:17px;line-height:32px;font-weight:500;margin-top:5px;">Use this code to choose a new password:</p>
<p style="color:#262626;font-size:28px;line-height:40px;font-weight:700;letter-spacing:5px;margin-top:5px;">{$code}</p>
<p style="color:#262626;font-size:15px;line-height:30px;font-weight:500;margin-top:5px;">The code expires in 30 minutes. Your current password still works until you complete the reset.</p>
<p style="color:#262626;font-size:15px;line-height:30px;font-weight:500;margin-bottom:30px;">If you did not request this, you can ignore this email — no password has been changed.</p>
<p style="color:#262626;font-size:17px;line-height:32px;font-weight:500;margin-bottom:30px;">{$app_lang['thank_you_lbl']} {$app_name}</p>
</td>
</tr>
</tbody>
</table></td>
</tr>
</tbody>
</table></td>
</tr>
<tr>
<td style="color:#262626;padding:20px 0;font-size:18px;border-top:5px solid #52bfd3;" colspan="2" align="center" bgcolor="#ffffff">{$app_lang['email_copyright']} {$app_name}.</td>
</tr>
</tbody>
</table>
</div>
HTML;

        // Send failures are swallowed on purpose: reporting "mail failed"
        // only for real accounts would re-introduce account enumeration.
        // send_email() writes the SMTP error to the error log.
        if ($code_stored) {
            @send_email($row['email'], $row['name'], $subject, $message);
        }
    }

    // Same answer whether or not the address is registered.
    $set['ONLINE_MP3'][] = [
        'msg' => "If that address has an account, we've emailed a reset code.",
        'success' => '1',
    ];

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'reset_password') {
    // Step 2 of 2 — the listener presents the emailed code and picks a
    // new password. Only here does the password change, and only after
    // the code was verified.
    $email = trim((string) ($get_method['user_email'] ?? ''));
    $code = strtoupper(trim((string) ($get_method['code'] ?? '')));
    $new_password = (string) ($get_method['new_password'] ?? '');

    $set = ['ONLINE_MP3' => []];

    if ($email === '' || $code === '') {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Enter the code from your email.',
            'success' => '0',
        ];
    } elseif (strlen($new_password) < 8 || strlen($new_password) > 200) {
        // Same rule as user_register.
        $set['ONLINE_MP3'][] = [
            'msg' => 'Password must be at least 8 characters.',
            'success' => '0',
        ];
    } else {
        // Throttle code guessing per IP, independent of step 1.
        if (!user_auth_rate_ok('reset_ip_' . api_client_ip(), 20, 3600)) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(429);
            echo json_encode(
                [
                    'ONLINE_MP3' => [
                        [
                            'msg' =>
                                'Too many attempts. Please try again later.',
                            'success' => '0',
                        ],
                    ],
                ],
                JSON_UNESCAPED_UNICODE
            );
            die();
        }
        user_auth_rate_hit('reset_ip_' . api_client_ip(), 3600);

        $stmt = $mysqli->prepare(
            "SELECT id FROM tbl_users WHERE email = ? AND `user_type`='Normal' AND `id` <> 0 LIMIT 1"
        );
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        // Generic error: never reveal whether the account or the code was wrong.
        if (!$row) {
            $set['ONLINE_MP3'][] = [
                'msg' => 'Invalid or expired code.',
                'success' => '0',
            ];
        } else {
            $user_id = intval($row['id']);
            user_auth_ensure_reset_table($mysqli);
            $now = time();

            $reset = null;
            $sel = $mysqli->prepare(
                "SELECT id, code_hash, attempts FROM tbl_user_password_resets
					 WHERE user_id = ? AND used = 0 AND expires_at >= ?
					 ORDER BY id DESC LIMIT 1"
            );
            if ($sel) {
                $sel->bind_param('ii', $user_id, $now);
                $sel->execute();
                $reset = $sel->get_result()->fetch_assoc();
                $sel->close();
            }

            if (!$reset) {
                $set['ONLINE_MP3'][] = [
                    'msg' => 'Invalid or expired code.',
                    'success' => '0',
                ];
            } else {
                $reset_id = intval($reset['id']);

                if (intval($reset['attempts']) >= 5) {
                    // Too many guesses on this code — burn it.
                    if (
                        $b = $mysqli->prepare(
                            'UPDATE tbl_user_password_resets SET used = 1 WHERE id = ?'
                        )
                    ) {
                        $b->bind_param('i', $reset_id);
                        $b->execute();
                        $b->close();
                    }
                    $set['ONLINE_MP3'][] = [
                        'msg' => 'Invalid or expired code.',
                        'success' => '0',
                    ];
                } elseif (
                    !hash_equals(
                        (string) $reset['code_hash'],
                        hash('sha256', $code)
                    )
                ) {
                    if (
                        $a = $mysqli->prepare(
                            'UPDATE tbl_user_password_resets SET attempts = attempts + 1 WHERE id = ?'
                        )
                    ) {
                        $a->bind_param('i', $reset_id);
                        $a->execute();
                        $a->close();
                    }
                    $set['ONLINE_MP3'][] = [
                        'msg' => 'Invalid or expired code.',
                        'success' => '0',
                    ];
                } else {
                    // Correct code → set the password, burn the code, revoke every session.
                    $updated = false;
                    $new_hash = hash_password($new_password);
                    if (
                        $upd = $mysqli->prepare(
                            'UPDATE tbl_users SET `password` = ? WHERE `id` = ?'
                        )
                    ) {
                        $upd->bind_param('si', $new_hash, $user_id);
                        $updated = $upd->execute();
                        $upd->close();
                    }
                    if (
                        $burn = $mysqli->prepare(
                            'UPDATE tbl_user_password_resets SET used = 1 WHERE id = ?'
                        )
                    ) {
                        $burn->bind_param('i', $reset_id);
                        $burn->execute();
                        $burn->close();
                    }

                    // The password just changed — invalidate every existing session
                    // so an attacker who already holds a token loses access too.
                    user_auth_revoke_all($mysqli, $user_id);

                    if ($updated) {
                        $set['ONLINE_MP3'][] = [
                            'msg' =>
                                'Password updated. Please sign in with your new password.',
                            'success' => '1',
                        ];
                    } else {
                        $set['ONLINE_MP3'][] = [
                            'msg' =>
                                'Could not update the password. Please try again.',
                            'success' => '0',
                        ];
                    }
                }
            }
        }
    }

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'favourite_post') {
    $jsonObj = [];

    $post_id = intval($get_method['post_id']);
    $type = addslashes(trim($get_method['type']));
    $user_id = intval($get_method['user_id']);

    $sql = "SELECT * FROM tbl_favourite WHERE `post_id`='$post_id' AND `user_id`='$user_id' AND `type`='$type'";
    $res = mysqli_query($mysqli, $sql);

    if (mysqli_num_rows($res) == 0) {
        $data = [
            'post_id' => $post_id,
            'user_id' => $user_id,
            'type' => $type,
            'created_at' => strtotime(date('d-m-Y h:i:s A')),
        ];

        $qry = Insert('tbl_favourite', $data);

        $set['ONLINE_MP3'][] = [
            'msg' => $app_lang['favourite_success'],
            'success' => '1',
        ];
    } else {
        $deleteSql = "DELETE FROM tbl_favourite WHERE `post_id`='$post_id' AND `user_id`='$user_id' AND `type`='$type'";

        if (mysqli_query($mysqli, $deleteSql)) {
            $set['ONLINE_MP3'][] = [
                'msg' => $app_lang['favourite_remove_success'],
                'success' => '0',
            ];
        } else {
            $set['ONLINE_MP3'][] = [
                'msg' => $app_lang['favourite_remove_error'],
                'success' => '1',
            ];
        }
    }

    header('Content-Type: application/json; charset=utf-8');
    $json = json_encode($set);
    echo $json;
    exit();
} elseif ($get_method['method_name'] == 'get_favourite_post') {
    $jsonObj = [];

    $type = addslashes(trim($get_method['type']));
    $user_id = intval($get_method['user_id']);

    $page_limit = 10;

    switch ($type) {
        case 'song':
            $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
								LEFT JOIN tbl_favourite ON tbl_mp3.`id`= tbl_favourite.`post_id`
								LEFT JOIN tbl_category ON tbl_mp3.`cat_id`=tbl_category.`cid` 
								WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_favourite.`user_id`='$user_id' AND tbl_favourite.`type`='$type' ORDER BY tbl_favourite.`id` DESC";

            $total_pages = mysqli_fetch_array(
                mysqli_query($mysqli, $query_rec)
            );

            $page = max(1, intval($get_method['page']));
            $limit = ($page - 1) * $page_limit;

            $jsonObj = [];

            $query = "SELECT tbl_mp3.*, tbl_category.* FROM tbl_mp3
							LEFT JOIN tbl_favourite ON tbl_mp3.`id`= tbl_favourite.`post_id`
							LEFT JOIN tbl_category ON tbl_mp3.`cat_id`=tbl_category.`cid` 
							WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_favourite.`user_id`='$user_id' AND tbl_favourite.`type`='$type' ORDER BY tbl_favourite.`id` DESC LIMIT $limit, $page_limit";

            $sql = mysqli_query($mysqli, $query);

            while ($data = mysqli_fetch_assoc($sql)) {
                $row = build_song_row($mysqli, $data, $user_id, $file_path);
                $row['total_songs'] = $total_pages['num'];
                array_push($jsonObj, $row);
            }
            break;

        default:

            break;
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    $json = json_encode($set);
    echo $json;
    exit();
} elseif ($get_method['method_name'] == 'get_recent_songs') {
    $jsonObj = [];

    // Sanitize songs_ids to only numeric values (prevent SQL injection)
    $raw_ids = explode(',', trim($get_method['songs_ids'] ?? ''));
    $safe_ids = array_filter(array_map('intval', $raw_ids), function ($v) {
        return $v > 0;
    });
    $ids = implode(',', $safe_ids);
    if ($ids === '') {
        $ids = '0';
    }

    $user_id = intval($get_method['user_id']);

    $page_limit = 10;

    $query_rec = "SELECT COUNT(*) as num FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`=tbl_category.`cid` 
				WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`id` IN ($ids) ORDER BY tbl_mp3.`id` DESC";

    $total_pages = mysqli_fetch_array(mysqli_query($mysqli, $query_rec));

    $page = max(1, intval($get_method['page']));
    $limit = ($page - 1) * $page_limit;

    $jsonObj = [];

    $query = "SELECT * FROM tbl_mp3
				LEFT JOIN tbl_category ON tbl_mp3.`cat_id`= tbl_category.`cid` 
				WHERE tbl_mp3.`status`='1' AND tbl_category.`status`='1' AND tbl_mp3.`id` IN ($ids) ORDER BY tbl_mp3.`id` DESC LIMIT $limit, $page_limit";

    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row = build_song_row($mysqli, $data, $user_id, $file_path);
        $row['total_songs'] = $total_pages['num'];
        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    $json = json_encode($set);
    echo $json;
    exit();
} elseif ($get_method['method_name'] == 'app_details') {
    $jsonObj = [];

    $query = "SELECT * FROM tbl_settings WHERE id='1'";
    $sql = mysqli_query($mysqli, $query);

    while ($data = mysqli_fetch_assoc($sql)) {
        $row['app_name'] = $data['app_name'];
        $row['app_logo'] = $data['app_logo'];
        // Bare filename only — public web consumers (site sidebar) need the
        // same absolute URL every other image in this API ships with
        // (see build_song_row: $file_path . 'images/' . ...).
        $logo_src = trim($data['app_logo']);
        $row['app_logo_url'] =
            $logo_src === ''
                ? ''
                : (preg_match('#^https?://#i', $logo_src)
                    ? $logo_src
                    : $file_path . 'images/' . ltrim($logo_src, '/'));
        $row['app_version'] = $data['app_version'];
        $row['app_author'] = $data['app_author'];
        $row['app_contact'] = $data['app_contact'];
        $row['app_email'] = $data['app_email'];
        $row['app_website'] = $data['app_website'];
        // Store links may be absent until migration 009 has run.
        $play_store_url = trim((string)($data['play_store_url'] ?? ''));
        if ($play_store_url === '') {
            $play_store_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app';
        }
        $row['play_store_url'] = $play_store_url;
        $row['app_store_url'] = $data['app_store_url'] ?? '';
        $row['app_description'] = stripslashes($data['app_description']);
        $row['app_developed_by'] = $data['app_developed_by'];

        $row['app_privacy_policy'] = stripslashes($data['app_privacy_policy']);

        $row['package_name'] = $data['package_name'];
        $row['publisher_id'] = $data['publisher_id'];

        $row['interstital_ad'] = $data['interstital_ad'];
        $row['interstital_ad_type'] = $data['interstital_ad_type'];

        $row['interstital_ad_id'] =
            $data['interstital_ad_type'] == 'facebook'
                ? $data['interstital_facebook_id']
                : $data['interstital_ad_id'];

        $row['interstital_ad_click'] = $data['interstital_ad_click'];

        $row['banner_ad'] = $data['banner_ad'];
        $row['banner_ad_type'] = $data['banner_ad_type'];

        $row['banner_ad_id'] =
            $data['banner_ad_type'] == 'facebook'
                ? $data['banner_facebook_id']
                : $data['banner_ad_id'];

        $row['native_ad'] = $data['native_ad'];
        $row['native_ad_type'] = $data['native_ad_type'];

        $row['native_ad_id'] =
            $data['native_ad_type'] == 'facebook'
                ? $data['native_facebook_id']
                : $data['native_ad_id'];

        $row['native_position'] = $data['native_position'];

        $row['song_download'] = $data['song_download'];

        $legacy_update_on = in_array(strtolower(trim((string)($data['app_update_status'] ?? 'false'))), ['true', '1'], true);
        $legacy_cancel_on = in_array(strtolower(trim((string)($data['cancel_update_status'] ?? 'false'))), ['true', '1'], true);
        $app_update_mode = strtolower(trim((string)($data['app_update_mode'] ?? '')));
        if (!in_array($app_update_mode, ['off', 'reminder', 'lock'], true)) {
            $app_update_mode = !$legacy_update_on ? 'off' : ($legacy_cancel_on ? 'reminder' : 'lock');
        }
        $has_min_version_code = isset($data['app_min_version_code']);
        $minimum_version_code = $has_min_version_code
            ? max(1, (int)$data['app_min_version_code'])
            : 0;
        $row['app_update_mode'] = $app_update_mode;
        $row['app_min_version_code'] = $minimum_version_code;
        $row['app_update_status'] = $app_update_mode === 'off' ? 'false' : 'true';
        // Legacy mobile builds compare this field with their version string.
        // Keep it populated with the configured minimum build code for them.
        $row['app_new_version'] = $has_min_version_code
            ? (string)($data['app_version'] ?? '')
            : (string)($data['app_new_version'] ?? '');
        $row['app_update_desc'] = stripslashes($data['app_update_desc']);
        $row['app_redirect_url'] = trim((string)($data['app_redirect_url'] ?? '')) ?: $play_store_url;
        $row['cancel_update_status'] = $app_update_mode === 'reminder' ? 'true' : 'false';

        array_push($jsonObj, $row);
    }

    $set['ONLINE_MP3'] = $jsonObj;

    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set, JSON_UNESCAPED_UNICODE);
    die();
} elseif ($get_method['method_name'] == 'save_push_token') {
    require_once __DIR__ . '/includes/push_devices.php';
    $user_id = intval($get_method['user_id']);
    // `token` is reserved for the authenticated user's session token.
    $token = trim((string)($get_method['push_token'] ?? ''));
    $platform = strtolower(trim((string)($get_method['platform'] ?? '')));

    if ($user_id <= 0 || $token === '' || strlen($token) > 255) {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Invalid parameters !',
            'success' => '0',
        ];
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($set);
        die();
    }

    if ($platform != 'android' && $platform != 'ios') {
        $set['ONLINE_MP3'][] = [
            'msg' => 'Invalid platform !',
            'success' => '0',
        ];
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($set);
        die();
    }

    try {
        push_ensure_device_table($mysqli);
    } catch (Throwable $error) {
        error_log('Push registration schema: ' . $error->getMessage());
        http_response_code(503);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ONLINE_MP3' => [['success' => '0', 'msg' => 'Notification registration is temporarily unavailable. Please try again later.']]]);
        die();
    }

    $now = time();
    $stmt = $mysqli->prepare(
        "INSERT INTO tbl_push_tokens (user_id, token, platform, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE user_id = VALUES(user_id),
                                 platform = VALUES(platform),
                                 updated_at = VALUES(updated_at)"
    );
    if (!$stmt) {
        $set['ONLINE_MP3'][] = ['msg' => 'Could not save token', 'success' => '0'];
    } else {
        $stmt->bind_param('issii', $user_id, $token, $platform, $now, $now);
        $ok = $stmt->execute();
        $stmt->close();
        $set['ONLINE_MP3'][] = $ok
            ? ['msg' => 'Push token saved successfully...', 'success' => '1']
            : ['msg' => 'Could not save token', 'success' => '0'];
    }
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set);
    die();
} elseif ($get_method['method_name'] == 'delete_push_token') {
    $user_id = intval($get_method['user_id']);
    $token = trim((string)($get_method['push_token'] ?? ''));

    if ($user_id <= 0 || $token === '') {
        $set['ONLINE_MP3'][] = ['msg' => 'Invalid parameters !', 'success' => '0'];
    } else {
        $stmt = $mysqli->prepare('DELETE FROM tbl_push_tokens WHERE user_id = ? AND token = ?');
        if ($stmt) {
            $stmt->bind_param('is', $user_id, $token);
            $stmt->execute();
            $stmt->close();
            $set['ONLINE_MP3'][] = ['msg' => 'Push token removed', 'success' => '1'];
        } else {
            $set['ONLINE_MP3'][] = ['msg' => 'Could not remove token', 'success' => '0'];
        }
    }
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($set);
    die();
} else {
    // Unknown method_name — return a proper JSON error envelope instead of
    // falling through to the second checkSignSalt() call (which emitted
    // HTTP 200 with an empty body).
    $set['ONLINE_MP3'] = [
        [
            'msg' =>
                'Unknown method_name: ' .
                htmlspecialchars($get_method['method_name'] ?? ''),
            'success' => '-1',
        ],
    ];
    header('Content-Type: application/json; charset=utf-8');
    http_response_code(400);
    echo json_encode($set);
    die();
}
?>
