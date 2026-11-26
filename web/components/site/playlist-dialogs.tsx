"use client";

/**
 * Singleton playlist dialogs — mounted once in the site shell so any row
 * kebab, TrackMenu or sidebar button can open them via usePlaylistUi.
 *
 * - CreatePlaylistDialog: name → new empty playlist → jumps to its page.
 * - AddToPlaylistDialog: pick a playlist for the pending track(s), or spin
 *   up a new one with them inline (the "New playlist" row at the top).
 */

import Image from "next/image";
import { useEffect, useState } from "react";
import { ListMusic, Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Modal } from "@/components/site/ab/ui";
import { PlaylistNameDialog } from "@/components/site/playlist-name-dialog";
import { usePlaylistUi } from "@/lib/site/store/usePlaylistUi";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import {
  useSitePlaylists,
  playlistCover,
} from "@/lib/site/store/useSitePlaylists";
import { cn } from "@/lib/utils";

export function PlaylistUiHost() {
  const router = useRouter();
  const createOpen = usePlaylistUi((s) => s.createOpen);
  const closeCreate = usePlaylistUi((s) => s.closeCreate);
  const addToTracks = usePlaylistUi((s) => s.addToTracks);
  const closeAddTo = usePlaylistUi((s) => s.closeAddTo);
  const create = useSitePlaylists((s) => s.create);
  const addTracks = useSitePlaylists((s) => s.addTracks);
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);

  // Creation is account-backed. A signed-out visitor clicking “New playlist”
  // should get the sign-in sheet, not a dialog that can only fail on submit.
  useEffect(() => {
    if (user || (!createOpen && addToTracks === null)) return;
    usePlaylistUi.getState().closeCreate();
    usePlaylistUi.getState().closeAddTo();
    openAuth();
  }, [addToTracks, createOpen, openAuth, user]);

  const handleCreate = async (name: string) => {
    try {
      const id = await create(name);
      closeCreate();
      toast.success(`Playlist “${name}” created`);
      router.push(`/playlist/${id}`);
    } catch (error) {
      toast.error(
        `Couldn’t create playlist${error instanceof Error ? ` — ${error.message}` : ""}`,
      );
    }
  };

  const handleAddTo = async (playlistId: string, playlistName: string) => {
    if (!addToTracks) return;
    closeAddTo();
    try {
      const added = await addTracks(playlistId, addToTracks);
      if (added > 0) {
        toast.success(
          `Added ${added} song${added === 1 ? "" : "s"} to “${playlistName}”`,
        );
      } else {
        toast.info(`Already in “${playlistName}”`);
      }
    } catch (error) {
      toast.error(
        `Couldn’t add songs${error instanceof Error ? ` — ${error.message}` : ""}`,
      );
    }
  };

  const handleCreateWithTracks = async (name: string) => {
    if (!addToTracks) return;
    const count = addToTracks.length;
    closeAddTo();
    try {
      const id = await create(name, addToTracks);
      toast.success(
        `Created “${name}” with ${count} song${count === 1 ? "" : "s"}`,
      );
      router.push(`/playlist/${id}`);
    } catch (error) {
      toast.error(
        `Couldn’t create playlist${error instanceof Error ? ` — ${error.message}` : ""}`,
      );
    }
  };

  return (
    <>
      <PlaylistNameDialog
        open={createOpen}
        onClose={closeCreate}
        onSubmit={handleCreate}
      />
      <AddToPlaylistDialog
        open={addToTracks !== null}
        onClose={closeAddTo}
        onPick={handleAddTo}
        onCreateWithTracks={handleCreateWithTracks}
      />
    </>
  );
}

/* --------------------------- add to playlist ------------------------------ */

function AddToPlaylistDialog({
  open,
  onClose,
  onPick,
  onCreateWithTracks,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (playlistId: string, playlistName: string) => void;
  onCreateWithTracks: (name: string) => void;
}) {
  const playlists = useSitePlaylists((s) => s.playlists);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const close = () => {
    setCreating(false);
    setName("");
    onClose();
  };

  const submitNew = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onCreateWithTracks(name.trim());
    setCreating(false);
    setName("");
  };

  return (
    <Modal open={open} onClose={close} title="Add to playlist">
      <div className="max-h-[55vh] space-y-1 overflow-y-auto scroll-area">
        {creating ? (
          <form onSubmit={submitNew} className="flex items-center gap-2 pb-2">
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              placeholder="New playlist name"
              className="focus-ring min-w-0 flex-1 rounded-full border border-line bg-foreground/[0.03] px-4 py-2 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-ink3 focus:border-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              className="focus-ring shrink-0 rounded-full bg-accent px-4 py-2 text-xs font-bold text-background transition hover:brightness-110 active:scale-95 disabled:opacity-40"
            >
              Create
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="focus-ring mb-1 flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-2 py-2 text-left text-xs font-bold text-ink2 transition hover:border-accent hover:text-accent"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Plus className="size-4" />
            </span>
            New playlist
          </button>
        )}

        {playlists.length === 0 && !creating && (
          <p className="px-2 py-4 text-center text-xs text-ink3">
            No playlists yet — create one above.
          </p>
        )}

        {playlists.map((playlist) => (
          <button
            key={playlist.id}
            type="button"
            onClick={() => onPick(playlist.id, playlist.name)}
            className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-foreground/5"
          >
            {playlistCover(playlist) ? (
              <Image
                src={playlistCover(playlist)!}
                alt=""
                width={32}
                height={32}
                className="size-8 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink/10 text-ink3">
                <ListMusic className="size-4" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-ink">
                {playlist.name}
              </span>
              <span className="block text-[10px] text-ink3">
                {playlist.tracks.length} song
                {playlist.tracks.length === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/** Small pill button shared by the playlist detail hero actions. */
export function PlaylistActionButton({
  children,
  onClick,
  className,
  ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.02] px-4 py-2 text-xs font-bold text-ink2 transition hover:border-accent hover:text-accent active:scale-95",
        className,
      )}
    >
      {children}
    </button>
  );
}
