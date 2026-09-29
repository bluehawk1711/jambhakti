/**
 * Song-upload draft persistence (localStorage).
 *
 * Autosaves form fields (debounced) so a refresh/crash never loses work;
 * binary picks (audio/cover) cannot be persisted — the UI tells the user to
 * re-attach them after a restore.
 */

export const SONG_DRAFT_KEY = "jambhakti_song_draft";
export const SONG_DRAFT_AT_KEY = "jambhakti_song_draft_at";

/** Draft mirrors the string-typed form values (files are never persisted). */
export interface SongDraft {
  mp3_title?: string;
  cat_id?: string;
  album_id?: string;
  mp3_type?: string;
  mp3_url?: string;
  mp3_duration?: string;
  mp3_artist?: string;
  mp3_description?: string;
  status?: string;
}

export function saveSongDraft(draft: SongDraft): void {
  try {
    localStorage.setItem(SONG_DRAFT_KEY, JSON.stringify(draft));
    localStorage.setItem(SONG_DRAFT_AT_KEY, String(Date.now()));
  } catch {
    // storage full / private mode — draft simply won't persist
  }
}

export function loadSongDraft(): { draft: SongDraft; savedAt: number } | null {
  try {
    const raw = localStorage.getItem(SONG_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as SongDraft;
    if (!draft || typeof draft !== "object" || !draft.mp3_title) return null;
    const savedAt = Number(localStorage.getItem(SONG_DRAFT_AT_KEY) ?? 0);
    return { draft, savedAt };
  } catch {
    return null;
  }
}

export function clearSongDraft(): void {
  try {
    localStorage.removeItem(SONG_DRAFT_KEY);
    localStorage.removeItem(SONG_DRAFT_AT_KEY);
  } catch {
    // ignore
  }
}

export function formatDraftTime(ts: number): string {
  if (!ts) return "";
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
