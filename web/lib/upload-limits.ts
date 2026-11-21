/**
 * Upload limits and the messages that go with them.
 *
 * The binding limit is the deployment, not this file. Vercel rejects request
 * bodies over 4.5 MB with a bare 413 before the app ever runs, and the PHP
 * backend has its own `upload_max_filesize`. We cap the client a little below
 * the platform limit so an admin gets "this file is 7.2 MB, the limit is 4 MB"
 * instead of "Unexpected response (HTTP 413)".
 */

/** Audio files: 4 MB — comfortably under Vercel's 4.5 MB request cap. */
export const MAX_AUDIO_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Cover images: 2 MB. */
export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
  }
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} bytes`;
}

/**
 * The message an admin sees when a file is too big.
 *
 * Returns null when the file fits, so callers can use it as a guard.
 */
export function fileSizeError(
  file: File,
  maxBytes: number = MAX_AUDIO_UPLOAD_BYTES,
  label = "file",
): string | null {
  if (file.size <= maxBytes) return null;
  return `“${file.name}” is ${formatBytes(file.size)} — the ${label} limit is ${formatBytes(maxBytes)}. Compress it (96–128 kbps is plenty for a bhajan) or host it elsewhere and paste the URL under “Hosted URL”.`;
}
