/**
 * Song id from a shared deep link that arrived while the user was signed out.
 * Kept in memory only: it is consumed once by the next successful sign-in.
 */
let pendingSongId: number | null = null;

export function setPendingSongId(songId: number): void {
  pendingSongId = songId;
}

export function takePendingSongId(): number | null {
  const songId = pendingSongId;
  pendingSongId = null;
  return songId;
}
