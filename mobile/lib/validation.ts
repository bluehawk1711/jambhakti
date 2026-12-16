/**
 * Shared form validation. One implementation for all screens — the auth
 * screens previously each hand-rolled regexes and English-only messages.
 * Returned strings are i18n keys; screens translate them with `t(key)`.
 */

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 8; // matches the backend's user_register/reset rule
export const MIN_NAME_LENGTH = 2;

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'validation.required';
  if (!EMAIL_REGEX.test(email)) return 'validation.email';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'validation.required';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `validation.passwordMin:${MIN_PASSWORD_LENGTH}`;
  }
  return null;
}

/** Existing accounts can have shorter legacy passwords; login only requires a value. */
export function validateLoginPassword(password: string): string | null {
  return password.length === 0 ? 'validation.required' : null;
}

export function validateName(name: string): string | null {
  if (!name.trim()) return 'validation.required';
  if (name.trim().length < MIN_NAME_LENGTH) {
    return `validation.nameMin:${MIN_NAME_LENGTH}`;
  }
  return null;
}

/**
 * Validators return i18n keys with `:value` suffixes for interpolated values
 * (e.g. `validation.passwordMin:6`). Split before calling `t()`.
 */
export function translateError(
  t: (key: string, fallback?: string, params?: Record<string, string | number>) => string,
  error: string
): string {
  const [key, param] = error.split(':');
  if (param === undefined) return t(key);
  const numeric = Number(param);
  return t(key, undefined, {
    count: Number.isNaN(numeric) ? param : numeric,
  });
}

/**
 * Heuristic password strength score (0–3): weak / fair / good / strong.
 * Rewards length plus character-class variety; no external deps.
 */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 {
  if (!password) return 0;
  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 10) score += 1;
  const classes =
    (/[a-z]/.test(password) ? 1 : 0) +
    (/[A-Z]/.test(password) ? 1 : 0) +
    (/[0-9]/.test(password) ? 1 : 0) +
    (/[^a-zA-Z0-9]/.test(password) ? 1 : 0);
  if (classes >= 2) score += 0;
  if (classes >= 3) score = Math.min(3, score + 1);
  if (classes >= 4 && password.length >= 8) score = 3;
  return Math.min(3, score) as 0 | 1 | 2 | 3;
}

export const STRENGTH_LABEL_KEYS = [
  'validation.passwordWeak',
  'validation.passwordFair',
  'validation.passwordGood',
  'validation.passwordStrong',
] as const;
