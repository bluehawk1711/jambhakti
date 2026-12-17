<?php
/** CLI profile update regression checks, with transactional database failures. */
require_once __DIR__ . '/../includes/bcrypt.php';
require_once __DIR__ . '/../includes/user_profile.php';
const USER_TOKEN_TTL = 2592000;
function user_auth_ensure_table($db) { return true; }
function profile_check(string $name, bool $condition): void {
    if (!$condition) throw new RuntimeException('FAIL: ' . $name);
    echo 'PASS: ' . $name . PHP_EOL;
}
class ProfileTestResult {
    private $row;
    public function __construct($row) { $this->row = $row; }
    public function fetch_assoc() { return $this->row; }
}
class ProfileTestStatement {
    private $db;
    private $sql;
    private $parameters = [];
    public function __construct($db, string $sql) { $this->db = $db; $this->sql = $sql; }
    public function bind_param(string $types, &...$parameters) { $this->parameters = $parameters; }
    public function execute() {
        if (strpos($this->sql, 'UPDATE tbl_users SET') === 0) {
            if ($this->db->failProfileWrite) return false;
            preg_match_all('/`([a-z_]+)` = \?/', $this->sql, $matches);
            foreach ($matches[1] as $index => $field) $this->db->row[$field] = $this->parameters[$index];
        } elseif (strpos($this->sql, 'UPDATE tbl_user_tokens SET') === 0) {
            $this->db->revoked = true;
        } elseif (strpos($this->sql, 'INSERT INTO tbl_user_tokens') === 0) {
            if ($this->db->failSessionWrite) return false;
            $this->db->tokenHash = $this->parameters[1];
        }
        return true;
    }
    public function get_result() {
        if (strpos($this->sql, 'SELECT id FROM tbl_users WHERE email') === 0) {
            return new ProfileTestResult($this->db->duplicateEmail ? ['id' => 99] : null);
        }
        return new ProfileTestResult($this->db->row);
    }
    public function close() {}
}
class ProfileTestDatabase {
    public $row;
    public $revoked = false;
    public $tokenHash = '';
    public $duplicateEmail = false;
    public $failProfileWrite = false;
    public $failSessionWrite = false;
    private $before;
    public function __construct() {
        $this->row = ['id' => 7, 'status' => 1, 'name' => 'Listener', 'email' => 'listener@example.com',
            'phone' => '+91 82391 03970', 'password' => hash_password('old password'), 'avatar_url' => 'https://example.com/photo.jpg', 'user_type' => 'Google', 'google_sub' => 'google-account-id'];
    }
    public function prepare(string $sql) { return new ProfileTestStatement($this, $sql); }
    public function begin_transaction() { $this->before = [$this->row, $this->revoked, $this->tokenHash]; return true; }
    public function commit() { return true; }
    public function rollback() { [$this->row, $this->revoked, $this->tokenHash] = $this->before; return true; }
}

$db = new ProfileTestDatabase();
$oldHash = $db->row['password'];
$saved = user_profile_update($db, 7, ['phone' => '+91 98765 43210', 'user_type' => 'Normal', 'google_sub' => 'untrusted']);
profile_check('phone-only update persists and returns saved phone', $saved['success'] === '1' && $saved['phone'] === '+91 98765 43210');
profile_check('phone save preserves password, name, email and sessions', $db->row['password'] === $oldHash && $db->row['name'] === 'Listener' && $db->row['email'] === 'listener@example.com' && !$db->revoked);
profile_check('profile fields cannot change the Google identity or account type', $db->row['user_type'] === 'Google' && $db->row['google_sub'] === 'google-account-id');
user_profile_update($db, 7, ['name' => 'New name', 'password' => '']);
profile_check('name-only and legacy empty-password edits preserve phone/password', $db->row['phone'] === '+91 98765 43210' && $db->row['password'] === $oldHash);
user_profile_update($db, 7, ['phone' => '']);
profile_check('explicitly clearing phone is supported', $db->row['phone'] === '');
$db->duplicateEmail = true;
$duplicate = user_profile_update($db, 7, ['email' => 'other@example.com']);
profile_check('another account email is rejected without changing profile', $duplicate['success'] === '0' && $db->row['email'] === 'listener@example.com');
$db->duplicateEmail = false;
$db->failProfileWrite = true;
$failed = user_profile_update($db, 7, ['phone' => '1234567890']);
profile_check('failed writes do not falsely report success', $failed['success'] === '0' && $db->row['phone'] === '');
$db->failProfileWrite = false;
$db->failSessionWrite = true;
$failed = user_profile_update($db, 7, ['password' => '  new password  ']);
profile_check('session rotation failure rolls back password and revocations', $failed['success'] === '0' && $db->row['password'] === $oldHash && !$db->revoked);
$db->failSessionWrite = false;
$changed = user_profile_update($db, 7, ['password' => '  new password  ']);
profile_check('explicit password update keeps exact whitespace and rotates session', $changed['success'] === '1' && verify_password('  new password  ', $db->row['password'])['ok'] && !verify_password('new password', $db->row['password'])['ok'] && $db->revoked && hash('sha256', $changed['token']) === $db->tokenHash);
profile_check('short passwords and invalid email/phone input are rejected', isset(user_profile_changes(['password' => 'short'])['error']) && isset(user_profile_changes(['email' => 'invalid'])['error']) && isset(user_profile_changes(['phone' => str_repeat('1', 51)])['error']));
echo "All profile update checks passed.\n";
