<?php
/** Partial app-user profile updates. Authentication is enforced by checkSignSalt. */

function user_profile_changes(array $input): array
{
    $values = [];
    foreach (['name', 'email', 'phone'] as $field) {
        if (!array_key_exists($field, $input)) continue;
        if (!is_string($input[$field])) return ['error' => 'Invalid ' . $field . '.'];
        $value = trim(str_replace("\0", '', strip_tags($input[$field])));
        if ($field === 'name' && ($value === '' || strlen($value) > 150)) {
            return ['error' => 'Name is required and must be no more than 150 characters.'];
        }
        if ($field === 'email' && (strlen($value) > 100 || !filter_var($value, FILTER_VALIDATE_EMAIL))) {
            return ['error' => 'Enter a valid email address.'];
        }
        if ($field === 'phone' && strlen($value) > 50) {
            return ['error' => 'Phone number must be no more than 50 characters.'];
        }
        $values[$field] = $value;
    }

    $password = '';
    if (array_key_exists('password', $input)) {
        if (!is_string($input['password'])) return ['error' => 'Invalid password.'];
        // Passwords are exact input: spaces are not normalization characters.
        $password = $input['password'];
        if ($password !== '' && (strlen($password) < 8 || strlen($password) > 200)) {
            return ['error' => 'Password must be between 8 and 200 characters.'];
        }
    }
    return ['values' => $values, 'password' => $password];
}

function user_profile_row($mysqli, int $userId, bool $lock = false): ?array
{
    $statement = $mysqli->prepare('SELECT * FROM tbl_users WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''));
    if (!$statement) throw new RuntimeException('Could not prepare profile lookup.');
    $statement->bind_param('i', $userId);
    if (!$statement->execute()) throw new RuntimeException('Could not read profile.');
    $row = $statement->get_result()->fetch_assoc();
    $statement->close();
    return $row ?: null;
}

function user_profile_payload(array $row): array
{
    return [
        'user_id' => (string)$row['id'],
        'name' => (string)$row['name'],
        'email' => (string)($row['email'] ?? ''),
        'phone' => (string)($row['phone'] ?? ''),
        'avatar_url' => (string)($row['avatar_url'] ?? ''),
    ];
}

function user_profile_update($mysqli, int $userId, array $input): array
{
    $changes = user_profile_changes($input);
    if (isset($changes['error'])) return ['success' => '0', 'msg' => $changes['error']];
    if ($userId <= 0) return ['success' => '0', 'msg' => 'Sign in to update your profile.'];
    $passwordChanged = $changes['password'] !== '';
    $transaction = false;
    try {
        // DDL must happen before the transaction: MySQL CREATE implicitly commits.
        if ($passwordChanged && !user_auth_ensure_table($mysqli)) {
            throw new RuntimeException('Could not prepare password session storage.');
        }
        if (!$mysqli->begin_transaction()) throw new RuntimeException('Could not start profile update.');
        $transaction = true;
        $row = user_profile_row($mysqli, $userId, true);
        if (!$row || (int)$row['status'] !== 1) {
            $mysqli->rollback();
            return ['success' => '0', 'msg' => 'Your account is unavailable. Please sign in again.'];
        }
        $values = $changes['values'];
        if (isset($values['email']) && strcasecmp($values['email'], (string)$row['email']) !== 0) {
            $check = $mysqli->prepare('SELECT id FROM tbl_users WHERE email = ? AND id <> ? LIMIT 1');
            if (!$check) throw new RuntimeException('Could not check email availability.');
            $check->bind_param('si', $values['email'], $userId);
            if (!$check->execute()) throw new RuntimeException('Could not check email availability.');
            $duplicate = $check->get_result()->fetch_assoc();
            $check->close();
            if ($duplicate) {
                $mysqli->rollback();
                return ['success' => '0', 'msg' => 'This email address is already registered to another account.'];
            }
        }
        if ($passwordChanged) $values['password'] = hash_password($changes['password']);
        if ($values) {
            $assignments = array_map(function ($field) { return '`' . $field . '` = ?'; }, array_keys($values));
            $statement = $mysqli->prepare('UPDATE tbl_users SET ' . implode(', ', $assignments) . ' WHERE id = ?');
            if (!$statement) throw new RuntimeException('Could not prepare profile write.');
            $parameters = array_values($values);
            $parameters[] = $userId;
            $statement->bind_param(str_repeat('s', count($values)) . 'i', ...$parameters);
            if (!$statement->execute()) throw new RuntimeException('Could not save profile.');
            $statement->close();
        }

        $freshToken = '';
        if ($passwordChanged) {
            // Rotate sessions atomically with the password. A failed token write
            // must roll back the password rather than silently signing users out.
            $revoke = $mysqli->prepare('UPDATE tbl_user_tokens SET revoked = 1 WHERE user_id = ? AND revoked = 0');
            if (!$revoke) throw new RuntimeException('Could not revoke old profile sessions.');
            $revoke->bind_param('i', $userId);
            if (!$revoke->execute()) throw new RuntimeException('Could not revoke old profile sessions.');
            $revoke->close();
            $freshToken = bin2hex(random_bytes(32));
            $hash = hash('sha256', $freshToken);
            $now = time();
            $expires = $now + USER_TOKEN_TTL;
            $session = $mysqli->prepare('INSERT INTO tbl_user_tokens (user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)');
            if (!$session) throw new RuntimeException('Could not prepare replacement profile session.');
            $session->bind_param('isii', $userId, $hash, $now, $expires);
            if (!$session->execute()) throw new RuntimeException('Could not save replacement profile session.');
            $session->close();
        }
        $saved = user_profile_row($mysqli, $userId);
        if (!$saved || !$mysqli->commit()) throw new RuntimeException('Could not finish profile update.');
        $response = user_profile_payload($saved) + ['success' => '1', 'msg' => 'Profile updated successfully.', 'password_changed' => $passwordChanged];
        if ($freshToken !== '') {
            $response['token'] = $freshToken;
            $response['auth_id'] = $freshToken;
        }
        return $response;
    } catch (Throwable $error) {
        if ($transaction) $mysqli->rollback();
        error_log('[jambhakti] profile update failed: ' . $error->getMessage());
        return ['success' => '0', 'msg' => 'Could not save your profile. Please try again.'];
    }
}
