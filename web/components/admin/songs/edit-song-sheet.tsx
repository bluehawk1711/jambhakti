"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  EMPTY_SONG_FORM,
  SongForm,
  songToFormValues,
  type SongFormValues,
} from "@/components/admin/songs/song-form";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSongSave } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import type { Song } from "@/lib/types";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  fileSizeError,
} from "@/lib/upload-limits";

/**
 * Right-side Sheet editor for a song's metadata (+ optional file replace).
 * Creating new songs goes through the dedicated /songs/new page instead.
 */
export function EditSongSheet({
  song,
  open,
  onOpenChange,
}: {
  song: Song | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [values, setValues] = useState<SongFormValues>(EMPTY_SONG_FORM);
  const [audio, setAudio] = useState<File | null>(null);
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const save = useSongSave();

  useEffect(() => {
    if (song) {
      setValues(songToFormValues(song));
      setAudio(null);
      setThumbnail(null);
    }
  }, [song]);

  const patch = (p: Partial<SongFormValues>) => setValues((prev) => ({ ...prev, ...p }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!song) return;
    if (!values.mp3_title.trim()) {
      toast.error("Title is required");
      return;
    }
    if (!values.cat_id) {
      toast.error("Category is required");
      return;
    }
    // The picker refuses over-sized files, but a file picked before the limit
    // changed (or dropped from another window) still has to be caught here.
    if (audio) {
      const tooLarge = fileSizeError(audio);
      if (tooLarge) {
        toast.error(tooLarge);
        return;
      }
    }
    if (thumbnail) {
      const tooLarge = fileSizeError(thumbnail, MAX_IMAGE_UPLOAD_BYTES, "image");
      if (tooLarge) {
        toast.error(tooLarge);
        return;
      }
    }

    save.mutate(
      {
        id: song.id,
        fields: {
          mp3_title: values.mp3_title.trim(),
          cat_id: Number(values.cat_id),
          album_id: Number(values.album_id || 0),
          mp3_type: values.mp3_type,
          mp3_url: values.mp3_url,
          mp3_duration: values.mp3_duration,
          mp3_artist: values.mp3_artist,
          mp3_description: values.mp3_description,
          status: Number(values.status),
        },
        audio,
        thumbnail,
      },
      {
        onSuccess: () => {
          toast.success("Song updated");
          onOpenChange(false);
        },
        onError: (error) => {
          toast.error(error instanceof ApiError ? error.message : "Save failed");
        },
      },
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Edit song</SheetTitle>
          <SheetDescription>
            {song ? `#${song.id} · ${song.category_name || "no category"}` : ""}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-6 p-4">
          <SongForm
            value={values}
            onChange={patch}
            audio={audio}
            thumbnail={thumbnail}
            onAudioChange={setAudio}
            onThumbnailChange={setThumbnail}
            currentAudioFile={
              song && song.mp3_type === "local"
                ? song.mp3_url.split("/").pop() || undefined
                : undefined
            }
            currentThumbnailUrl={song?.thumbnail_thumb || song?.thumbnail || undefined}
          />
          <SheetFooter className="mt-auto gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
