<?php
error_reporting(E_ALL);
ini_set('display_errors', '1');
/**
 * Jambhakti Database Seed Script
 * 
 * Seeds the database with test data for local development.
 * Usage: php seed.php
 * 
 * Requirements:
 * - MySQL/MariaDB running on localhost
 * - Database 'online_mp3_app_buyer' created (or will be created)
 * - PHP 7.4+ with mysqli extension
 */

$host = '127.0.0.1';
$user = 'root';
$pass = '';
$dbname = 'online_mp3_app_buyer';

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
if (file_exists($schema_file)) {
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

// Clear existing data
$tables = ['tbl_active_log', 'tbl_favourite', 'tbl_mp3_views', 'tbl_rating', 'tbl_reports', 
           'tbl_song_suggest', 'tbl_mp3', 'tbl_playlist', 'tbl_album', 'tbl_artist', 
           'tbl_banner', 'tbl_category', 'tbl_users', 'tbl_push_tokens'];
foreach ($tables as $table) {
    $mysqli->query("DELETE FROM `$table`");
    $mysqli->query("ALTER TABLE `$table` AUTO_INCREMENT = 1");
}
echo "[OK] Cleared existing data\n";

// ===========================================
// SEED DATA
// ===========================================

echo "\nSeeding data...\n";

// --- Categories ---
$categories = [
    ['Bollywood Music', 'category_bollywood.jpg'],
    ['DJ Remix', 'category_dj.jpg'],
    ['Punjabi Music', 'category_punjabi.jpg'],
    ['Indipop', 'category_indipop.jpg'],
    ['Instrumental', 'category_instrumental.jpg'],
    ['Hollywood', 'category_hollywood.jpg'],
    ['Devotional', 'category_devotional.jpg'],
    ['Classical', 'category_classical.jpg'],
    ['Ghazals', 'category_ghazals.jpg'],
    ['Sufi', 'category_sufi.jpg'],
];
foreach ($categories as $cat) {
    $mysqli->query("INSERT INTO tbl_category (category_name, category_image, status) VALUES ('{$cat[0]}', '{$cat[1]}', 1)");
}
echo "[OK] Seeded 10 categories\n";

// --- Artists ---
$artists = [
    ['Arijit Singh', 'artist_arijit.jpg'],
    ['Pritam', 'artist_pritam.jpg'],
    ['Lata Mangeshkar', 'artist_lata.jpg'],
    ['Kishore Kumar', 'artist_kishore.jpg'],
    ['A. R. Rahman', 'artist_rahman.jpg'],
    ['Shreya Ghoshal', 'artist_shreya.jpg'],
    ['Badshah', 'artist_badshah.jpg'],
    ['Sonu Nigam', 'artist_sonu.jpg'],
    ['Alka Yagnik', 'artist_alka.jpg'],
    ['Rahat Fateh Ali Khan', 'artist_rahat.jpg'],
    ['Atif Aslam', 'artist_atif.jpg'],
    ['Mohit Chauhan', 'artist_mohit.jpg'],
    ['Udit Narayan', 'artist_udit.jpg'],
    ['Kumar Sanu', 'artist_kumar.jpg'],
    ['Sunidhi Chauhan', 'artist_sunidhi.jpg'],
    ['Asha Bhosle', 'artist_asha.jpg'],
    ['Mukesh', 'artist_mukesh.jpg'],
    ['Jagjit Singh', 'artist_jagjit.jpg'],
    ['Rahul Dravid', 'artist_rahul.jpg'],
    ['Vishal-Shekhar', 'artist_vishal.jpg'],
];
foreach ($artists as $artist) {
    $mysqli->query("INSERT INTO tbl_artist (artist_name, artist_image) VALUES ('{$artist[0]}', '{$artist[1]}')");
}
echo "[OK] Seeded 20 artists\n";

// --- Albums ---
$albums = [
    ['1,6,10', 'Soul of a Woman', 'album_soul.jpg'],
    ['2,6', 'Turn Out the Lights', 'album_lights.jpg'],
    ['3,6,8,12', 'Baadsahho', 'album_baadsahho.jpg'],
    ['1,7', 'Best of Arijit Singh', 'album_arijit.jpg'],
    ['5,4', 'Classical Hits', 'album_classical.jpg'],
    ['9,10', 'Romantic Melodies', 'album_romantic.jpg'],
    ['11,8', 'Party Anthems', 'album_party.jpg'],
    ['2,13', '90s Nostalgia', 'album_90s.jpg'],
    ['14,15', 'Ghazal Collection', 'album_ghazal.jpg'],
    ['16,17', 'Evergreen Classics', 'album_evergreen.jpg'],
    ['1,5', 'Workout Mix', 'album_workout.jpg'],
    ['3,7', 'Wedding Songs', 'album_wedding.jpg'],
    ['8,11', 'DJ Mix Vol 1', 'album_dj1.jpg'],
    ['12,2', 'Acoustic Sessions', 'album_acoustic.jpg'],
    ['6,9', 'Female Vocal Hits', 'album_female.jpg'],
];
foreach ($albums as $album) {
    $mysqli->query("INSERT INTO tbl_album (artist_ids, album_name, album_image, status) VALUES ('{$album[0]}', '{$album[1]}', '{$album[2]}', 1)");
}
echo "[OK] Seeded 15 albums\n";

// --- Songs (50 songs with local URLs) ---
$songs = [
    // [cat_id, album_id, type, title, url, thumb, duration, artist, description, views, downloads]
    [1, 1, 'local', 'Tum Hi Ho - Aashiqui 2', 'tum_hi_ho.mp3', 'thumb_tum_hi_ho.jpg', '4:23', 'Arijit Singh', '<p>From Aashiqui 2</p>', 1250, 89],
    [1, 4, 'local', 'Channa Mereya - Ae Dil Hai Mushkil', 'channa_mereya.mp3', 'thumb_channa.jpg', '5:32', 'Arijit Singh', '<p>From ADHM</p>', 980, 67],
    [2, 7, 'local', 'London Thumakda - Queen', 'london_thumakda.mp3', 'thumb_london.jpg', '4:45', 'Labh Janjua', '<p>From Queen</p>', 756, 45],
    [3, 12, 'local', 'London Mundeya - Bachna Ae Haseeno', 'london_mundeya.mp3', 'thumb_london_m.jpg', '3:58', 'Sunidhi Chauhan', '<p>Party song</p>', 432, 23],
    [4, 8, 'local', 'Kal Ho Naa Ho - Title Track', 'kal_ho_naa_ho.mp3', 'thumb_kal.jpg', '5:15', 'Sonu Nigam', '<p>Evergreen hit</p>', 1560, 112],
    [5, 5, 'local', 'Tujhe Dekha To - DDLJ', 'tujhe_dekha.mp3', 'thumb_tujhe.jpg', '6:02', 'Kumar Sanu', '<p>Classic romance</p>', 2100, 156],
    [1, 1, 'local', 'Gerua - Dilwale', 'gerua.mp3', 'thumb_gerua.jpg', '5:48', 'Arijit Singh', '<p>Romantic track</p>', 890, 56],
    [2, 13, 'local', 'Kar Gayi Chull - Kapoor & Sons', 'kar_gayi_chull.mp3', 'thumb_chull.jpg', '3:34', 'Badshah', '<p>Party number</p>', 1100, 78],
    [3, 12, 'local', 'Nashe Si Chadh Gayi - Befikre', 'nashe_si.mp3', 'thumb_nashe.jpg', '3:28', 'Arijit Singh', '<p>Dance track</p>', 670, 34],
    [6, 10, 'local', 'Shape of You - Ed Sheeran', 'shape_of_you.mp3', 'thumb_shape.jpg', '3:53', 'Ed Sheeran', '<p>Global hit</p>', 3200, 245],
    [1, 4, 'local', 'Tera Yaar Hoon Main - Sonu Ke Titu Ki Sweety', 'tera_yaar.mp3', 'thumb_yaar.jpg', '4:12', 'Arijit Singh', '<p>Friendship song</p>', 540, 28],
    [7, 1, 'local', 'Om Jai Jagdish - Aarti', 'om_jai.mp3', 'thumb_om.jpg', '7:23', 'Various', '<p>Devotional</p>', 450, 67],
    [8, 5, 'local', 'Raag Yaman - Flute', 'raag_yaman.mp3', 'thumb_raag.jpg', '8:45', 'Pandit Hariprasad', '<p>Classical instrumental</p>', 320, 45],
    [9, 9, 'local', 'Hoshwalon Ko Khabar - Jagjit Singh', 'hoshwalon.mp3', 'thumb_hosh.jpg', '5:34', 'Jagjit Singh', '<p>Ghazal</p>', 280, 19],
    [10, 6, 'local', 'Kun Faya Kun - Rockstar', 'kun_faya.mp3', 'thumb_kun.jpg', '5:56', 'A. R. Rahman', '<p>Sufi rock</p>', 890, 56],
    [1, 11, 'local', 'Burning Train - Jab Tak Hai Jaan', 'burning_train.mp3', 'thumb_burning.jpg', '3:45', 'Vishal-Shekhar', '<p>Workout song</p>', 340, 23],
    [2, 7, 'local', 'Abhi Toh Party Shuru Hui Hai - Khoobsurat', 'abhi_party.mp3', 'thumb_abhi.jpg', '3:22', 'Badshah', '<p>Party anthem</p>', 1200, 89],
    [3, 12, 'local', 'Proper Patola - Badlapur', 'proper_patola.mp3', 'thumb_patola.jpg', '3:15', 'Diljit Dosanjh', '<p>Punjabi hit</p>', 560, 34],
    [4, 8, 'local', 'Papa Kehte Hain - Qayamat Se Qayamat Tak', 'papa_kehte.mp3', 'thumb_papa.jpg', '5:12', 'Udit Narayan', '<p>90s classic</p>', 980, 67],
    [5, 5, 'local', 'Mere Khwabon Mein - DDLJ', 'mere_khwabon.mp3', 'thumb_khwabon.jpg', '4:56', 'Lata Mangeshkar', '<p>Female classic</p>', 1100, 78],
    [1, 4, 'local', 'Ae Dil Hai Mushkil - Title Track', 'ae_dil.mp3', 'thumb_ae_dil.jpg', '5:34', 'Arijit Singh', '<p>Title track</p>', 1450, 98],
    [2, 13, 'local', 'Saturday Saturday - Humpty Sharma', 'saturday.mp3', 'thumb_saturday.jpg', '3:45', 'Badshah', '<p>Weekend anthem</p>', 890, 56],
    [6, 10, 'local', 'Perfect - Ed Sheeran', 'perfect.mp3', 'thumb_perfect.jpg', '4:23', 'Ed Sheeran', '<p>Romantic ballad</p>', 2800, 198],
    [7, 1, 'local', 'Shiv Tandav Stotram', 'shiv_tandav.mp3', 'thumb_shiv.jpg', '12:34', 'Various', '<p>Powerful prayer</p>', 670, 89],
    [8, 5, 'local', 'Raga Bhairavi - Sitar', 'raga_bhairavi.mp3', 'thumb_bhairavi.jpg', '9:12', 'Ravi Shankar', '<p>Classical raga</p>', 210, 34],
    [9, 9, 'local', 'Koi Fariyaad - Tum Bin', 'koi_fariyaad.mp3', 'thumb_fariyaad.jpg', '6:23', 'Jagjit Singh', '<p>Soulful ghazal</p>', 340, 23],
    [10, 6, 'local', 'Maula Mere Maula - Roja', 'maula_mere.mp3', 'thumb_maula.jpg', '5:45', 'A. R. Rahman', '<p>Sufi gem</p>', 560, 34],
    [1, 11, 'local', 'Malhari - Bajirao Mastani', 'malhari.mp3', 'thumb_malhari.jpg', '4:12', 'Vishal Dadlani', '<p>Power song</p>', 780, 45],
    [2, 7, 'local', 'Kala Chashma - Baar Baar Dekho', 'kala_chashma.mp3', 'thumb_kala.jpg', '3:56', 'Badshah', '<p>Dance number</p>', 1300, 98],
    [3, 12, 'local', 'Laembadgini - Singh Is Kinng', 'laembadgini.mp3', 'thumb_laem.jpg', '3:34', 'Diljit Dosanjh', '<p>Punjabi party</p>', 450, 23],
    [4, 8, 'local', 'Ek Ladki Ko Dekha - 1942 Love Story', 'ek_ladki.mp3', 'thumb_ek_ladki.jpg', '5:23', 'Kumar Sanu', '<p>90s romance</p>', 870, 56],
    [5, 5, 'local', 'Lag Jaa Gale - Woh Kaun Thi', 'lag_jaa.mp3', 'thumb_lag.jpg', '4:56', 'Lata Mangeshkar', '<p>Timeless classic</p>', 1900, 145],
    [1, 1, 'local', 'Kabira - Yeh Jawaani Hai Deewani', 'kabira.mp3', 'thumb_kabira.jpg', '4:34', 'Arijit Singh', '<p>Travel song</p>', 920, 67],
    [2, 7, 'local', 'The Humma Song - Ok Jaanu', 'humma.mp3', 'thumb_humma.jpg', '4:12', 'Arijit Singh', '<p>Remake hit</p>', 670, 45],
    [6, 10, 'local', 'Thinking Out Loud - Ed Sheeran', 'thinking.mp3', 'thumb_thinking.jpg', '4:41', 'Ed Sheeran', '<p>Wedding song</p>', 2500, 178],
    [7, 1, 'local', 'Gayatri Mantra', 'gayatri.mp3', 'thumb_gayatri.jpg', '11:23', 'Various', '<p>Sacred mantra</p>', 890, 112],
    [8, 5, 'local', 'Bhupali - Harmonium', 'bhupali.mp3', 'thumb_bhupali.jpg', '7:45', 'Various', '<p>Morning raga</p>', 180, 23],
    [9, 9, 'local', 'Dil-e-Nadaan - Jagjit Singh', 'dil_nadaan.mp3', 'thumb_nadaan.jpg', '5:12', 'Jagjit Singh', '<p>Heartfelt ghazal</p>', 290, 18],
    [10, 6, 'local', 'Arziyan - Delhi 6', 'arziyan.mp3', 'thumb_arziyan.jpg', '5:34', 'A. R. Rahman', '<p>Prayer song</p>', 780, 56],
    [1, 11, 'local', 'Dangal - Title Track', 'dangal.mp3', 'thumb_dangal.jpg', '3:45', 'Daler Mehndi', '<p>Sports anthem</p>', 1100, 78],
    [2, 7, 'local', 'Bom Diggy Diggy - Sonu Ke Titu Ki Sweety', 'bom_diggy.mp3', 'thumb_bom.jpg', '3:23', 'Zack Knight', '<p>Dance hit</p>', 980, 67],
    [3, 12, 'local', 'Do You Know - Diljit Dosanjh', 'do_you_know.mp3', 'thumb_do_you.jpg', '3:45', 'Diljit Dosanjh', '<p>Romantic Punjabi</p>', 560, 34],
    [4, 8, 'local', 'Mere Sapnon Ki Rani - Aradhana', 'mere_sapnon.mp3', 'thumb_sapnon.jpg', '5:34', 'Kishore Kumar', '<p>Classic duet</p>', 1200, 89],
    [5, 5, 'local', 'Pyar Hua Ikrar Hua - Shree 420', 'pyar_hua.mp3', 'thumb_pyar.jpg', '4:56', 'Lata-Kishore', '<p>Vintage classic</p>', 1500, 112],
    [1, 1, 'local', 'Chef Sindhi Song - Kapoor & Sons', 'chef_sindhi.mp3', 'thumb_chef.jpg', '3:23', 'Badshah', '<p>Fun song</p>', 450, 23],
    [2, 7, 'local', 'Nachde Ne Saare - Baar Baar Dekho', 'nachde.mp3', 'thumb_nachde.jpg', '4:12', 'Jonita Gandhi', '<p>Dance number</p>', 670, 45],
    [6, 10, 'local', 'Photograph - Ed Sheeran', 'photograph.mp3', 'thumb_photograph.jpg', '4:19', 'Ed Sheeran', '<p>Romantic pop</p>', 2100, 156],
    [7, 1, 'local', 'Vishnu Sahasranamam', 'vishnu.mp3', 'thumb_vishnu.jpg', '15:23', 'Various', '<p>1000 names of Vishnu</p>', 560, 78],
];

$stmt = $mysqli->prepare("INSERT INTO tbl_mp3 (cat_id, album_id, mp3_type, mp3_title, mp3_url, mp3_thumbnail, mp3_duration, mp3_artist, mp3_description, total_rate, rate_avg, total_views, total_download, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 1)");

foreach ($songs as $song) {
    $stmt->bind_param('iisssssssii', $song[0], $song[1], $song[2], $song[3], $song[4], $song[5], $song[6], $song[7], $song[8], $song[9], $song[10]);
    $stmt->execute();
}
$stmt->close();
echo "[OK] Seeded 50 songs\n";

// --- Banners ---
$banners = [
    ['Party Hits', 'Top party songs of 2024', 'banner_party.jpg', '1,2,3,8,17', 1],
    ['Romantic Collection', 'Best romantic melodies', 'banner_romantic.jpg', '4,6,11,21,33', 1],
    ['Bollywood Top 50', 'Latest Bollywood chartbusters', 'banner_bollywood.jpg', '5,7,12,22,31', 1],
    ['DJ Remixes', 'Non-stop DJ mixes', 'banner_dj.jpg', '3,8,18,29,37', 1],
    ['Classical Gems', 'Timeless classical pieces', 'banner_classical.jpg', '14,26,28,35,42', 1],
    ['Devotional', 'Spiritual and devotional', 'banner_devotional.jpg', '12,24,36,44,49', 1],
    ['Indie Pop', 'Independent artists', 'banner_indie.jpg', '4,11,21,31,41', 1],
    ['Workout Mix', 'High energy workout songs', 'banner_workout.jpg', '1,16,29,38,47', 1],
];
foreach ($banners as $banner) {
    $mysqli->query("INSERT INTO tbl_banner (banner_title, banner_sort_info, banner_image, banner_songs, status) VALUES ('{$banner[0]}', '{$banner[1]}', '{$banner[2]}', '{$banner[3]}', {$banner[4]})");
}
echo "[OK] Seeded 8 banners\n";

// --- Playlists ---
$playlists = [
    ['Bollywood Party Mix', 'playlist_party.jpg', '1,2,3,8,17,22,29,37,45'],
    ['Romantic Evening', 'playlist_romantic.jpg', '4,6,11,21,26,33,39,48'],
    ['Morning Raga', 'playlist_morning.jpg', '14,25,28,35,42,50'],
    ['Workout Power', 'playlist_workout.jpg', '1,16,29,38,47,17'],
    ['Best of Arijit', 'playlist_arijit.jpg', '1,2,7,11,21,31,41'],
    ['Ed Sheeran Collection', 'playlist_ed.jpg', '10,23,33,43'],
    ['90s Nostalgia', 'playlist_90s.jpg', '4,5,14,19,24,34,39,44'],
    ['Devotional Morning', 'playlist_devotional.jpg', '12,24,36,44,49'],
    ['Punjabi Hits', 'playlist_punjabi.jpg', '3,18,29,37,45'],
    ['Classical Collection', 'playlist_classical.jpg', '14,25,28,35,42,50'],
];
foreach ($playlists as $playlist) {
    $mysqli->query("INSERT INTO tbl_playlist (playlist_name, playlist_image, playlist_songs, status) VALUES ('{$playlist[0]}', '{$playlist[1]}', '{$playlist[2]}', 1)");
}
echo "[OK] Seeded 10 playlists\n";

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
for ($i = 1; $i <= 10; $i++) {
    $mysqli->query("INSERT INTO tbl_favourite (post_id, user_id, type, created_at) VALUES ($i, 1, 'song', " . time() . ")");
}
echo "[OK] Seeded 10 favourites for user 1\n";

// --- MP3 Views (realistic view counts) ---
$view_stmt = $mysqli->prepare("INSERT INTO tbl_mp3_views (mp3_id, views, date) VALUES (?, ?, ?)");
$dates = ['2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06', '2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10'];
for ($song_id = 1; $song_id <= 50; $song_id++) {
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
    [1, 'New Bollywood Hit', 'Please add this new song', 'suggestion_1.jpg'],
    [2, 'Classic Remix', 'Remix of old classic', 'suggestion_2.jpg'],
    [3, 'Indie Track', 'Independent artist song', 'suggestion_3.jpg'],
];
foreach ($suggestions as $suggest) {
    $mysqli->query("INSERT INTO tbl_song_suggest (user_id, song_title, message, song_image) VALUES ({$suggest[0]}, '{$suggest[1]}', '{$suggest[2]}', '{$suggest[3]}')");
}
echo "[OK] Seeded 3 song suggestions\n";

// --- Push Tokens (test) ---
$push_tokens = [
    [1, 'test_player_id_001', 'ExponentPushToken[xxx]'],
    [2, 'test_player_id_002', 'ExponentPushToken[yyy]'],
];
foreach ($push_tokens as $token) {
    $mysqli->query("INSERT INTO tbl_push_tokens (user_id, player_id, push_token) VALUES ({$token[0]}, '{$token[1]}', '{$token[2]}')");
}
echo "[OK] Seeded 2 push tokens\n";

// --- Settings (update for Jambhakti) ---
$mysqli->query("UPDATE tbl_settings SET 
    package_name = 'com.Jambh.bhakti',
    app_name = 'Jambhakti',
    app_email = 'info@jambhbhakti.com',
    app_version = '1.0.0',
    app_author = 'Jambhakti Team',
    api_latest_limit = 15,
    api_cat_order_by = 'category_name',
    api_cat_post_order_by = 'DESC'
WHERE id = 1");
echo "[OK] Updated settings for Jambhakti\n";

// ===========================================
// SUMMARY
// ===========================================

echo "\n=== Seed Complete ===\n";
echo "Database: $dbname\n";
echo "Host: $host\n";
echo "User: $user\n";
echo "Password: $pass\n\n";

echo "Seeded data:\n";
echo "- 10 categories\n";
echo "- 20 artists\n";
echo "- 15 albums\n";
echo "- 50 songs (local mp3 files)\n";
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

echo "To start the server:\n";
echo "cd " . dirname(__DIR__) . "\n";
echo "php -S localhost:8000 -t backend\n";

$mysqli->close();
?>
