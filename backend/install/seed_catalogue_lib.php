<?php
/**
 * Catalogue resolver — matching, durations and row building.
 *
 * The data itself lives in seed_catalogue.php (pure array). Keeping the code
 * here means the file can be required more than once without redeclaring
 * functions, and both seed.php and the seed.sql generator share one source.
 */

require_once __DIR__ . '/seed_catalogue.php';

/** The catalogue array from seed_catalogue.php. */
function seed_catalogue_data(): array
{
    static $data = null;
    if ($data === null) {
        $data = require __DIR__ . '/seed_catalogue.php';
    }
    return $data;
}

/**
 * Build the final catalogue rows from the catalogue data and the files on
 * disk. Shared by seed.php and the seed.sql generator, so both emit identical
 * ids, titles, durations and image names.
 *
 * @param string $uploadsDir absolute path to backend/uploads
 * @return array{categories:array,artists:array,albums:array,songs:array,banners:array,playlists:array,unmatched:array}
 */
function seed_catalogue_build(string $uploadsDir): array
{
    $catalogue = seed_catalogue_data();
    $files = seed_catalogue_audio_files($uploadsDir);

    // Match catalogue entries to files by token; first match wins.
    $matched = [];
    foreach ($catalogue['songs'] as $index => $row) {
        $token = $row[0];
        foreach ($files as $fileIndex => $file) {
            if (isset($matched[$fileIndex])) continue;
            if (stripos($file['name'], $token) !== false) {
                $matched[$fileIndex] = $index;
                break;
            }
        }
    }

    $genres = $catalogue['genres'];
    $artists = $catalogue['artists'];

    // Categories — one per genre, in catalogue order.
    $categories = [];
    $categoryId = 1;
    foreach ($genres as $key => $genre) {
        $categories[$key] = [
            'id' => $categoryId++,
            'name' => $genre['category'][0],
            'image' => $genre['category'][1],
        ];
    }

    // Artists.
    $artistRows = [];
    $artistId = 1;
    $artistIds = [];
    foreach ($artists as $key => $artist) {
        $artistIds[$key] = $artistId;
        $artistRows[] = ['id' => $artistId++, 'name' => $artist[0], 'image' => $artist[1]];
    }

    // Albums — one per genre.
    $albums = [];
    $albumId = 1;
    foreach ($genres as $key => $genre) {
        $albums[$key] = [
            'id' => $albumId++,
            'name' => $genre['album'][0],
            'image' => $genre['album'][1],
        ];
    }

    // Songs: catalogue-matched first, then any stray upload with a sensible
    // fallback so a newly dropped file still shows up somewhere usable.
    $songs = [];
    $id = 1;
    $thumbNames = seed_catalogue_thumbnails();

    foreach ($files as $fileIndex => $file) {
        if (isset($matched[$fileIndex])) {
            [, $title, $artistKey, $genreKey] = $catalogue['songs'][$matched[$fileIndex]];
        } else {
            $title = seed_catalogue_title_from_file($file['name']);
            $artistKey = 'traditional';
            $genreKey = 'jambh';
        }
        $genreKey = isset($genres[$genreKey]) ? $genreKey : 'jambh';
        if (!isset($artistIds[$artistKey])) $artistKey = 'traditional';

        $songs[] = [
            'id' => $id,
            'file' => $file['name'],
            'title' => $title,
            'artist' => $artists[$artistKey][0],
            'genre' => $genreKey,
            'duration' => $file['duration'],
            'thumb' => $thumbNames[($id - 1) % count($thumbNames)],
            'cat_id' => $categories[$genreKey]['id'],
            'album_id' => $albums[$genreKey]['id'],
        ];
        $id++;
    }

    // Playlists — one per genre that actually has songs.
    $playlists = [];
    $pid = 1;
    foreach ($genres as $key => $genre) {
        $genreSongs = array_values(array_filter($songs, fn($s) => $s['genre'] === $key));
        if (!$genreSongs) continue;
        $playlists[] = [
            'id' => $pid++,
            'name' => $genre['playlist'][0],
            'image' => $genre['playlist'][1],
            'song_ids' => array_column($genreSongs, 'id'),
        ];
    }

    // Banners — map genre rails to real song ids.
    $banners = [];
    $bid = 1;
    $songsByGenre = [];
    foreach ($songs as $song) {
        $songsByGenre[$song['genre']][] = $song['id'];
    }
    foreach ($catalogue['banners'] as $row) {
        [$title, $subtitle, $image, $genreKeys] = $row;
        $ids = [];
        foreach ($genreKeys as $genreKey) {
            $ids = array_merge($ids, $songsByGenre[$genreKey] ?? []);
        }
        if (!$ids) continue;
        // Keep rails readable: first eight songs of the genre.
        $banners[] = [
            'id' => $bid++,
            'title' => $title,
            'subtitle' => $subtitle,
            'image' => $image,
            'song_ids' => array_slice($ids, 0, 8),
        ];
    }

    return [
        'categories' => array_values($categories),
        'artists' => $artistRows,
        'albums' => array_values($albums),
        'songs' => $songs,
        'banners' => $banners,
        'playlists' => $playlists,
        'unmatched' => array_keys(array_diff_key($files, $matched)),
    ];
}

/** Unique audio files in uploads/, deduped by content, with durations. */
function seed_catalogue_audio_files(string $uploadsDir): array
{
    $extensions = ['mp3', 'm4a', 'aac', 'ogg', 'wav', 'webm', 'avi'];
    $files = [];
    $seen = [];

    if (!is_dir($uploadsDir)) return $files;

    foreach (scandir($uploadsDir) as $entry) {
        if ($entry === '.' || $entry === '..') continue;
        $path = $uploadsDir . DIRECTORY_SEPARATOR . $entry;
        if (!is_file($path)) continue;
        if (filesize($path) < 50000) continue;

        $ext = strtolower(pathinfo($entry, PATHINFO_EXTENSION));
        $looksMedia = $ext === '' || in_array($ext, $extensions, true);
        if (!$looksMedia) continue;

        $hash = md5_file($path);
        if (isset($seen[$hash])) continue;
        $seen[$hash] = true;

        $files[] = ['name' => $entry, 'path' => $path, 'duration' => seed_catalogue_duration($path)];
    }

    usort($files, fn($a, $b) => strcmp($a['name'], $b['name']));
    return $files;
}

/** mm:ss for a file; falls back to a plausible bhajan length. */
function seed_catalogue_duration(string $path): string
{
    // shell_exec uses cmd.exe on Windows, where `2>/dev/null` fails and
    // silently produced fallback durations for every song. `2>&1` is valid
    // on both cmd and POSIX shells; errors are filtered out when parsing.
    static $hasFfprobe = null;
    if ($hasFfprobe === null) {
        $hasFfprobe = trim((string) @shell_exec('ffprobe -version 2>&1')) !== '';
    }

    $seconds = 0;
    if ($hasFfprobe) {
        $out = @shell_exec(
            'ffprobe -v error -show_entries format=duration:stream=duration -of default=nw=1:nk=1 '
            . escapeshellarg($path) . ' 2>&1'
        );
        foreach (preg_split('/\s+/', trim((string) $out)) as $value) {
            if (is_numeric($value) && (float) $value > 1) {
                $seconds = (int) round((float) $value);
                break;
            }
        }
    }

    if ($seconds < 30) {
        // Deterministic fallback keeps re-seeds stable when ffprobe is absent.
        $seconds = 180 + (crc32(basename($path)) % 420);
    }

    return sprintf('%d:%02d', intdiv($seconds, 60), $seconds % 60);
}

/** Real thumbnail names from backend/images, used round-robin. */
function seed_catalogue_thumbnails(): array
{
    static $names = null;
    if ($names !== null) return $names;

    $dir = __DIR__ . '/../images';
    $names = [];
    if (is_dir($dir)) {
        foreach (scandir($dir) as $entry) {
            if (preg_match('/_mp3_thumb\.(jpe?g|png)$/i', $entry)) {
                $names[] = $entry;
            }
        }
    }
    sort($names);
    if (!$names) $names = ['10136_mp3_thumb.jpg'];
    return $names;
}

/** Last-resort title for an upload the catalogue does not know. */
function seed_catalogue_title_from_file(string $filename): string
{
    $base = pathinfo($filename, PATHINFO_FILENAME);
    $base = urldecode($base);
    $base = preg_replace('/^\d+_/', '', $base);
    $base = preg_replace('/\((\d+)[kK]\)$/', '', $base);
    $base = str_replace(['_', '-'], ' ', $base);
    $base = preg_replace('/\s+/', ' ', trim($base));
    if ($base === '') return 'Jambheshwar Bhajan';
    return mb_convert_case($base, MB_CASE_TITLE, 'UTF-8');
}
