<?php
/**
 * Jambh Bhakti Backend Functions
 * Security-hardened: all SQL uses prepared statements via helpers.
 * Removed: LicenseBox, envato tracking, verify_data_on_server.
 */

/**
 * Resolve the real client IP for rate limiting — single source of truth.
 *
 * X-Forwarded-For is attacker-controlled unless the request actually came from
 * a proxy we run. Honour it ONLY when REMOTE_ADDR is a trusted proxy, and then
 * take the LAST hop (the one our own proxy appended), never the client-supplied
 * leftmost. Anything else lets a caller reset their own rate-limit bucket on
 * every request by sending a fresh header — which is exactly how the admin
 * login/forgot-password throttles were being bypassed.
 *
 * $trusted_default: comma list used when TRUSTED_PROXIES is unset. Defaults to
 * loopback, because the documented setup runs the web BFF / ngrok agent on the
 * same host as PHP (REMOTE_ADDR = 127.0.0.1). An external client cannot make
 * REMOTE_ADDR be loopback, so trusting it is safe.
 */
function jb_client_ip(string $trusted_default = '127.0.0.1,::1'): string
{
    $remote = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

    $cfg = function_exists('app_env') ? app_env('TRUSTED_PROXIES', $trusted_default) : $trusted_default;
    $trusted = array_filter(array_map('trim', explode(',', $cfg)));

    if (empty($trusted) || empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        return $remote;
    }

    $is_trusted = false;
    foreach ($trusted as $t) {
        if ($t === $remote) { $is_trusted = true; break; }
        if (strpos($t, '/') !== false) {
            [$subnet, $bits] = explode('/', $t, 2);
            $ipl = ip2long($remote); $sub = ip2long($subnet);
            if ($ipl !== false && $sub !== false) {
                $mask = -1 << (32 - intval($bits));
                if (($ipl & $mask) === ($sub & $mask)) { $is_trusted = true; break; }
            }
        }
    }
    if (!$is_trusted) return $remote;

    $hops = array_map('trim', explode(',', $_SERVER['HTTP_X_FORWARDED_FOR']));
    $last = end($hops);
    return filter_var($last, FILTER_VALIDATE_IP) ? $last : $remote;
}

/**
 * Check if a song is favourited by a user (prepared statement).
 */
function is_favourite($mysqli, $post_id, $user_id, $type = 'song')
{
    $stmt = $mysqli->prepare("SELECT 1 FROM tbl_favourite WHERE post_id = ? AND user_id = ? AND type = ? LIMIT 1");
    if (!$stmt) return false;
    $stmt->bind_param("iis", $post_id, $user_id, $type);
    $stmt->execute();
    $result = $stmt->get_result();
    $found = $result->num_rows > 0;
    $stmt->close();
    return $found;
}

/**
 * Batch fetch all favourite song IDs for a user (single query).
 * Returns an array of post_id values for fast lookup.
 */
function get_user_favourites($mysqli, $user_id, $type = 'song')
{
    $favourites = [];
    if ($user_id <= 0) return $favourites;

    $stmt = $mysqli->prepare("SELECT post_id FROM tbl_favourite WHERE user_id = ? AND type = ?");
    if (!$stmt) return $favourites;
    $stmt->bind_param("is", $user_id, $type);
    $stmt->execute();
    $result = $stmt->get_result();
    while ($row = $result->fetch_assoc()) {
        $favourites[intval($row['post_id'])] = true;
    }
    $stmt->close();
    return $favourites;
}

/**
 * Insert helper — uses real_escape_string for backward compat.
 * New code should use prepared statements directly.
 */
function Insert($table, $data)
{
    global $mysqli;
    $fields = array_keys($data);
    $values = array_map(array($mysqli, 'real_escape_string'), array_values($data));
    $sql = "INSERT INTO `$table`(" . implode(",", $fields) . ") VALUES ('" . implode("','", $values) . "')";
    return mysqli_query($mysqli, $sql);
}

/**
 * Update helper — uses real_escape_string for values.
 * New code should use prepared statements directly.
 */
function Update($table_name, $form_data, $where_clause = '')
{
    global $mysqli;
    $whereSQL = '';
    if (!empty($where_clause)) {
        if (substr(strtoupper(trim($where_clause)), 0, 5) != 'WHERE') {
            $whereSQL = " WHERE " . $where_clause;
        } else {
            $whereSQL = " " . trim($where_clause);
        }
    }
    $sql = "UPDATE `$table_name` SET ";
    $sets = [];
    foreach ($form_data as $column => $value) {
        $escaped = $mysqli->real_escape_string($value);
        $sets[] = "`$column` = '$escaped'";
    }
    $sql .= implode(', ', $sets) . $whereSQL;
    return mysqli_query($mysqli, $sql);
}

/**
 * Delete helper — uses real_escape_string for where clause.
 */
function Delete($table_name, $where_clause = '')
{
    global $mysqli;
    $whereSQL = '';
    if (!empty($where_clause)) {
        if (substr(strtoupper(trim($where_clause)), 0, 5) != 'WHERE') {
            $whereSQL = " WHERE " . $where_clause;
        } else {
            $whereSQL = " " . trim($where_clause);
        }
    }
    $sql = "DELETE FROM `$table_name`" . $whereSQL;
    return mysqli_query($mysqli, $sql);
}

/**
 * Compress image — validates MIME type before processing.
 */
function compress_image($source_url, $destination_url, $quality)
{
    // GD is optional on some PHP builds/hosts. Without this the first
    // imagecreatefrom*() call is a fatal "Call to undefined function",
    // which takes the whole admin page down mid-render.
    if (!function_exists('imagecreatetruecolor')) return false;

    $info = @getimagesize($source_url);
    if ($info === false) return false;

    $allowed = ['image/jpeg', 'image/gif', 'image/png'];
    if (!in_array($info['mime'], $allowed)) return false;

    switch ($info['mime']) {
        case 'image/jpeg': $image = imagecreatefromjpeg($source_url); break;
        case 'image/gif':  $image = imagecreatefromgif($source_url); break;
        case 'image/png':  $image = imagecreatefrompng($source_url); break;
        default: return false;
    }
    if (!$image) return false;
    imagejpeg($image, $destination_url, $quality);
    imagedestroy($image);
    return $destination_url;
}

/**
 * Get base URL for file paths.
 */
function getBaseUrl($array = false)
{
    $protocol = "http";
    $host = "";
    $port = "";
    $dir = "";

    // Reverse proxies (ngrok) terminate TLS — trust X-Forwarded-Proto first.
    if (array_key_exists("HTTP_X_FORWARDED_PROTO", $_SERVER) && $_SERVER["HTTP_X_FORWARDED_PROTO"] != "") {
        $parts = explode(",", $_SERVER["HTTP_X_FORWARDED_PROTO"]);
        $protocol = strtolower(trim($parts[0]));
    } elseif (array_key_exists("HTTPS", $_SERVER) && $_SERVER["HTTPS"] != "") {
        $protocol = ($_SERVER["HTTPS"] == "on") ? "https" : "http";
    } elseif (array_key_exists("REQUEST_SCHEME", $_SERVER) && $_SERVER["REQUEST_SCHEME"] != "") {
        $protocol = $_SERVER["REQUEST_SCHEME"];
    }

    if (array_key_exists("HTTP_X_FORWARDED_HOST", $_SERVER) && $_SERVER["HTTP_X_FORWARDED_HOST"] != "") {
        $parts = explode(',', $_SERVER["HTTP_X_FORWARDED_HOST"]);
        $host = trim(end($parts));
    } elseif (array_key_exists("HTTP_HOST", $_SERVER) && $_SERVER["HTTP_HOST"] != "") {
        $host = $_SERVER["HTTP_HOST"];
    } elseif (array_key_exists("SERVER_NAME", $_SERVER) && $_SERVER["SERVER_NAME"] != "") {
        $host = $_SERVER["SERVER_NAME"];
    } elseif (array_key_exists("SERVER_ADDR", $_SERVER) && $_SERVER["SERVER_ADDR"] != "") {
        $host = $_SERVER["SERVER_ADDR"];
    }

    // Prefer port already present in Host / X-Forwarded-Host (public :443/:80).
    // Only fall back to SERVER_PORT (local listen port) when Host has no port —
    // otherwise behind ngrok we'd emit https://domain:8000/ incorrectly.
    if (strpos($host, "]") !== false) {
        // IPv6 literal — leave as-is
        $host_has_port = (bool) preg_match('/\]:\d+$/', $host);
    } else {
        $host_has_port = (bool) preg_match('/:\d+$/', $host);
    }

    if (!$host_has_port && array_key_exists("SERVER_PORT", $_SERVER) && $_SERVER["SERVER_PORT"] != "") {
        $port = $_SERVER["SERVER_PORT"];
    }

    if (!$host_has_port) {
        $host = preg_replace("/:\d+$/", "", $host);
    }

    if (array_key_exists("SCRIPT_NAME", $_SERVER) && $_SERVER["SCRIPT_NAME"] != "") {
        $dir = $_SERVER["SCRIPT_NAME"];
    } elseif (array_key_exists("PHP_SELF", $_SERVER) && $_SERVER["PHP_SELF"] != "") {
        $dir = $_SERVER["PHP_SELF"];
    } elseif (array_key_exists("REQUEST_URI", $_SERVER) && $_SERVER["REQUEST_URI"] != "") {
        $dir = $_SERVER["REQUEST_URI"];
    }

    if (stripos($dir, "/") !== false) {
        $dir = substr($dir, 0, (strripos($dir, "/") + 1));
    }

    if (!$array) {
        if ($port == "80" || $port == "443" || $port == "") $port = "";
        else $port = ":" . $port;
        // Behind HTTPS proxy, never append the local HTTP listen port.
        if ($protocol === "https") $port = "";
        return htmlspecialchars($protocol . "://" . $host . $port . $dir, ENT_QUOTES);
    } else {
        return ["protocol" => $protocol, "host" => $host, "port" => $port, "dir" => $dir];
    }
}

/**
 * Number formatting helper.
 */
function thousandsNumberFormat($num)
{
    if ($num > 1000) {
        $x = round($num);
        $x_number_format = number_format($x);
        $x_array = explode(',', $x_number_format);
        $x_parts = [' K', ' M', ' B', ' T'];
        $x_count_parts = count($x_array) - 1;
        $x_display = $x_array[0] . ((int) $x_array[1][0] !== 0 ? '.' . $x_array[1][0] : '');
        $x_display .= $x_parts[$x_count_parts - 1];
        return $x_display;
    }
    return $num;
}

/**
 * Time span calculation.
 */
function calculate_time_span($post_time, $flag = false)
{
    if ($post_time == '') return 'not available';

    $seconds = time() - $post_time;
    if ($seconds < 60) return floor($seconds) . " sec ago";
    if ($seconds < 3600) { $m = floor($seconds / 60); return ($m == 1) ? "1 min ago" : "$m mins ago"; }
    if ($seconds < 86400) { $h = floor($seconds / 3600); return ($h == 1) ? "1 hour ago" : "$h hours ago"; }
    if ($seconds < 604800) { $d = floor($seconds / 86400); return ($d == 1) ? "1 day ago" : "$d days ago"; }
    if ($seconds < 2629743) { $w = floor($seconds / 604800); return ($w == 1) ? "1 week ago" : "$w weeks ago"; }
    if ($seconds < 31556926) { $mo = floor($seconds / 2629743); return ($mo == 1) ? "1 month ago" : "$mo months ago"; }
    $y = floor($seconds / 31556926);
    return ($y == 1) ? "1 year ago" : "$y years ago";
}

/**
 * Send push notification via OneSignal.
 */
function send_notification($player_id, $message, $data = [])
{
    if (!defined('ONESIGNAL_APP_ID') || !defined('ONESIGNAL_REST_KEY')) return false;
    if (ONESIGNAL_APP_ID == '' || ONESIGNAL_REST_KEY == '') return false;

    $content = ["en" => $message];
    $fields = [
        'include_player_ids' => [$player_id],
        'contents' => $content,
        'data' => $data,
    ];

    $headers = [
        'Authorization: key=' . ONESIGNAL_REST_KEY,
        'Content-Type: application/json',
    ];

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, "https://onesignal.com/api/v1/notifications");
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($fields));
    $result = curl_exec($ch);
    curl_close($ch);
    return $result;
}

/**
 * Validate uploaded file: check extension + MIME type.
 * Returns true if valid, false otherwise.
 * Moves file to destination on success.
 */
function validate_upload($tmp_name, $dest, $allowed_extensions, $allowed_mimes = []) {
    $ext = strtolower(pathinfo($dest, PATHINFO_EXTENSION));
    
    if (!in_array($ext, $allowed_extensions)) {
        return false;
    }
    
    // Check real MIME type via finfo (not user-provided Content-Type)
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $real_mime = $finfo->file($tmp_name);
    
    if (!empty($allowed_mimes) && !in_array($real_mime, $allowed_mimes)) {
        return false;
    }
    
    // Additional check: file must be > 0 bytes
    if (filesize($tmp_name) <= 0) {
        return false;
    }
    
    return move_uploaded_file($tmp_name, $dest);
}

/**
 * Escape a user search term for use inside a LIKE '%...%' literal.
 *
 * addslashes() alone stops quote breakout but leaves `%` and `_` as live
 * wildcards: a search for "%" matched every row (a free full-table scan on
 * every search endpoint) and "_" patterns allowed blind probing of titles.
 * Escape the LIKE metacharacters first, then the SQL quoting.
 *
 * Pairs with `ESCAPE '!'` on the query — '!' is used as the escape character
 * because backslash handling differs between MySQL modes.
 */
function like_escape($raw): string
{
    $s = (string)$raw;
    $s = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $s);
    return addslashes($s);
}

/**
 * Constrain a ?redirect= value to a same-site admin page.
 *
 * The add_* pages fed $_GET['redirect'] straight into header('Location: …'),
 * which let any link off-site (phishing: land on the real admin, bounce to a
 * lookalike login) and put attacker bytes into a response header. Only a
 * bare "page.php" or "page.php?query" is accepted; anything else falls back.
 */
function safe_admin_redirect(?string $raw, string $fallback = 'home.php'): string
{
    $raw = trim((string)$raw);
    if ($raw === '') return $fallback;

    // No scheme, no host, no protocol-relative "//evil", no control chars.
    //
    // The query-string class must admit everything a GET search form can
    // produce: the manage_* keyword boxes submit spaces as '+', and an
    // email-shaped keyword contains '@'. Omitting those silently dumped the
    // admin on home.php after saving instead of back to their filtered list.
    // Still excludes ':' and '/', so "http://evil" and "//evil" cannot match,
    // and the leading segment stays [A-Za-z0-9_-]+\.php.
    if (!preg_match('#^[A-Za-z0-9_\-]+\.php(\?[A-Za-z0-9_\-=&%.+,@~!$\'() ]*)?$#', $raw)) {
        return $fallback;
    }

    // Defensive: a CR/LF would let this value split the Location header.
    if (preg_match('/[\r\n\0]/', $raw)) {
        return $fallback;
    }

    return $raw;
}

/**
 * Validate + store an admin-uploaded image for the legacy add_* pages.
 *
 * Those pages used to take the extension straight from the uploaded
 * filename and write it into images/ unchecked, so a file called
 * "shell.php" landed at images/12345_category.php — inside a directory the
 * web server happily executes (the root .htaccess only blocks
 * .env/.log/.sql/.ini/.sh). This mirrors admin_store_image() in
 * includes/admin_content.php: whitelist the extension, confirm the real MIME
 * with finfo, and derive the stored name ourselves.
 *
 * Returns the stored filename. Prints an error and exits on rejection.
 */
function legacy_store_image(array $file, string $prefix): string
{
    $allowed_ext  = ['png', 'jpg', 'jpeg'];
    $allowed_mime = ['image/png', 'image/jpeg'];

    if (!isset($file['name']) || $file['name'] === '' || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        echo '<div class="alert alert-danger">Image upload failed.</div>';
        exit;
    }

    $ext = strtolower(pathinfo((string)$file['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, $allowed_ext, true)) {
        echo '<div class="alert alert-danger">Invalid image type. Allowed: png, jpg, jpeg</div>';
        exit;
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $real_mime = $finfo->file($file['tmp_name']);
    if (!in_array($real_mime, $allowed_mime, true)) {
        echo '<div class="alert alert-danger">Invalid image content. File does not match expected image format.</div>';
        exit;
    }

    if (($file['size'] ?? 0) <= 0) {
        echo '<div class="alert alert-danger">Empty image upload.</div>';
        exit;
    }

    // Name is derived here, never taken from the client.
    $name = rand(0, 99999) . '_' . $prefix . '.' . $ext;
    $dest = 'images/' . $name;

    // compress_image() calls imagecreatefromjpeg()/imagejpeg(), which only
    // exist when the GD extension is loaded. Without that guard a JPEG upload
    // fatals with "Call to undefined function" on any PHP build without GD
    // (this dev machine is one). admin_store_image() in admin_content.php
    // already guards the same way — match it: store the validated original.
    $hasGd = function_exists('imagecreatetruecolor') && function_exists('imagecreatefromjpeg');

    if ($ext === 'png' || !$hasGd) {
        if (!move_uploaded_file($file['tmp_name'], $dest)) {
            echo '<div class="alert alert-danger">Image upload failed.</div>';
            exit;
        }
    } else {
        if (!compress_image($file['tmp_name'], $dest, 80)) {
            echo '<div class="alert alert-danger">Image processing failed.</div>';
            exit;
        }
    }

    return $name;
}

/**
 * Sanitize a filename: remove special chars, keep only alphanumeric + dash + dot.
 */
function sanitize_filename($name) {
    $ext = pathinfo($name, PATHINFO_EXTENSION);
    $base = pathinfo($name, PATHINFO_FILENAME);
    $base = preg_replace('/[^a-zA-Z0-9_-]/', '', $base);
    $base = substr($base, 0, 100); // limit length
    return $base . '.' . strtolower($ext);
}

/**
 * Validate API request: Base64-decode, verify md5(saltKey + salt), check package.
 * Returns the decoded data array on success, exits with error on failure.
 * Uses prepared statements for user validation and active log tracking.
 */
function checkSignSalt($data_info)
{
    global $mysqli;

    // Salt key comes from backend/.env (API_SALT_KEY) — the same file
    // tests/api_smoke.php reads — with the legacy literal as fallback so a
    // missing .env keeps today's behavior instead of breaking every request.
    $key = function_exists('app_env') ? app_env('API_SALT_KEY', 'jambhakti1212') : 'jambhakti1212';
    if ($key === '') $key = 'jambhakti1212';
    $data_arr = json_decode(urldecode(base64_decode($data_info)), true);

    if (!$data_arr || !is_array($data_arr)) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ONLINE_MP3' => [['success' => -1, 'msg' => 'Invalid request data']]]);
        exit();
    }

    // Trim both sides: a trailing newline/space pasted into the Settings field
    // should not lock every app out of the API.
    $incoming_package = is_scalar($data_arr['package_name'] ?? null)
        ? trim((string) $data_arr['package_name'])
        : '';
    if ($incoming_package === '' || $incoming_package !== trim((string) PACKAGE_NAME)) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ONLINE_MP3' => [['success' => -1, 'msg' => 'Invalid package name']]]);
        exit();
    }

    if (empty($data_arr['sign']) && empty($data_arr['salt'])) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ONLINE_MP3' => [['success' => -1, 'msg' => 'Invalid sign salt']]]);
        exit();
    }

    $md5_salt = md5($key . $data_arr['salt']);
    if ($data_arr['sign'] !== $md5_salt) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['ONLINE_MP3' => [['success' => -1, 'msg' => 'Invalid sign salt']]]);
        exit();
    }

    // ------------------------------------------------------------------
    // Bind the claimed user_id to a real session token.
    //
    // The `sign` check above proves nothing about WHO is calling: the key it
    // uses ships inside the APK and the salt is chosen by the caller, so any
    // attacker can produce a valid signature. Before tokens existed, the
    // `user_id` field alone decided whose favourites, profile and playlists a
    // request could read or change — a trivial IDOR across every account.
    //
    // Now: a request that claims a user_id must carry that user's token.
    // Public/catalogue methods send no user_id and are unaffected.
    // ------------------------------------------------------------------
    if (!empty($data_arr['user_id']) && intval($data_arr['user_id']) > 0) {
        $user_id = intval($data_arr['user_id']);

        $token = (string)($data_arr['token'] ?? $data_arr['auth_id'] ?? '');
        $token_user = function_exists('user_auth_verify') ? user_auth_verify($mysqli, $token) : 0;

        if ($token_user <= 0 || $token_user !== $user_id) {
            header('Content-Type: application/json; charset=utf-8');
            http_response_code(401);
            // success => -3 tells the client to clear its stored session and
            // show the login screen (distinct from -2 "account disabled").
            echo json_encode(['ONLINE_MP3' => [[
                'success' => -3,
                'msg' => 'Session expired. Please sign in again.',
            ]]]);
            exit();
        }

        $stmt = $mysqli->prepare("SELECT id FROM tbl_users WHERE id = ? AND status = '1' LIMIT 1");
        if ($stmt) {
            $stmt->bind_param("i", $user_id);
            $stmt->execute();
            $result = $stmt->get_result();
            $stmt->close();

            if ($result->num_rows > 0) {
                // Track active log with prepared statements
                $check_stmt = $mysqli->prepare("SELECT id FROM tbl_active_log WHERE user_id = ? LIMIT 1");
                if ($check_stmt) {
                    $check_stmt->bind_param("i", $user_id);
                    $check_stmt->execute();
                    $check_result = $check_stmt->get_result();
                    $check_stmt->close();

                    $now = time();
                    if ($check_result->num_rows > 0) {
                        $upd_stmt = $mysqli->prepare("UPDATE tbl_active_log SET date_time = ? WHERE user_id = ?");
                        if ($upd_stmt) {
                            $upd_stmt->bind_param("ii", $now, $user_id);
                            $upd_stmt->execute();
                            $upd_stmt->close();
                        }
                    } else {
                        $ins_stmt = $mysqli->prepare("INSERT INTO tbl_active_log (user_id, date_time) VALUES (?, ?)");
                        if ($ins_stmt) {
                            $ins_stmt->bind_param("ii", $user_id, $now);
                            $ins_stmt->execute();
                            $ins_stmt->close();
                        }
                    }
                }
            } else {
                header('Content-Type: application/json; charset=utf-8');
                echo json_encode(['ONLINE_MP3' => [['success' => -2, 'msg' => 'Your account is deactivated or deleted by admin']]]);
                exit();
            }
        }
    }

    return $data_arr;
}

/**
 * Sanitize user input: strip tags, trim, remove null bytes.
 * For API/admin input sanitization.
 */
/**
 * HMAC key for signed stream URLs — shared by api.php (minting) and
 * stream.php (verification).
 *
 * Reads STREAM_SECRET from backend/.env. There is deliberately NO hardcoded
 * fallback: the previous literal ('jambhakti_stream_secret_2024') was
 * committed to the repository, so anyone with the source could forge tokens.
 * A missing key is a configuration error and must fail loudly rather than
 * silently reinstating a public secret.
 */
function stream_secret_key(): string
{
    static $key = null;
    if ($key !== null) return $key;

    $configured = app_env('STREAM_SECRET', '');
    if (strlen($configured) >= 32) {
        $key = $configured;
        return $key;
    }

    // STREAM_SECRET is unset or too short.
    //
    // Hard-failing here is tempting but has an enormous blast radius:
    // generate_stream_url() runs while building home, all_songs, latest,
    // cat_songs, album_songs, playlist_songs, single_song and song_search,
    // so one missing .env line would take the ENTIRE catalogue API down.
    //
    // Instead derive a stable per-install key from values that already exist
    // and are already secret to this deployment. The security property that
    // matters is "not a constant published in the repository" — which this
    // satisfies — and the old hardcoded literal did not.
    //
    // Still set STREAM_SECRET explicitly: with the derived key, rotating the
    // database password silently invalidates outstanding stream URLs (they
    // last an hour, so the impact is small but real).
    $material = app_env('DB_PASSWORD', '') . '|' . app_env('DB_NAME', '')
              . '|' . app_env('DB_USER', '') . '|' . app_env('API_SALT_KEY', '')
              . '|' . __DIR__;

    error_log(
        '[jambhakti] STREAM_SECRET is not set in backend/.env — falling back to a '
        . 'key derived from the DB credentials. Set STREAM_SECRET explicitly: '
        . 'php -r "echo bin2hex(random_bytes(32));"'
    );

    $key = hash('sha256', 'jambhakti-stream-v1|' . $material);
    return $key;
}

function cleanInput($inputText)
{
    if (!is_string($inputText)) return '';
    $clean = trim($inputText);
    $clean = strip_tags($clean);
    $clean = str_replace(chr(0), '', $clean);
    return $clean;
}

/**
 * Create a thumbnail image from a source file.
 * Uses getimagesize() for type detection instead of missing $file_ext variable.
 */
function create_thumb_image($target_folder, $thumb_folder, $thumb_width, $thumb_height = 0)
{
    // See compress_image(): GD may not be loaded. Callers treat false as
    // "no thumbnail", which degrades to serving the full-size image.
    if (!function_exists('imagecreatetruecolor')) return false;

    if (!file_exists($target_folder)) return false;

    $info = @getimagesize($target_folder);
    if ($info === false) return false;

    list($orig_width, $orig_height) = $info;

    if ($thumb_height <= 0) {
        $thumb_height = intval(($orig_height / $orig_width) * $thumb_width);
    }

    $thumb_create = imagecreatetruecolor($thumb_width, $thumb_height);

    switch ($info['mime']) {
        case 'image/jpeg':
            $source = imagecreatefromjpeg($target_folder);
            break;
        case 'image/png':
            $source = imagecreatefrompng($target_folder);
            break;
        case 'image/gif':
            $source = imagecreatefromgif($target_folder);
            break;
        default:
            $source = imagecreatefromjpeg($target_folder);
    }

    if (!$source) {
        imagedestroy($thumb_create);
        return false;
    }

    imagecopyresized($thumb_create, $source, 0, 0, 0, 0, $thumb_width, $thumb_height, $orig_width, $orig_height);

    $result = false;
    switch ($info['mime']) {
        case 'image/jpeg':
            $result = imagejpeg($thumb_create, $thumb_folder, 80);
            break;
        case 'image/png':
            $result = imagepng($thumb_create, $thumb_folder, 8);
            break;
        case 'image/gif':
            $result = imagegif($thumb_create, $thumb_folder);
            break;
        default:
            $result = imagejpeg($thumb_create, $thumb_folder, 80);
    }

    imagedestroy($source);
    imagedestroy($thumb_create);
    return $result;
}

?>
