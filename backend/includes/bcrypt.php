<?php
/**
 * Password hashing utilities — hybrid MD5→bcrypt migration.
 *
 * NEW users:    bcrypt from day one.
 * EXISTING users: verified against legacy MD5; upgraded on first login.
 * bcrypt check is always attempted first; MD5 is fallback.
 */

/**
 * Check if a stored hash is bcrypt format.
 */
function is_bcrypt_hash(string $stored): bool {
    return preg_match('/^\$2[aby]\$\d{2}\$[\.\/A-Za-z0-9]{53}$/', $stored) === 1;
}

/**
 * Hash a password for new storage (bcrypt).
 */
function hash_password(string $plain): string {
    return password_hash($plain, PASSWORD_BCRYPT);
}

/**
 * Verify a password against a stored hash.
 *
 * Returns:
 *   ['ok' => true,  'needs_upgrade' => true/false, 'upgraded_hash' => '...']
 *   ['ok' => false, 'needs_upgrade' => false]
 */
function verify_password(string $plain, string $stored): array {
    $stored = trim($stored);

    // Already bcrypt — verify normally
    if (is_bcrypt_hash($stored)) {
        if (password_verify($plain, $stored)) {
            return ['ok' => true, 'needs_upgrade' => false, 'upgraded_hash' => ''];
        }
        return ['ok' => false, 'needs_upgrade' => false, 'upgraded_hash' => ''];
    }

    // Legacy MD5 (32 hex chars)
    $normalized = strtolower($stored);
    if (preg_match('/^[0-9a-f]{32}$/', $normalized)) {
        if (md5($plain) === $normalized) {
            // Correct legacy password — produce bcrypt replacement
            $upgraded = hash_password($plain);
            return ['ok' => true, 'needs_upgrade' => true, 'upgraded_hash' => $upgraded];
        }
        return ['ok' => false, 'needs_upgrade' => false, 'upgraded_hash' => ''];
    }

    // Unknown format (social-login garbage) — never matches
    return ['ok' => false, 'needs_upgrade' => false, 'upgraded_hash' => ''];
}
