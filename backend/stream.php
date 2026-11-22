<?php
/**
 * Song Streaming Endpoint
 * 
 * Handles:
 * - Signed URLs with expiration (HMAC)
 * - Auth check (user must be logged in)
 * - HTTP Range requests for seeking
 * - Bandwidth control
 * 
 * Usage: stream.php?token=xxx&user_id=123&song_id=45
 * 
 * Signed URL format:
 * http://localhost:8000/stream.php?token={hmac}&expires={timestamp}&user_id={id}&song_id={id}
 */

// CORS for streaming -- uses * because auth is via HMAC tokens, not cookies
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, HEAD, OPTIONS');
header('Access-Control-Allow-Headers: Range');
header('Access-Control-Expose-Headers: Content-Range, Accept-Ranges, Content-Length, Content-Type');
header('Access-Control-Max-Age: 86400');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/includes/connection.php';
require_once __DIR__ . '/includes/function.php';

// ===========================================
// CONFIGURATION
// ===========================================

// Secret comes from backend/.env (STREAM_SECRET) via stream_secret_key().
// It used to be this literal, committed to the repo — every copy of the
// source could mint valid, non-expiring-in-practice stream tokens.
$SECRET_KEY = stream_secret_key();
$URL_EXPIRY = 3600; // 1 hour in seconds
$MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB max

// ===========================================
// HELPER FUNCTIONS
// ===========================================

/**
 * Generate a signed token for song access
 */
function generate_stream_token($user_id, $song_id, $expires) {
    global $SECRET_KEY;
    $data = "$user_id|$song_id|$expires";
    $hmac = hash_hmac('sha256', $data, $SECRET_KEY);
    return base64_encode("$data|$hmac");
}

/**
 * Verify a signed token
 */
function verify_stream_token($token) {
    global $SECRET_KEY;
    
    $decoded = base64_decode($token);
    if (!$decoded) return false;
    
    $parts = explode('|', $decoded);
    if (count($parts) !== 4) return false;
    
    list($user_id, $song_id, $expires, $hmac) = $parts;
    
    // Verify HMAC
    $expected_hmac = hash_hmac('sha256', "$user_id|$song_id|$expires", $SECRET_KEY);
    if (!hash_equals($expected_hmac, $hmac)) return false;
    
    // Check expiration
    if (time() > intval($expires)) return false;
    
    return [
        'user_id' => intval($user_id),
        'song_id' => intval($song_id),
        'expires' => intval($expires),
    ];
}

/**
 * Send error response
 */
function send_error($message, $code = 403) {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode(['error' => $message]);
    exit;
}

// ===========================================
// VALIDATE REQUEST
// ===========================================

// A signed token is the ONLY accepted credential.
//
// There used to be a "Method 2" fallback: pass user_id + song_id with no
// token and the endpoint would serve the file after merely checking the user
// row existed. Since user ids are small sequential integers, that let anyone
// stream the entire catalogue by guessing `user_id=1` — and it made the
// whole HMAC scheme decorative, because omitting the signature skipped it.
$token = $_GET['token'] ?? '';

if (empty($token)) {
    send_error('Missing stream token', 401);
}

$token_data = verify_stream_token($token);
if (!$token_data) {
    send_error('Invalid or expired token', 403);
}

$user_id = $token_data['user_id'];
$song_id = $token_data['song_id'];

// user_id -1 marks an admin audition (minted by admin_api.php). The link is
// still signed, but it is not a listener session: no account lookup and no
// download count, so previewing a track in the admin panel never inflates the
// catalogue stats.
$is_admin_preview = ($user_id === -1);

// The token proves the URL was minted by us. For a signed-in listener,
// additionally confirm the account is still active so a deactivated user's
// outstanding links stop working.
//
// user_id 0 means the URL was minted for an anonymous visitor — api.php
// defaults to 0 whenever the request carries no user_id (see the
// `$user_id = isset($get_method['user_id']) ? ... : 0` lines). Running the
// tbl_users lookup for id 0 matches nothing and 403s every guest, which
// killed all playback for signed-out visitors on the public site.
if ($user_id > 0) {
    $stmt = $mysqli->prepare("SELECT id FROM tbl_users WHERE id = ? AND status = '1' LIMIT 1");
    if (!$stmt) send_error('Database error', 500);
    $stmt->bind_param("i", $user_id);
    $stmt->execute();
    $active = $stmt->get_result()->num_rows > 0;
    $stmt->close();

    if (!$active) {
        send_error('Invalid user', 403);
    }
}

// ===========================================
// FETCH SONG DATA
// ===========================================

$stmt = $mysqli->prepare("SELECT id, mp3_url, mp3_type, status FROM tbl_mp3 WHERE id = ? LIMIT 1");
if (!$stmt) send_error('Database error', 500);
$stmt->bind_param("i", $song_id);
$stmt->execute();
$result = $stmt->get_result();
$stmt->close();

if ($result->num_rows === 0) {
    send_error('Song not found', 404);
}

$song = $result->fetch_assoc();

if ($song['status'] != 1) {
    send_error('Song is not available', 404);
}

// ===========================================
// RESOLVE FILE PATH
// ===========================================

$file_path = getBaseUrl();

if ($song['mp3_type'] === 'local') {
    // Local file - resolve to filesystem path
    $filename = basename($song['mp3_url']);
    $full_path = __DIR__ . '/uploads/' . $filename;
    
    if (!file_exists($full_path)) {
        send_error('File not found', 404);
    }
    
    $file_size = filesize($full_path);
    $mime_type = 'audio/mpeg'; // Default for MP3
    
    // Detect MIME type
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    if ($finfo) {
        $detected_mime = finfo_file($finfo, $full_path);
        finfo_close($finfo);
        if ($detected_mime) {
            $mime_type = $detected_mime;
        }
    }
} else {
    // External URL - redirect (CDN, S3, etc.)
    // For external URLs, we just redirect - the CDN handles streaming
    header('Location: ' . $song['mp3_url']);
    exit;
}

// ===========================================
// INCREMENT DOWNLOAD COUNT (async would be better)
// ===========================================
//
// Admin auditions are previews, not downloads: they must not move the
// catalogue numbers.
if (!$is_admin_preview) {
    $update_stmt = $mysqli->prepare("UPDATE tbl_mp3 SET total_download = total_download + 1 WHERE id = ?");
    if ($update_stmt) {
        $update_stmt->bind_param("i", $song_id);
        $update_stmt->execute();
        $update_stmt->close();
    }
}

// ===========================================
// HANDLE HTTP RANGE REQUESTS
// ===========================================

if (isset($_SERVER['HTTP_RANGE'])) {
    $range = $_SERVER['HTTP_RANGE'];
    
    // Parse Range header
    if (preg_match('/bytes=(\d+)-(\d*)/', $range, $matches)) {
        $start = intval($matches[1]);
        $end = isset($matches[2]) && $matches[2] !== '' ? intval($matches[2]) : $file_size - 1;
        
        // Validate range
        if ($start < 0 || $start >= $file_size || $end >= $file_size || $start > $end) {
            http_response_code(416);
            header('Content-Range: bytes */' . $file_size);
            exit;
        }
        
        $length = $end - $start + 1;
        
        // Send range response
        http_response_code(206);
        header('Content-Type: ' . $mime_type);
        header('Content-Length: ' . $length);
        header('Content-Range: bytes ' . $start . '-' . $end . '/' . $file_size);
        header('Accept-Ranges: bytes');
        header('Cache-Control: private, max-age=3600');
        header('Connection: keep-alive');
        
        // Stream the file range
        $fp = fopen($full_path, 'rb');
        fseek($fp, $start);
        
        $buffer_size = 8192;
        $remaining = $length;
        
        while ($remaining > 0 && !feof($fp)) {
            $chunk_size = min($buffer_size, $remaining);
            echo fread($fp, $chunk_size);
            $remaining -= $chunk_size;
            
            // Flush output
            if (ob_get_level()) ob_flush();
            flush();
        }
        
        fclose($fp);
        exit;
    }
}

// ===========================================
// FULL FILE REQUEST (no Range header)
// ===========================================

http_response_code(200);
header('Content-Type: ' . $mime_type);
header('Content-Length: ' . $file_size);
header('Accept-Ranges: bytes');
header('Cache-Control: private, max-age=3600');
header('Connection: keep-alive');

// Stream the full file
$fp = fopen($full_path, 'rb');
$buffer_size = 8192;

while (!feof($fp)) {
    echo fread($fp, $buffer_size);
    
    if (ob_get_level()) ob_flush();
    flush();
}

fclose($fp);
exit;
?>
