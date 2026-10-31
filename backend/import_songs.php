<?php
include_once("includes/connection.php");
include_once("includes/function.php");
require_once __DIR__ . '/includes/admin_guard.php';

// Bulk-inserts every mp3 in uploads/ into tbl_mp3 and rewrites import_log.txt.
// A maintenance task, not a page — CLI only.
admin_guard_cli();

// Helper to log
function logMsg($msg) {
    file_put_contents("import_log.txt", $msg . "\n", FILE_APPEND);
    echo $msg . "<br>";
}

// Clear log
file_put_contents("import_log.txt", "Starting Import...\n");

$dir = "uploads/";
if (!is_dir($dir)) {
    logMsg("Uploads directory not found!");
    die();
}

$files = scandir($dir);
$count = 0;

foreach ($files as $file) {
    // logMsg("Processing: $file");
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    
    if ($ext == 'mp3') {
        
        $mp3_url = mysqli_real_escape_string($mysqli, $file);
        $mp3_title = mysqli_real_escape_string($mysqli, str_replace('_', ' ', pathinfo($file, PATHINFO_FILENAME)));
        
        // Check if exists
        $check_sql = "SELECT id FROM tbl_mp3 WHERE mp3_url = '$mp3_url'";
        $check_res = mysqli_query($mysqli, $check_sql);
        
        if (mysqli_num_rows($check_res) == 0) {
            // Defaults
            $cat_id = 1; // Default Category
            $album_id = 1; // Default Album
            $mp3_type = 'local';
            $mp3_thumbnail = 'logo.png'; // Requires a valid image in images/
            $mp3_artist = 'Unknown';
            $mp3_duration = '4:00';
            $mp3_description = 'Imported Automatically';
            
            $insert_sql = "INSERT INTO tbl_mp3 (cat_id, album_id, mp3_type, mp3_title, mp3_url, mp3_thumbnail, mp3_duration, mp3_artist, mp3_description, status) 
                           VALUES ('$cat_id', '$album_id', '$mp3_type', '$mp3_title', '$mp3_url', '$mp3_thumbnail', '$mp3_duration', '$mp3_artist', '$mp3_description', '1')";
            
            if (mysqli_query($mysqli, $insert_sql)) {
                logMsg("Imported: $mp3_title");
                $count++;
            } else {
                logMsg("Error importing $mp3_title: " . mysqli_error($mysqli));
            }
        } else {
            logMsg("Skipped (Already Exists): $mp3_title");
        }
    }
}

logMsg("Imported $count new songs!");
?>
