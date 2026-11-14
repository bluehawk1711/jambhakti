<?php
/**
 * CLI-only admin password reset.
 *
 * The last-resort path when nobody can sign in and email is not usable
 * (SMTP unconfigured, mailbox lost). It writes a bcrypt hash directly and
 * revokes every existing admin session.
 *
 *   php reset_admin_password.php <username> <new-password>
 *
 * Reads DB_HOST / DB_USER / DB_PASSWORD / DB_NAME from the environment and
 * falls back to the usual local XAMPP values.
 *
 * Never reachable over HTTP: like seed.php, it refuses anything but CLI.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo "Not found\n";
    exit;
}

$args = $argv ?? [];
$username = trim((string)($args[1] ?? ''));
$newPassword = (string)($args[2] ?? '');

if ($username === '' || $newPassword === '') {
    fwrite(STDERR, "Usage: php reset_admin_password.php <username> <new-password>\n");
    exit(1);
}

if (strlen($newPassword) < 10) {
    fwrite(STDERR, "Refusing: the new password must be at least 10 characters.\n");
    exit(1);
}

$host = getenv('DB_HOST') ?: '127.0.0.1';
$user = getenv('DB_USER') ?: 'root';
$pass = getenv('DB_PASSWORD') ?: '';
$name = getenv('DB_NAME') ?: 'online_mp3_app_buyer';

mysqli_report(MYSQLI_REPORT_OFF);
$mysqli = @new mysqli($host, $user, $pass, $name);
if ($mysqli->connect_errno) {
    fwrite(STDERR, "DB connection failed: {$mysqli->connect_error}\n");
    exit(1);
}
$mysqli->set_charset('utf8mb4');

$stmt = $mysqli->prepare("SELECT id FROM tbl_admin WHERE username = ? LIMIT 1");
if (!$stmt) {
    fwrite(STDERR, "DB error: {$mysqli->error}\n");
    exit(1);
}
$stmt->bind_param('s', $username);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row) {
    fwrite(STDERR, "No admin account named '{$username}'.\n");
    $list = $mysqli->query("SELECT username FROM tbl_admin ORDER BY id");
    if ($list) {
        $names = [];
        while ($r = $list->fetch_assoc()) {
            $names[] = $r['username'];
        }
        if ($names) {
            fwrite(STDERR, 'Existing admins: ' . implode(', ', $names) . "\n");
        }
    }
    $mysqli->close();
    exit(1);
}

$id = intval($row['id']);
$hash = password_hash($newPassword, PASSWORD_BCRYPT);

$upd = $mysqli->prepare("UPDATE tbl_admin SET password = ? WHERE id = ?");
if (!$upd) {
    fwrite(STDERR, "DB error: {$mysqli->error}\n");
    exit(1);
}
$upd->bind_param('si', $hash, $id);
$ok = $upd->execute();
$upd->close();

if (!$ok) {
    fwrite(STDERR, "Could not update the password: {$mysqli->error}\n");
    $mysqli->close();
    exit(1);
}

// The old password is gone: drop every panel session that used it.
$mysqli->query(
    "UPDATE tbl_admin_tokens SET revoked = 1 WHERE admin_id = " . $id . " AND revoked = 0"
);

echo "[OK] Password updated for '{$username}' (id {$id}). Existing admin sessions were signed out.\n";
$mysqli->close();
