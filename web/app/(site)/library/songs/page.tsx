"use client";

/** All songs directory — shared ListPage + SongList rows. */

import { useState } from "react";

import { ListPage } from "@/components/site/list-page";
import { SongList } from "@/components/site/song-list";
import { useAllSongs } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

export default function SongsPage() {
  const userId = useSiteUser((s) => s.user?.userId);
  const [page, setPage] = useState(1);
  const songs = useAllSongs(page, userId);

  const total = Number(songs.data?.total ?? 0);
  const items = songs.data?.items ?? [];

  return (
    <ListPage
      title="Songs"
      total={total}
      page={page}
      totalPages={Math.max(1, Math.ceil(total / 10))}
      onPageChange={setPage}
      loading={songs.isLoading}
      emptyTitle="No songs yet"
      emptyHint="Tracks uploaded in the admin panel appear here."
    >
      <SongList songs={items} />
    </ListPage>
  );
}
