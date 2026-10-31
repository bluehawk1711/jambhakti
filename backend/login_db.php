<?php
include_once("includes/connection.php");
include_once("includes/bcrypt.php");

$username = isset($_POST['username']) ? trim($_POST['username']) : '';
$password = isset($_POST['password']) ? trim($_POST['password']) : '';

if ($username === '') {
    $_SESSION['msg'] = "1";
    header("Location:index.php");
    exit;
}

if ($password === '') {
    $_SESSION['msg'] = "2";
    header("Location:index.php");
    exit;
}

// Rate limiting: max 5 attempts per 15 minutes per username
$rate_key = 'login_attempts_' . md5($username);
if (!isset($_SESSION[$rate_key])) {
    $_SESSION[$rate_key] = ['count' => 0, 'first' => time()];
}

$attempts = &$_SESSION[$rate_key];
if (time() - $attempts['first'] > 900) {
    $attempts = ['count' => 0, 'first' => time()];
}

if ($attempts['count'] >= 5) {
    $_SESSION['msg'] = "5";
    header("Location:index.php");
    exit;
}

// Prepared statement - no SQL injection
$stmt = $mysqli->prepare("SELECT id, username, password FROM tbl_admin WHERE username = ? LIMIT 1");
$stmt->bind_param("s", $username);
$stmt->execute();
$result = $stmt->get_result();
$row = $result->fetch_assoc();
$stmt->close();

if ($row && password_verify($password, $row['password'])) {
    session_regenerate_id(true);
    $_SESSION['id'] = $row['id'];
    $_SESSION['admin_name'] = $row['username'];
    unset($_SESSION[$rate_key]);
    header("Location:home.php");
    exit;
} else {
    $attempts['count']++;
    $_SESSION['msg'] = "4";
    header("Location:index.php");
    exit;
}
?>
