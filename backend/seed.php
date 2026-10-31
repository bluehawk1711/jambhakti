<?php
error_reporting(E_ALL);
ini_set('display_errors', '1');
/**
 * Jambhakti Database Seed Script
 * 
 * Seeds the database with test data for local development.
 * Usage: php seed.php [--users-only]
 *
 * --users-only reseeds ONLY the test accounts plus user-owned rows
 * (favourites / active log / push tokens). Songs, categories, banners,
 * albums and settings are left untouched.
 * 
 * Requirements:
 * - MySQL/MariaDB running on localhost
 * - Database 'online_mp3_app_buyer' created (or will be created)
 * - PHP 7.4+ with mysqli extension
 */

// HARD GUARD: this script DELETEs every row in 14 tables. It is a local
// development tool and must never be reachable over HTTP — a web-exposed
// copy hands any anonymous visitor a full database wipe. Refuse unless
// invoked from the command line. (It is also excluded from deployment in
// .github/workflows/deploy-backend.yml; this is the belt to that braces.)
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Not found\n";
    exit;
}

$usersOnly = in_array('--users-only', $argv ?? [], true);

$host = '127.0.0.1';
$user = 'root';
$pass = '';
$dbname = 'online_mp3_app_buyer';

// Snapshot the credentials. `$user` is clobbered further down by the seeding
// loops (`foreach ($users as $user)`), and `$pass` is easy to shadow too, so the
// verification step at the bottom needs its own untouched copy to open a second
// connection.
$seedDbHost = $host;
$seedDbUser = $user;
$seedDbPass = $pass;
$seedDbName = $dbname;

echo "=== Jambhakti Database Seed Script ===\n\n";

// Connect to MySQL (without database)
$mysqli = new mysqli($host, $user, $pass);
if ($mysqli->connect_error) {
    die("Connection failed: " . $mysqli->connect_error . "\n");
}
echo "[OK] Connected to MySQL\n";

// Create database if not exists
$mysqli->query("CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci");
$mysqli->select_db($dbname);
echo "[OK] Database '$dbname' ready\n";

// Read and execute the schema
$schema_file = __DIR__ . '/install/database.sql';
if ($usersOnly) {
    echo "[SKIP] --users-only: schema left untouched\n";
} elseif (file_exists($schema_file)) {
    $schema = file_get_contents($schema_file);
    // Remove INSERT statements from schema (we'll add our own)
    $schema = preg_replace('/INSERT INTO.*?;/si', '', $schema);
    // Split by semicolons and execute
    $statements = array_filter(array_map('trim', explode(';', $schema)));
    foreach ($statements as $stmt) {
        if (!empty($stmt) && $stmt !== '--') {
            $mysqli->query($stmt);
        }
    }
    echo "[OK] Schema created\n";
} else {
    die("[ERROR] Schema file not found: $schema_file\n");
}

// install/database.sql opens with `SET AUTOCOMMIT = 0;` (it is a phpMyAdmin
// dump) and we execute it verbatim, so the connection is left with autocommit
// OFF. Without re-enabling it, every INSERT below sits in an implicit
// transaction that MariaDB rolls back the moment this script exits — the seed
// printed success while writing nothing at all.
$mysqli->query("COMMIT") or die("[ERROR] COMMIT failed: " . $mysqli->error . "\n");
if (!$mysqli->query("SET AUTOCOMMIT = 1")) {
    die("[ERROR] Could not re-enable autocommit: " . $mysqli->error . "\n");
}

// Clear existing data (users-only mode touches ONLY user-owned rows)
$tables = $usersOnly
    ? ['tbl_active_log', 'tbl_favourite', 'tbl_push_tokens', 'tbl_users']
    : ['tbl_active_log', 'tbl_favourite', 'tbl_mp3_views', 'tbl_rating', 'tbl_reports',
       'tbl_song_suggest', 'tbl_mp3', 'tbl_playlist', 'tbl_album', 'tbl_artist',
       'tbl_banner', 'tbl_category', 'tbl_users', 'tbl_push_tokens'];
foreach ($tables as $table) {
    $mysqli->query("DELETE FROM `$table`");
    $mysqli->query("ALTER TABLE `$table` AUTO_INCREMENT = 1");
}
echo $usersOnly
    ? "[OK] Cleared user rows (users, favourites, active log, push tokens)\n"
    : "[OK] Cleared existing data\n";

// ===========================================
// SEED DATA
// ===========================================

echo "\nSeeding data...\n";

// Content block (categories → playlists). Skipped entirely in --users-only mode.
if (!$usersOnly) {

// --- Categories (real files from backend/images) ---
$categories = [
    ['Bollywood Music', '30910_category.png'],
    ['DJ Remix', '35444_category.png'],
    ['Punjabi Music', '43276_category.png'],
    ['Indipop', '45323_category.png'],
    ['Instrumental', '51680_category.png'],
    ['Hollywood', '54099_category.png'],
    ['Devotional', '55558_category.png'],
    ['Classical', '57575_category.png'],
    ['Ghazals', '66180_category.png'],
    ['Sufi', '68581_category.png'],
];
foreach ($categories as $cat) {
    $mysqli->query("INSERT INTO tbl_category (category_name, category_image, status) VALUES ('{$cat[0]}', '{$cat[1]}', 1)");
}
echo "[OK] Seeded 10 categories\n";

// --- Artists (cycle real artist images; logo as fallback) ---
$artistImages = [
    '11955_artist.jpg', '12383_artist.jpg', '28145_artist.jpg', '28256_artist.jpg',
    '28695_artist.jpg', '33941_artist.jpg', '47162_artist.jpg', '47316_artist.jpg',
    '59366_artist.jpg', '64183_artist.jpg', '65228_artist.jpg', '79718_artist.jpg',
    '83138_artist.jpg', '96509_artist.jpg', '98963_artist.jpg',
    '500X500-removebg-preview.png', 'profile.png',
    '500X500-removebg-preview.png', 'profile.png', '500X500-removebg-preview.png',
];
// Single source of truth: these names MUST match the $artists list used for
// tbl_mp3.mp3_artist below, or artist_name_songs() returns nothing (FIND_IN_SET
// on mp3_artist finds no rows → every artist detail page is empty).
$artistNames = [
    'Various', 'Sant Rajuram Ji', 'Raju Maharaj', 'Bishnoi Bhajan', 'Bhajan Group',
    'Traditional', 'Sachidanand Ji', 'Bharmal Godara', 'Sundar Bishnoi', 'Ashoka Bishnoi',
];
for ($i = 0; $i < count($artistNames); $i++) {
    $mysqli->query("INSERT INTO tbl_artist (artist_name, artist_image) VALUES ('{$artistNames[$i]}', '{$artistImages[$i]}')");
}
echo "[OK] Seeded " . count($artistNames) . " artists\n";

// --- Albums (cycle real album images) ---
$albumImages = [
    '14136_album.png', '37171_album.png', '55043_album.png', '63214_album.png',
    '75063_album.png', '78284_album.png', '8631_album.png', '92946_album.png',
    '500X500-removebg-preview.png', 'profile.png', '14136_album.png', '37171_album.png',
    '55043_album.png', '63214_album.png', '75063_album.png',
];
// artist_ids reference tbl_artist.id (10 rows — see $artistNames above).
$albumRows = [
    ['1,6,10', 'Soul of a Woman'],
    ['2,6', 'Turn Out the Lights'],
    ['3,6,8,2', 'Baadsahho'],
    ['1,7', 'Best of Arijit Singh'],
    ['5,4', 'Classical Hits'],
    ['9,10', 'Romantic Melodies'],
    ['1,8', 'Party Anthems'],
    ['2,3', '90s Nostalgia'],
    ['4,5', 'Ghazal Collection'],
    ['6,7', 'Evergreen Classics'],
    ['1,5', 'Workout Mix'],
    ['3,7', 'Wedding Songs'],
    ['8,1', 'DJ Mix Vol 1'],
    ['2', 'Acoustic Sessions'],
    ['6,9', 'Female Vocal Hits'],
];
for ($i = 0; $i < count($albumRows); $i++) {
    $mysqli->query("INSERT INTO tbl_album (artist_ids, album_name, album_image, status) VALUES ('{$albumRows[$i][0]}', '{$albumRows[$i][1]}', '{$albumImages[$i]}', 1)");
}
echo "[OK] Seeded 15 albums\n";

// --- Songs (scan backend/uploads for real local audio files) ---
$uploadsDir = __DIR__ . '/uploads';
$songThumbs = [
    '10136_mp3_thumb.jpg', '10239_mp3_thumb.jpg', '12324_mp3_thumb.jpg', '12350_mp3_thumb.jpg',
    '12859_mp3_thumb.jpg', '13082_mp3_thumb.jpg', '13740_95525_mp3_thumb-min.jpg', '14208_mp3_thumb.jpg',
    '14835_mp3_thumb.jpg', '15480_mp3_thumb.jpg', '15721_mp3_thumb.jpg', '16465_mp3_thumb.jpg',
    '18606_mp3_thumb.jpg', '18931_mp3_thumb.jpg', '18957_mp3_thumb.jpg', '1956_mp3_thumb.jpg',
    '19621_mp3_thumb.jpg', '19805_mp3_thumb.jpg', '20143_mp3_thumb.jpg', '20209_mp3_thumb.jpg',
    '20500_mp3_thumb.jpg', '20535_mp3_thumb.jpg', '20900_mp3_thumb.jpg', '21150_mp3_thumb.jpg',
    '21335_mp3_thumb.jpg', '21844_mp3_thumb.jpg', '21938_mp3_thumb.jpg', '22011_mp3_thumb.jpg',
    '22197_mp3_thumb.jpg', '22606_mp3_thumb.jpg', '22818_mp3_thumb.jpg', '22955_mp3_thumb.jpg',
    '23019_mp3_thumb.jpg', '23552_mp3_thumb.jpg', '23554_mp3_thumb.jpg', '23646_mp3_thumb.jpg',
    '24390_mp3_thumb.jpg', '24692_mp3_thumb.jpg', '24848_mp3_thumb.jpg', '25240_mp3_thumb.jpg',
    '25388_mp3_thumb.jpg', '25459_mp3_thumb.jpg', '26472_mp3_thumb.jpg', '27063_mp3_thumb.jpg',
    '27522_mp3_thumb.jpg', '27603_mp3_thumb.jpg', '29313_mp3_thumb.jpg', '2932_mp3_thumb.jpg',
    '30677_99930_mp3_thumb.jpg', '30805_mp3_thumb.jpg',
];

$audioExt = ['mp3', 'm4a', 'aac', 'ogg', 'wav'];
$localFiles = [];
if (is_dir($uploadsDir)) {
    $entries = scandir($uploadsDir);
    foreach ($entries as $entry) {
        if ($entry === '.' || $entry === '..') continue;
        $full = $uploadsDir . DIRECTORY_SEPARATOR . $entry;
        if (!is_file($full)) continue;
        $size = filesize($full);
        if ($size < 50000) continue; // skip tiny/placeholder files
        $ext = strtolower(pathinfo($entry, PATHINFO_EXTENSION));
        $isKnownAudio = in_array($ext, $audioExt, true);
        // yt-dlp often writes extension-less media; treat large files as audio
        $looksLikeMedia = ($ext === '' || $ext === 'bin' || $ext === 'webm');
        if ($isKnownAudio || $looksLikeMedia) {
            $localFiles[] = $entry;
        }
    }
    // Stable sort so IDs are reproducible
    sort($localFiles, SORT_STRING);
}
if (count($localFiles) === 0) {
    die("[ERROR] No audio files found in backend/uploads/\n");
}

function titleFromFilename($filename) {
    $base = pathinfo($filename, PATHINFO_FILENAME);
    $base = preg_replace('/^\d+_/', '', $base);
    $base = preg_replace('/\((\d+)k\)$/', '', $base);
    $base = str_replace(['_', '-'], ' ', $base);
    $base = preg_replace('/\s+/', ' ', trim($base));
    $base = urldecode($base);
    if ($base === '') $base = $filename;
    // Title-case words while keeping short ALLCAPS tokens readable
    $base = mb_convert_case($base, MB_CASE_TITLE, 'UTF-8');
    return mb_substr($base, 0, 180, 'UTF-8');
}

$artists = $artistNames; // keep song artists identical to tbl_artist rows

$stmt = $mysqli->prepare("INSERT INTO tbl_mp3 (cat_id, album_id, mp3_type, mp3_title, mp3_url, mp3_thumbnail, mp3_duration, mp3_artist, mp3_description, total_rate, rate_avg, total_views, total_download, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 1)");

$songCount = count($localFiles);
for ($i = 0; $i < $songCount; $i++) {
    $file = $localFiles[$i];
    $title = titleFromFilename($file);
    $type = 'local';
    $url = $file; // bare basename; stream.php resolves uploads/{basename}
    $thumb = $songThumbs[$i % count($songThumbs)];
    $duration = sprintf('%d:%02d', 3 + ($i % 4), ($i * 17) % 60);
    $artist = $artists[$i % count($artists)];
    $catId = ($i % 10) + 1;
    $albumId = ($i % 15) + 1;
    $views = 50 + (($i * 37) % 950);
    $downloads = 5 + (($i * 13) % 80);
    $desc = '<p>Jambhakti devotional track</p>';
    $stmt->bind_param('iisssssssii', $catId, $albumId, $type, $title, $url, $thumb, $duration, $artist, $desc, $views, $downloads);
    if (!$stmt->execute()) {
        echo "[WARN] Failed to insert song #$i ($file): " . $stmt->error . "\n";
    }
}
$stmt->close();
echo "[OK] Seeded $songCount local songs from uploads/\n";

// --- Banners (real thumbnail-style images) ---
$bannerImages = [
    '1396_maxresdefault.jpg', '2013_maxresdefault.jpg', '24158_maxresdefault.jpg',
    '25532_sddefault.jpg', '26306_hqdefault.jpg', '57530_maxresdefault.jpg',
    '5832_sddefault.jpg', '62417_mqdefault.jpg',
];
$banners = [
    ['Party Hits', 'Top party songs of 2024', '1,2,3,8,17', 1],
    ['Romantic Collection', 'Best romantic melodies', '4,6,11,21,33', 1],
    ['Bollywood Top 50', 'Latest Bollywood chartbusters', '5,7,12,22,31', 1],
    ['DJ Remixes', 'Non-stop DJ mixes', '3,8,18,29,37', 1],
    ['Classical Gems', 'Timeless classical pieces', '14,26,28,35,42', 1],
    ['Devotional', 'Spiritual and devotional', '12,24,36,44,49', 1],
    ['Indie Pop', 'Independent artists', '4,11,21,31,41', 1],
    ['Workout Mix', 'High energy workout songs', '1,16,29,38,47', 1],
];
for ($i = 0; $i < count($banners); $i++) {
    $b = $banners[$i];
    $img = $bannerImages[$i % count($bannerImages)];
    $mysqli->query("INSERT INTO tbl_banner (banner_title, banner_sort_info, banner_image, banner_songs, status) VALUES ('{$b[0]}', '{$b[1]}', '{$img}', '{$b[2]}', {$b[3]})");
}
echo "[OK] Seeded 8 banners\n";

// --- Playlists (reuse real album/song thumbs) ---
$playlistImages = [
    '14136_album.png', '37171_album.png', '55043_album.png', '63214_album.png',
    '75063_album.png', '78284_album.png', '8631_album.png', '92946_album.png',
    '500X500-removebg-preview.png', 'profile.png',
];
$playlists = [
    ['Bollywood Party Mix', '1,2,3,8,17,22,29,37,45'],
    ['Romantic Evening', '4,6,11,21,26,33,39,48'],
    ['Morning Raga', '14,25,28,35,42,50'],
    ['Workout Power', '1,16,29,38,47,17'],
    ['Best of Arijit', '1,2,7,11,21,31,41'],
    ['Ed Sheeran Collection', '10,23,33,43'],
    ['90s Nostalgia', '4,5,14,19,24,34,39,44'],
    ['Devotional Morning', '12,24,36,44,49'],
    ['Punjabi Hits', '3,18,29,37,45'],
    ['Classical Collection', '14,25,28,35,42,50'],
];
for ($i = 0; $i < count($playlists); $i++) {
    $p = $playlists[$i];
    $img = $playlistImages[$i % count($playlistImages)];
    $mysqli->query("INSERT INTO tbl_playlist (playlist_name, playlist_image, playlist_songs, status) VALUES ('{$p[0]}', '{$img}', '{$p[1]}', 1)");
}
echo "[OK] Seeded 10 playlists\n";
}

// --- Users (test accounts) ---
$pw = password_hash('password', PASSWORD_BCRYPT);
$users = [
    ['Normal', 'Test User', 'test@example.com', $pw, '1234567890', '0', (string)time(), 1],
    ['Normal', 'John Doe', 'john@example.com', $pw, '9876543210', '0', (string)time(), 1],
    ['Normal', 'Jane Smith', 'jane@example.com', $pw, '5551234567', '0', (string)time(), 1],
    ['Google', 'Google User', 'google@example.com', $pw, '5559876543', 'google_123', (string)time(), 1],
    ['Facebook', 'FB User', 'fb@example.com', $pw, '5554567890', 'fb_456', (string)time(), 1],
];
$user_stmt = $mysqli->prepare("INSERT INTO tbl_users (user_type, name, email, password, phone, auth_id, registered_on, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
if (!$user_stmt) {
    echo "[WARN] Failed to prepare user insert: " . $mysqli->error . "\n";
} else {
    foreach ($users as $user) {
        $ut = $user[0]; $un = $user[1]; $ue = $user[2]; $up = $user[3];
        $uphone = $user[4]; $uauth = $user[5]; $ureg = $user[6]; $ust = $user[7];
        $ok = $user_stmt->bind_param('sssssssi', $ut, $un, $ue, $up, $uphone, $uauth, $ureg, $ust);
        if (!$ok) { echo "[WARN] bind_param failed: $user_stmt->error\n"; continue; }
        $ok = $user_stmt->execute();
        if (!$ok) { echo "[WARN] execute failed: $user_stmt->error\n"; continue; }
        echo "[OK] Inserted user: $un\n";
    }
    $user_stmt->close();
}

// --- Favourites (user 1 favourites songs 1-10) ---
// Songs come from the live table in --users-only mode, so link only as many
// as actually exist (never orphan favourite rows).
$favRes = $mysqli->query("SELECT COUNT(*) AS c FROM tbl_mp3");
$favSongs = $favRes ? (int) mysqli_fetch_assoc($favRes)['c'] : 0;
$favCount = min(10, $favSongs);
for ($i = 1; $i <= $favCount; $i++) {
    $mysqli->query("INSERT INTO tbl_favourite (post_id, user_id, type, created_at) VALUES ($i, 1, 'song', " . time() . ")");
}
echo $favCount > 0
    ? "[OK] Seeded $favCount favourites for user 1\n"
    : "[SKIP] No songs available to favourite\n";

if (!$usersOnly) {
// --- MP3 Views (realistic view counts) ---
$view_stmt = $mysqli->prepare("INSERT INTO tbl_mp3_views (mp3_id, views, date) VALUES (?, ?, ?)");
$dates = ['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06', '2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10'];
for ($song_id = 1; $song_id <= min(50, $songCount); $song_id++) {
    $views = rand(10, 500);
    $date = $dates[array_rand($dates)];
    $view_stmt->bind_param('iis', $song_id, $views, $date);
    $view_stmt->execute();
}
$view_stmt->close();
echo "[OK] Seeded MP3 views\n";

// --- Ratings ---
$rating_stmt = $mysqli->prepare("INSERT INTO tbl_rating (post_id, ip, rate, dt_rate) VALUES (?, ?, ?, ?)");
for ($song_id = 1; $song_id <= 20; $song_id++) {
    $rating = rand(1, 5);
    $user_ip = rand(1, 5); // Using user_id as IP for simplicity
    $date = date('Y-m-d H:i:s', strtotime("-" . rand(0, 30) . " days"));
    $rating_stmt->bind_param('iiss', $song_id, $user_ip, $rating, $date);
    $rating_stmt->execute();
}
$rating_stmt->close();
echo "[OK] Seeded ratings\n";

// --- Song Suggestions ---
$suggestions = [
    [1, 'New Bollywood Hit', 'Please add this new song', '500X500-removebg-preview.png'],
    [2, 'Classic Remix', 'Remix of old classic', 'profile.png'],
    [3, 'Indie Track', 'Independent artist song', '500X500-removebg-preview.png'],
];
foreach ($suggestions as $suggest) {
    $mysqli->query("INSERT INTO tbl_song_suggest (user_id, song_title, message, song_image) VALUES ({$suggest[0]}, '{$suggest[1]}', '{$suggest[2]}', '{$suggest[3]}')");
}
echo "[OK] Seeded 3 song suggestions\n";
}

// --- Push Tokens (test) ---
// Columns must match the live table (created by migrations/add_indexes.sql) and
// what api.php's save_push_token writes: user_id, player_id, platform enum,
// created_at, updated_at. This used to insert a `push_token` column that does
// not exist AND omit the two NOT NULL timestamps, so it failed on every run.
$push_tokens = [
    [1, 'test_player_id_001', 'android'],
    [2, 'test_player_id_002', 'ios'],
];
foreach ($push_tokens as $token) {
    $now = strtotime(date('d-m-Y h:i:s A'));
    $sql = "INSERT INTO tbl_push_tokens (user_id, player_id, platform, created_at, updated_at)
            VALUES ({$token[0]}, '{$token[1]}', '{$token[2]}', '{$now}', '{$now}')";
    if (!$mysqli->query($sql)) {
        die("[ERROR] push token seed failed: " . $mysqli->error . "\n");
    }
}
echo "[OK] Seeded 2 push tokens\n";

// --- Settings (update for Jambhakti) — content mode only ---
if (!$usersOnly) {
$mysqli->query("UPDATE tbl_settings SET 
    package_name = 'com.jambhakti.app',
    app_name = 'Jambhakti',
    app_logo = '500X500-removebg-preview.png',
    app_email = 'info@jambhakti.com',
    app_version = '1.0.0',
    app_author = 'Jambhakti Team',
    api_latest_limit = 15,
    api_cat_order_by = 'category_name',
    api_cat_post_order_by = 'DESC'
WHERE id = 1");
echo "[OK] Updated settings for Jambhakti (logo: 500X500-removebg-preview.png)\n";
}

// ===========================================
// SUMMARY
// ===========================================

echo "\n=== Seed Complete ===\n";
echo "Database: $dbname\n";
echo "Host: $host\n";
echo "User: root\n";
echo "Password: (empty)\n\n";

if ($usersOnly) {
    echo "Mode: --users-only (content tables untouched)\n";
    echo "- 5 test users (password: 'password')\n";
    echo "- favourites + push tokens refreshed for the new user ids\n\n";
    echo "Test accounts:\n";
    echo "- test@example.com / password\n";
    echo "- john@example.com / password\n";
    echo "- jane@example.com / password\n\n";
} else {
echo "Seeded data:\n";
echo "- 10 categories\n";
echo "- 20 artists\n";
echo "- 15 albums\n";
echo "- " . ($songCount ?? 50) . " songs (local mp3 files from uploads/)\n";
echo "- 8 banners\n";
echo "- 10 playlists\n";
echo "- 5 test users (password: 'password')\n";
echo "- 10 favourites (user 1)\n";
echo "- MP3 views for all songs\n";
echo "- Ratings for 20 songs\n";
echo "- 3 song suggestions\n";
echo "- 2 push tokens\n\n";

echo "Test accounts:\n";
echo "- test@example.com / password\n";
echo "- john@example.com / password\n";
echo "- jane@example.com / password\n\n";

echo "Local file URLs pattern:\n";
echo "http://localhost:8000/uploads/{filename}\n\n";
}

// ===========================================
// VERIFY — the seed must actually be in the database
// ===========================================
// Every write above used to be silently rolled back (autocommit was off), and
// nothing here noticed. Confirm the rows are readable on this connection before
// declaring success, so a future regression fails loudly instead of quietly.
echo "Verifying...\n";

$expected_minimum = $usersOnly ? [
    'tbl_users'       => 5,
] : [
    'tbl_category'    => 10,
    'tbl_artist'      => 10,
    'tbl_album'       => 15,
    'tbl_mp3'         => 1,
    'tbl_banner'      => 8,
    'tbl_playlist'    => 10,
    'tbl_users'       => 5,
    'tbl_favourite'   => $favCount,
    'tbl_mp3_views'   => 1,
    'tbl_rating'      => 20,
    'tbl_song_suggest'=> 3,
    'tbl_push_tokens' => 2,
];

$unverified = [];
foreach ($expected_minimum as $table => $minimum) {
    $res = $mysqli->query("SELECT COUNT(*) AS c FROM `$table`");
    if (!$res) {
        $unverified[] = "$table (query failed: {$mysqli->error})";
        continue;
    }
    $count = (int) mysqli_fetch_assoc($res)['c'];
    printf("  %-18s %4d rows (expected >= %d) %s\n",
        $table, $count, $minimum, $count >= $minimum ? 'OK' : 'FAIL');
    if ($count < $minimum) $unverified[] = "$table has $count rows, expected >= $minimum";
}

// The API requires an ACTIVE user id 1 (checkSignSalt: status = '1').
$active = $mysqli->query("SELECT id FROM tbl_users WHERE id = 1 AND status = '1' LIMIT 1");
if (!$active || mysqli_num_rows($active) === 0) {
    $unverified[] = "no ACTIVE user with id=1 — every user-scoped API call will be rejected";
}

if ($unverified) {
    echo "\n[FAILED] Seed did not persist:\n";
    foreach ($unverified as $problem) {
        echo "  - $problem\n";
    }
    $mysqli->close();
    exit(1);
}

// A second connection must also see the rows — proves the data is committed,
// not just visible on this connection's uncommitted transaction.
$verifyConn = new mysqli($seedDbHost, $seedDbUser, $seedDbPass, $seedDbName);
$freshCount = 0;
if ($verifyConn->connect_errno) {
    echo "\n[FAILED] Could not open a second connection to verify the commit: {$verifyConn->connect_error}\n";
    $mysqli->close();
    exit(1);
}
$verifyTable = $usersOnly ? 'tbl_users' : 'tbl_mp3';
$freshResult = $verifyConn->query("SELECT COUNT(*) AS c FROM `$verifyTable`");
if ($freshResult) $freshCount = (int) mysqli_fetch_assoc($freshResult)['c'];
$verifyConn->close();
echo "  independent connection sees $freshCount rows in $verifyTable -> " . ($freshCount > 0 ? "COMMITTED" : "NOT COMMITTED") . "\n";
if ($freshCount === 0) {
    echo "\n[FAILED] Rows are not committed.\n";
    $mysqli->close();
    exit(1);
}

echo "\n[OK] Seed persisted and verified\n\n";

echo "To start the server:\n";
echo "cd " . dirname(__DIR__) . "\n";
echo "php -S localhost:8000 -t backend\n";

$mysqli->close();
?>
