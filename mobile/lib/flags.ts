/**
 * Parse the boolean-ish encodings the PHP backend sends.
 *
 * `tbl_settings` columns are varchars written as 'true'/'false' by settings.php
 * and the admin panel, but the same fields also arrive as 1/'1'/0/'0'/booleans
 * depending on how the row was saved (legacy form, admin API, direct SQL).
 * Callers must never compare against the literal strings 'true'/'false'.
 *
 * @param fallback returned when the value is missing/empty/unknown.
 */
export function isEnabledFlag(value: unknown, fallback = false): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;

  const normalized = String(value).trim().toLowerCase();
  if (normalized === '') return fallback;

  switch (normalized) {
    case '1':
    case 'true':
    case 'yes':
    case 'on':
      return true;
    case '0':
    case 'false':
    case 'no':
    case 'off':
      return false;
    default:
      return fallback;
  }
}
