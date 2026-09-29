"use client";

import { ArrowUpDown, Eye, Download, Star } from "lucide-react";

import { AnimatedTooltip } from "@/components/ui/smoothui/animated-tooltip";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TopSong } from "@/lib/types";

/** Most-played songs, fed by the dashboard endpoint. */
export function TopSongs({ songs }: { songs: TopSong[] }) {
  if (songs.length === 0) {
    return (
      <p className="px-1 py-8 text-center text-sm text-muted-foreground">
        No songs yet — add the first one from the sidebar.
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>Song</TableHead>
          <TableHead className="hidden sm:table-cell">Stats</TableHead>
          <TableHead className="text-right">Views</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {songs.map((song, index) => (
          <TableRow key={song.id}>
            <TableCell className="text-muted-foreground tabular-nums">
              {index + 1}
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-3">
                {song.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={song.thumbnail}
                    alt=""
                    className="size-9 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <ArrowUpDown className="size-4" />
                  </div>
                )}
                <span className="line-clamp-1 font-medium">{song.title}</span>
              </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <div className="flex flex-wrap gap-2">
                <AnimatedTooltip content={`${song.downloads.toLocaleString()} downloads`}>
                  <Badge variant="outline" className="gap-1">
                    <Download className="size-3" />
                    {song.downloads.toLocaleString()}
                  </Badge>
                </AnimatedTooltip>
                <AnimatedTooltip content={`Average rating ${song.rating} / 5`}>
                  <Badge variant="outline" className="gap-1">
                    <Star className="size-3" />
                    {song.rating}
                  </Badge>
                </AnimatedTooltip>
              </div>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Eye className="size-3.5 text-muted-foreground" />
                {song.views.toLocaleString()}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
