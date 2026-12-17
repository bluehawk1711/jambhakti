<?php
/** CLI regression checks for device registration schema and delivery filtering. */
require_once __DIR__ . '/../includes/push_service.php';

function push_check(string $label, bool $condition): void
{
    if (!$condition) throw new RuntimeException('FAIL: ' . $label);
    echo 'PASS: ' . $label . PHP_EOL;
}

class PushTestResult
{
    public $num_rows;
    private $rows;
    public function __construct(array $rows)
    {
        $this->rows = $rows;
        $this->num_rows = count($rows);
    }
    public function fetch_assoc() { return array_shift($this->rows); }
}

class PushTestDatabase
{
    public $mode;
    public $queries = [];
    public $devices = [];
    public $sessionHashes = [];
    public function __construct(string $mode) { $this->mode = $mode; }
    public function query(string $sql)
    {
        $this->queries[] = $sql;
        if (strpos($sql, 'CREATE TABLE') === 0) return $this->mode !== 'unavailable';
        if (strpos($sql, 'SHOW COLUMNS') === 0) {
            return new PushTestResult(strpos($sql, "'player_id'") !== false && $this->mode === 'legacy' ? [['Field' => 'player_id']] : []);
        }
        if (strpos($sql, 'ALTER TABLE') === 0) return $this->mode === 'legacy';
        if (strpos($sql, 'SHOW TABLES') === 0) return new PushTestResult([['table' => 'tbl_user_tokens']]);
        if (strpos($sql, 'SELECT token, platform') === 0) {
            push_check('delivery excludes tokens matching session hashes on either platform', strpos($sql, 's.token_hash = SHA2(tbl_push_tokens.token, 256)') !== false);
            return new PushTestResult(array_values(array_filter($this->devices, function ($device) {
                return !in_array(hash('sha256', $device['token']), $this->sessionHashes, true);
            })));
        }
        return false;
    }
}

foreach (['unavailable', 'unknown-schema'] as $mode) {
    $failed = false;
    try { push_ensure_device_table(new PushTestDatabase($mode)); }
    catch (RuntimeException $error) { $failed = true; }
    push_check($mode . ' reports a schema failure instead of zero registered devices', $failed);
}

$db = new PushTestDatabase('legacy');
push_ensure_device_table($db);
push_check('legacy player_id is renamed to token', count(array_filter($db->queries, function ($sql) { return strpos($sql, 'CHANGE COLUMN player_id token') !== false; })) === 1);
push_check('schema upgrade preserves existing device rows', !preg_match('/TRUNCATE|DELETE FROM/i', implode("\n", $db->queries)));

$fcm = 'native-fcm-token:example';
$apns = str_repeat('b', 64);
$session = str_repeat('a', 64);
$db->sessionHashes = [hash('sha256', $session)];
$db->devices = [
    ['token' => $fcm, 'platform' => 'android'],
    ['token' => $apns, 'platform' => 'ios'],
    ['token' => $session, 'platform' => 'android'],
    ['token' => $session, 'platform' => 'ios'],
    ['token' => '11111111-2222-3333-4444-555555555555', 'platform' => 'android'],
    ['token' => 'ExponentPushToken[obsolete]', 'platform' => 'android'],
    ['token' => '', 'platform' => 'ios'],
    ['token' => 'unknown', 'platform' => 'web'],
];
$rows = push_token_rows($db);
push_check('only native Android and APNs tokens are delivered', $rows === [
    ['token' => $fcm, 'platform' => 'android'],
    ['token' => $apns, 'platform' => 'ios'],
]);
echo "All push device checks passed.\n";
