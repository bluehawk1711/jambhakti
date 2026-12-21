"use client";

/**
 * Playlist detail — AuraBeats PlaylistDetailView port.
 *
 * Their layout: back link → glass hero (collage art left, eyebrow PLAYLIST /
 * title / meta / Play pill right) → glass track-list panel. The collage is
 * the first four song thumbnails (PlaylistArt parity), falling back to the
 * playlist cover, then a gradient tile.
 *
 * playlist_songs answers with ONE row wrapping songs_list, so the shared
 * usePlaylistSongs hook unwraps it. Play-all queues everything.
 */

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ListMusic, Pencil, Play, Trash2 } from "lucide-react";
import { Suspense, use, useState } from "react";
import { toast } from "sonner";

import { EmptyState, ErrorState } from "@/components/site/ab/states";
import { AdSlot } from "@/components/site/ad-slot";
import { OpenInAppButton } from "@/components/site/open-in-app-button";
import { PlaylistNameDialog } from "@/components/site/playlist-name-dialog";
import { SongList } from "@/components/site/song-list";
import { UserPlaylistTracks } from "@/components/site/user-playlist-tracks";
import {
  formatDurationLabel,
  toPlayableTrack,
  totalDuration,
} from "@/lib/site/mappers";
import { usePlaylistSongs } from "@/lib/site/queries";
import { useSitePlaylists } from "@/lib/site/store/useSitePlaylists";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { gradientFrom } from "@/components/site/ab/format";
import { cn } from "@/lib/utils";

/** PlaylistArt parity — 2×2 collage when we have four thumbs, else single. */
function PlaylistArt({
  arts,
  cover,
  name,
}: {
  arts: string[];
  cover?: string;
  name: string;
}) {
  const shown = arts.filter(Boolean).slice(0, 4);
  const single = shown[0] ?? cover;

  if (shown.length >= 4) {
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 overflow-hidden">
        {shown.map((src, index) => (
          <span key={`${src}-${index}`} className="relative block overflow-hidden">
            <Image
              src={src}
              alt=""
              fill
              sizes="(max-width: 640px) 80px, 88px"
              className="object-cover"
            />
          </span>
        ))}
      </div>
    );
  }
  if (single) {
    // The collage container is a plain sized div, so give the image a
    // positioned cell of its own before using fill.
    return (
      <span className="relative block h-full w-full">
        <Image
          src={single}
          alt={name}
          fill
          sizes="(max-width: 640px) 160px, 176px"
          className="object-cover"
        />
      </span>
    );
  }
  return (
    <div
      className="flex h-full w-full items-center justify-center"
      style={{ backgroundImage: gradientFrom(name) }}
    >
      <ListMusic className="h-10 w-10 text-white/85 drop-shadow" />
    </div>
  );
}

export default function PlaylistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // cacheComponents: awaiting dynamic params suspends — needs a boundary.
  return (
    <Suspense
      fallback={
        <div className="blur-panel h-56 w-full animate-pulse rounded-2xl" />
      }
    >
      <PlaylistContent params={params} />
    </Suspense>
  );
}

function PlaylistContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  // User-created playlists carry a "u-…" id (useSitePlaylists). One route
  // for every playlist — the branch picks a child component so hook order
  // never shifts between renders.
  if (id.startsWith("u-")) {
    return <UserPlaylistContent playlistId={id} />;
  }

  return <EditorialPlaylistContent pid={Number(id) || 0} />;
}

function EditorialPlaylistContent({ pid }: { pid: number }) {
  const userId = useSiteUser((s) => s.user?.userId);
  const play = useSitePlayer((s) => s.play);
  const playlist = usePlaylistSongs(pid, 1, userId);

  const detail = playlist.data?.detail;
  const songs = playlist.data?.songs ?? [];
  const name = detail?.playlist_name ?? "Playlist";
  const cover = detail?.playlist_image ?? "";
  const durationLabel = formatDurationLabel(totalDuration(songs));
  const arts = songs.map(
    (song) => song.mp3_thumbnail_b || song.mp3_thumbnail_s || "",
  );

  const handlePlayAll = () => {
    if (songs.length === 0) return;
    const queue = songs.map((song) => toPlayableTrack(song, { albumName: name }));
    play(queue[0], queue, 0);
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6 pb-4">
      {/* Back link — AuraBeats' "← Your library". */}
      <Link
        href="/library/playlists"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-ink3 transition-colors hover:text-accent focus-ring"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Your library
      </Link>

      {/* Glass hero — collage art + eyebrow/title/meta/Play pill. */}
      <header className="blur-panel flex flex-col gap-5 p-5 sm:flex-row sm:items-end">
        <div className="mx-auto aspect-square w-40 shrink-0 overflow-hidden rounded-2xl shadow-xl ring-1 ring-black/10 sm:mx-0 sm:w-44">
          <PlaylistArt arts={arts} cover={cover} name={name} />
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[10px] font-bold tracking-[0.2em] text-ink3 uppercase">
            Playlist
          </p>
          <h1 className="mt-1 truncate text-3xl font-black tracking-tight text-ink">
            {name}
          </h1>
          <p className="mt-1 text-xs text-ink3">
            {songs.length} song{songs.length === 1 ? "" : "s"}
            {durationLabel ? ` · ${durationLabel}` : ""}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={handlePlayAll}
              disabled={songs.length === 0}
              className={cn(
                "focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-background shadow-[0_14px_34px_-14px_var(--c-accent)] transition",
                "hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
              )}
            >
              <Play className="size-4 fill-current" /> Play all
            </button>
            <Link
              href="/library/playlists"
              className="focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.02] px-5 py-2.5 text-sm font-bold text-ink2 transition hover:border-accent hover:text-accent"
            >
              All playlists
            </Link>
            <OpenInAppButton path={`/playlist/${pid}`} />
          </div>
        </div>
      </header>

      {/* Glass track-list panel. */}
      {playlist.isError ? (
        <ErrorState
          title="This playlist didn't load"
          message="Check your connection and try again."
          onRetry={() => void playlist.refetch()}
        />
      ) : playlist.isLoading ? (
        <div className="blur-panel space-y-3 p-4" aria-busy>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <span className="size-10 animate-pulse rounded-lg bg-elev2" />
              <span className="flex-1 space-y-2">
                <span className="block h-3.5 w-1/3 animate-pulse rounded bg-elev2" />
                <span className="block h-3 w-1/4 animate-pulse rounded bg-elev2" />
              </span>
            </div>
          ))}
        </div>
      ) : songs.length > 0 ? (
        <div className="blur-panel p-1.5 sm:p-2">
          <SongList songs={songs} />
        </div>
      ) : (
        <EmptyState
          title="This playlist is empty"
          hint="Songs for this playlist are on their way."
        />
      )}

      <AdSlot variant="mobile" label="Sponsored" hint="Mobile feed slot." />
    </div>
  );
}

/** User-created playlist (useSitePlaylists) — same hero, local tracks. */
function UserPlaylistContent({ playlistId }: { playlistId: string }) {
  const router = useRouter();
  const playlist = useSitePlaylists((s) =>
    s.playlists.find((item) => item.id === playlistId),
  );
  const rename = useSitePlaylists((s) => s.rename);
  const remove = useSitePlaylists((s) => s.remove);
  const play = useSitePlayer((s) => s.play);
  const [renaming, setRenaming] = useState(false);

  if (!playlist) {
    return (
      <div className="mx-auto max-w-screen-2xl space-y-6 pb-4">
        <Link
          href="/library/playlists"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink3 transition-colors hover:text-accent focus-ring"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Your library
        </Link>
        <EmptyState
          title="Playlist not found"
          hint="It may have been deleted from your account."
        />
      </div>
    );
  }

  const tracks = playlist.tracks;
  const arts = tracks.map((track) => track.artwork || "");
  const seconds = tracks.reduce((sum, track) => sum + (track.duration || 0), 0);
  const durationLabel = seconds > 0 ? formatDurationLabel(seconds) : "";

  const handlePlayAll = () => {
    if (tracks.length === 0) return;
    play(tracks[0], tracks, 0);
  };

  const handleDelete = () => {
    remove(playlist.id);
    toast.info(`Deleted “${playlist.name}”`);
    router.push("/library/playlists");
  };

  return (
    <div className="mx-auto max-w-screen-2xl space-y-6 pb-4">
      <Link
        href="/library/playlists"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-ink3 transition-colors hover:text-accent focus-ring"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Your library
      </Link>

      <header className="blur-panel flex flex-col gap-5 p-5 sm:flex-row sm:items-end">
        <div className="mx-auto aspect-square w-40 shrink-0 overflow-hidden rounded-2xl shadow-xl ring-1 ring-black/10 sm:mx-0 sm:w-44">
          <PlaylistArt arts={arts} name={playlist.name} />
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-[10px] font-bold tracking-[0.2em] text-ink3 uppercase">
            Your playlist
          </p>
          <h1 className="mt-1 truncate text-3xl font-black tracking-tight text-ink">
            {playlist.name}
          </h1>
          <p className="mt-1 text-xs text-ink3">
            {tracks.length} song{tracks.length === 1 ? "" : "s"}
            {durationLabel ? ` · ${durationLabel}` : ""}
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              onClick={handlePlayAll}
              disabled={tracks.length === 0}
              className={cn(
                "focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-background shadow-[0_14px_34px_-14px_var(--c-accent)] transition",
                "hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
              )}
            >
              <Play className="size-4 fill-current" /> Play all
            </button>
            <button
              type="button"
              onClick={() => setRenaming(true)}
              className="focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.02] px-5 py-2.5 text-sm font-bold text-ink2 transition hover:border-accent hover:text-accent"
            >
              <Pencil className="size-3.5" /> Rename
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.02] px-5 py-2.5 text-sm font-bold text-ink2 transition hover:border-destructive hover:text-destructive"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
            <OpenInAppButton path={`/playlist/${playlist.id}`} />
          </div>
        </div>
      </header>

      {tracks.length > 0 ? (
        <div className="blur-panel p-1.5 sm:p-2">
          <UserPlaylistTracks playlistId={playlist.id} tracks={tracks} />
        </div>
      ) : (
        <EmptyState
          title="This playlist is empty"
          hint="Open any song's ⋯ menu and choose “Add to playlist” to fill it."
        />
      )}

      <PlaylistNameDialog
        open={renaming}
        title="Rename playlist"
        submitLabel="Save"
        initialName={playlist.name}
        onClose={() => setRenaming(false)}
        onSubmit={(name) => {
          rename(playlist.id, name);
          toast.success("Playlist renamed");
          setRenaming(false);
        }}
      />

      <AdSlot variant="mobile" label="Sponsored" hint="Mobile feed slot." />
    </div>
  );
}
