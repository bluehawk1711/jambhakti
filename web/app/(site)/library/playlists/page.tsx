"use client";

/**
 * Playlists directory — user-created playlists (localStorage) lead, the
 * admin-curated grid follows via the shared ListPage + MediaCard.
 */

import { useState } from "react";
import { ListMusic, Plus } from "lucide-react";

import { MediaCard } from "@/components/site/media-card";
import { CardGrid, ListPage } from "@/components/site/list-page";
import { playlistToCard } from "@/lib/site/mappers";
import { usePlaylists } from "@/lib/site/queries";
import { usePlaylistUi } from "@/lib/site/store/usePlaylistUi";
import {
  useSitePlaylists,
  playlistCover,
} from "@/lib/site/store/useSitePlaylists";

export default function PlaylistsPage() {
  const [page, setPage] = useState(1);
  const playlists = usePlaylists(page);
  const userPlaylists = useSitePlaylists((s) => s.playlists);
  const openCreate = usePlaylistUi((s) => s.openCreate);

  const total = Number(playlists.data?.total ?? 0);
  const items = playlists.data?.items ?? [];

  return (
    <ListPage
      title="All Playlists"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={playlists.isLoading}
      error={playlists.isError}
      onRetry={() => void playlists.refetch()}
      errorTitle="Playlists didn't load"
      emptyTitle="No playlists yet"
      emptyHint="Create your first playlist, or play one of the curated mixes."
    >
      {/* User-created playlists — the web twin of the app's local lists. */}
      <section className="mb-8 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black tracking-tight text-ink">
            Your playlists
            <span className="ml-2 text-xs font-semibold text-ink3">
              {userPlaylists.length}
            </span>
          </h2>
          <button
            type="button"
            onClick={openCreate}
            className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-bold text-background shadow-[0_10px_24px_-12px_var(--c-accent)] transition hover:brightness-110 active:scale-95"
          >
            <Plus className="size-3.5" /> New playlist
          </button>
        </div>

        {userPlaylists.length === 0 ? (
          <button
            type="button"
            onClick={openCreate}
            className="focus-ring flex w-full items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-5 text-left text-sm text-ink3 transition hover:border-accent hover:text-accent"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <ListMusic className="size-5" />
            </span>
            Create your first playlist — it stays on this device, just like in
            the app.
          </button>
        ) : (
          <CardGrid>
            {userPlaylists.map((playlist) => (
              <MediaCard
                key={playlist.id}
                card={{
                  id: 0,
                  title: playlist.name,
                  subtitle: `${playlist.tracks.length} song${playlist.tracks.length === 1 ? "" : "s"}`,
                  image: playlistCover(playlist),
                }}
                href={`/playlist/${playlist.id}`}
                fluid
              />
            ))}
          </CardGrid>
        )}
      </section>

      <h2 className="mb-3 text-sm font-black tracking-tight text-ink">
        Jambh Bhakti picks
      </h2>
      <CardGrid>
        {items.map((playlist) => (
          <MediaCard
            key={playlist.pid}
            card={playlistToCard(playlist)}
            href={`/playlist/${playlist.pid}`}
            fluid
          />
        ))}
      </CardGrid>
    </ListPage>
  );
}
