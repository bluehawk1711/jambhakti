<?php
error_reporting(E_ALL);
ini_set('display_errors', '1');
/**
 * Jambh Bhakti Database Seed Script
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

echo "=== Jambh Bhakti Database Seed Script ===\n\n";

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

/**
 * Execute a multi-statement SQL file, tolerating the idempotent failures a
 * re-run produces (table/index already exists). PHP 8 turns mysqli errors into
 * exceptions, so the old `if (!$mysqli->query())` checks never ran.
 */
function seed_run_sql(mysqli $mysqli, string $sql): void
{
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
        $executable = trim(preg_replace('/^\s*--[^\n]*$/m', '', $stmt));
        if ($executable === '') continue;
        try {
            $mysqli->query($stmt);
        } catch (mysqli_sql_exception $e) {
            $message = $e->getMessage();
            if (stripos($message, 'already exists') !== false) continue;
            if (stripos($message, 'Duplicate key name') !== false) continue;
            if (stripos($message, 'Duplicate column name') !== false) continue;
            echo '[WARN] SQL failed: ' . $message . "\n";
        }
    }
}

// Read and execute the schema
$schema_file = __DIR__ . '/install/database.sql';
if ($usersOnly) {
    echo "[SKIP] --users-only: schema left untouched\n";
} elseif (file_exists($schema_file)) {
    $schema = file_get_contents($schema_file);

    // Drop the dump's own INSERT blocks line by line. A regex is not safe
    // here: the demo rows contain `&nbsp;` and other HTML entities, so a
    // non-greedy /INSERT INTO.*?;/ stops mid-value and leaves a fragment the
    // server rejects (registration data was never the point of this step).
    $kept = [];
    $skipping = false;
    foreach (preg_split('/\R/', $schema) as $line) {
        if (!$skipping && preg_match('/^\s*INSERT\s+INTO\s/i', $line)) {
            if (substr(rtrim($line), -1) === ';') continue; // single-line insert
            $skipping = true;
            continue;
        }
        if ($skipping) {
            if (substr(rtrim($line), -1) === ';') $skipping = false;
            continue;
        }
        $kept[] = $line;
    }
    $schema = implode("\n", $kept);

    seed_run_sql($mysqli, $schema);
    echo "[OK] Schema created\n";
} else {
    die("[ERROR] Schema file not found: $schema_file\n");
}

// Fresh databases need the migration tables too (push tokens, admin tokens,
// notifications, listener sessions) — the installer dump does not create them.
$migrations = glob(__DIR__ . '/migrations/*.sql') ?: [];
sort($migrations);
foreach ($migrations as $migration) {
    seed_run_sql($mysqli, (string) file_get_contents($migration));
}
echo '[OK] Applied ' . count($migrations) . " migrations\n";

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
    try {
        $mysqli->query("DELETE FROM `$table`");
        $mysqli->query("ALTER TABLE `$table` AUTO_INCREMENT = 1");
    } catch (mysqli_sql_exception $e) {
        // A table whose migration has not run yet is simply empty.
        echo "[WARN] Could not clear $table: " . $e->getMessage() . "\n";
    }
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

// --- Catalogue (shared with install/seed.sql; see install/seed_catalogue.php) ---
require_once __DIR__ . '/install/seed_catalogue_lib.php';

$uploadsDir = __DIR__ . '/uploads';
$catalogue = seed_catalogue_build($uploadsDir);
$songCount = count($catalogue['songs']);
if ($songCount === 0) {
    die("[ERROR] No audio files found in backend/uploads/\n");
}
echo "[OK] Catalogue: $songCount unique bhajans from uploads/\n";
if ($catalogue['unmatched']) {
    echo '[WARN] ' . count($catalogue['unmatched']) . " upload(s) had no catalogue entry; named from the file name\n";
}

// --- Categories (one per devotional genre) ---
$catStmt = $mysqli->prepare("INSERT INTO tbl_category (category_name, category_image, status) VALUES (?, ?, 1)");
foreach ($catalogue['categories'] as $category) {
    $catStmt->bind_param('ss', $category['name'], $category['image']);
    $catStmt->execute();
}
$catStmt->close();
echo '[OK] Seeded ' . count($catalogue['categories']) . " categories\n";

// --- Artists ---
$artistStmt = $mysqli->prepare("INSERT INTO tbl_artist (artist_name, artist_image) VALUES (?, ?)");
foreach ($catalogue['artists'] as $artist) {
    $artistStmt->bind_param('ss', $artist['name'], $artist['image']);
    $artistStmt->execute();
}
$artistStmt->close();
echo '[OK] Seeded ' . count($catalogue['artists']) . " artists\n";

// --- Albums (one per genre; artist_ids lists the singers on it) ---
$artistIdByName = [];
foreach ($catalogue['artists'] as $artist) {
    $artistIdByName[$artist['name']] = $artist['id'];
}
$albumArtistIds = [];
foreach ($catalogue['songs'] as $song) {
    $albumArtistIds[$song['album_id']][$artistIdByName[$song['artist']]] = true;
}
$albumStmt = $mysqli->prepare("INSERT INTO tbl_album (artist_ids, album_name, album_image, status) VALUES (?, ?, ?, 1)");
foreach ($catalogue['albums'] as $album) {
    $ids = implode(',', array_keys($albumArtistIds[$album['id']] ?? []));
    $albumStmt->bind_param('sss', $ids, $album['name'], $album['image']);
    $albumStmt->execute();
}
$albumStmt->close();
echo '[OK] Seeded ' . count($catalogue['albums']) . " albums\n";

// --- Songs (every unique bhajan in uploads/) ---
$stmt = $mysqli->prepare("INSERT INTO tbl_mp3 (cat_id, album_id, mp3_type, mp3_title, mp3_url, mp3_thumbnail, mp3_duration, mp3_artist, mp3_description, total_rate, rate_avg, total_views, total_download, status) VALUES (?, ?, 'local', ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 1)");
if (!$stmt) {
    die('[ERROR] Could not prepare song insert: ' . $mysqli->error . "\n");
}
foreach ($catalogue['songs'] as $song) {
    $desc = '<p>' . htmlspecialchars($song['title'], ENT_QUOTES, 'UTF-8')
        . ' — bhajan by ' . htmlspecialchars($song['artist'], ENT_QUOTES, 'UTF-8') . '</p>';
    $views = 50 + (($song['id'] * 37) % 950);
    $downloads = 5 + (($song['id'] * 13) % 80);
    $stmt->bind_param(
        'iissssssii',
        $song['cat_id'],
        $song['album_id'],
        $song['title'],
        $song['file'],
        $song['thumb'],
        $song['duration'],
        $song['artist'],
        $desc,
        $views,
        $downloads
    );
    if (!$stmt->execute()) {
        echo "[WARN] Failed to insert song #{$song['id']} ({$song['file']}): " . $stmt->error . "\n";
    }
}
$stmt->close();
echo "[OK] Seeded $songCount bhajan songs from uploads/\n";

// --- Banners (devotional rails built from real song ids) ---
$bannerStmt = $mysqli->prepare("INSERT INTO tbl_banner (banner_title, banner_sort_info, banner_image, banner_songs, status) VALUES (?, ?, ?, ?, 1)");
foreach ($catalogue['banners'] as $banner) {
    $songIds = implode(',', $banner['song_ids']);
    $bannerStmt->bind_param('ssss', $banner['title'], $banner['subtitle'], $banner['image'], $songIds);
    $bannerStmt->execute();
}
$bannerStmt->close();
echo '[OK] Seeded ' . count($catalogue['banners']) . " banners\n";

// --- Playlists (one per genre, real song ids) ---
$playlistStmt = $mysqli->prepare("INSERT INTO tbl_playlist (playlist_name, playlist_image, playlist_songs, status) VALUES (?, ?, ?, 1)");
foreach ($catalogue['playlists'] as $playlist) {
    $songIds = implode(',', $playlist['song_ids']);
    $playlistStmt->bind_param('sss', $playlist['name'], $playlist['image'], $songIds);
    $playlistStmt->execute();
}
$playlistStmt->close();
echo '[OK] Seeded ' . count($catalogue['playlists']) . " playlists\n";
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
// what api.php's save_push_token writes: user_id, token, platform enum,
// created_at, updated_at. This used to insert a `push_token` column that does
// not exist AND omit the two NOT NULL timestamps, so it failed on every run.
$push_tokens = [
    [1, 'test_fcm_token_001', 'android'],
    [2, 'test_apns_token_002', 'ios'],
];
foreach ($push_tokens as $token) {
    $now = strtotime(date('d-m-Y h:i:s A'));
    $sql = "INSERT INTO tbl_push_tokens (user_id, token, platform, created_at, updated_at)
            VALUES ({$token[0]}, '{$token[1]}', '{$token[2]}', '{$now}', '{$now}')";
    if (!$mysqli->query($sql)) {
        die("[ERROR] push token seed failed: " . $mysqli->error . "\n");
    }
}
echo "[OK] Seeded 2 push tokens\n";

// --- Settings (update for Jambh Bhakti) — content mode only ---
if (!$usersOnly) {
$mysqli->query("UPDATE tbl_settings SET 
    package_name = 'com.jambhbhakti.app',
    app_name = 'Jambh Bhakti',
    app_logo = 'jambhakti-logo.png',
    app_contact = '+91 82391 03970',
    app_email = 'info@jambhbhakti.com',
    play_store_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app',
    app_redirect_url = 'https://play.google.com/store/apps/details?id=com.jambhbhakti.app',
    app_version = '1.0.1',
    app_author = 'Jambh Bhakti Team',
    api_latest_limit = 15,
    api_cat_order_by = 'category_name',
    api_cat_post_order_by = 'DESC'
WHERE id = 1");
echo "[OK] Updated settings for Jambh Bhakti (logo: jambhakti-logo.png)\n";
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
echo "- " . count($catalogue['categories']) . " categories\n";
echo "- " . count($catalogue['artists']) . " artists\n";
echo "- " . count($catalogue['albums']) . " albums\n";
echo "- $songCount bhajan songs (unique files from uploads/)\n";
echo "- " . count($catalogue['banners']) . " banners\n";
echo "- " . count($catalogue['playlists']) . " playlists\n";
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
    'tbl_album'       => 1,
    'tbl_mp3'         => (int) ($songCount ?? 1),
    'tbl_banner'      => 1,
    'tbl_playlist'    => 1,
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
