"use client";

/**
 * PlaylistRow — 40px row for the home playlist list.
 *
 * Fetches its own track list (react-query, 30s stale) so the row can show a
 * real "N tracks · duration" meta line and queue the playlist on play.
 */

import { toast } from "sonner";

import { ListRow, RowKebab, RowPlayButton, type KebabAction } from "@/components/site/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDurationLabel, toPlayableTrack, totalDuration } from "@/lib/site/mappers";
import { usePlaylistSongs } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import type { ApiPlaylist } from "@/lib/site/types";

export function PlaylistRow({ playlist }: { playlist: ApiPlaylist }) {
  const userId = useSiteUser((s) => s.user?.userId);
  const detail = usePlaylistSongs(playlist.pid, 1, userId);
  const play = useSitePlayer((s) => s.play);
  const isPlaying = useSitePlayer((s) => s.isPlaying);
  const currentId = useSitePlayer((s) => s.queue[s.index]?.id ?? 0);

  const songs = detail.data?.songs ?? [];
  const duration = formatDurationLabel(totalDuration(songs));
  const meta = detail.isLoading
    ? "Loading…"
    : [songs.length > 0 ? `${songs.length} tracks` : null, duration || null]
        .filter(Boolean)
        .join(" · ") || "Empty playlist";

  const isCurrent = songs.some((song) => song.id === currentId);

  const handlePlay = () => {
    if (songs.length === 0) {
      toast.info("Empty playlist", {
        description: "Add songs to this playlist in the mobile app first.",
      });
      return;
    }
    const queue = songs.map((song) =>
      toPlayableTrack(song, { albumName: playlist.playlist_name }),
    );
    play(queue[0], queue, 0);
  };

  const actions: KebabAction[] = [
    { label: "Play now", onSelect: handlePlay },
    {
      label: "Copy link",
      onSelect: () => {
        void navigator.clipboard
          ?.writeText(`${window.location.origin}/playlist/${playlist.pid}`)
          .then(() => toast.success("Link copied"))
          .catch(() => toast.error("Could not copy the link"));
      },
    },
  ];

  if (detail.isLoading) {
    return (
      <div className="flex h-14 items-center gap-3 rounded-xl px-2" aria-busy>
        <Skeleton className="size-10 rounded-lg" />
        <span className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3 w-1/4" />
        </span>
      </div>
    );
  }

  return (
    <ListRow
      title={playlist.playlist_name}
      subtitle="Playlist"
      meta={meta}
      image={playlist.playlist_image || playlist.playlist_image_thumb}
      href={`/playlist/${playlist.pid}`}
      onPlay={handlePlay}
      playing={isCurrent && isPlaying}
      isCurrent={isCurrent}
      right={
        <>
          <RowPlayButton
            playing={isCurrent && isPlaying}
            label={playlist.playlist_name}
            onClick={handlePlay}
          />
          <RowKebab label={playlist.playlist_name} actions={actions} />
        </>
      }
    />
  );
}
