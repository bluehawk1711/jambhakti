"use client";

/**
 * Playlist name dialog — one glass Modal used for both "Create playlist"
 * (from the sidebar +, empty states) and "Rename playlist" (detail page /
 * row menus). Controlled via open + onSubmit, so callers own the state.
 */

import { useEffect, useState, type FormEvent } from "react";

import { Modal } from "@/components/site/ab/ui";

export function PlaylistNameDialog({
  open,
  onClose,
  onSubmit,
  title = "Create playlist",
  submitLabel = "Create",
  initialName = "",
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
  title?: string;
  submitLabel?: string;
  initialName?: string;
}) {
  const [name, setName] = useState(initialName);

  // Reset per open — the dialog stays mounted across invocations.
  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim());
  };

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="text-[10px] font-bold tracking-[0.16em] text-ink3 uppercase">
            Playlist name
          </span>
          <input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="e.g. Morning Prayers"
            className="focus-ring w-full rounded-full border border-line bg-foreground/[0.03] px-4 py-2.5 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-ink3 focus:border-accent focus:outline-none"
          />
        </label>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="focus-ring rounded-full px-4 py-2 text-xs font-bold text-ink3 transition-colors hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="focus-ring rounded-full bg-accent px-5 py-2 text-xs font-bold text-background shadow-[0_10px_24px_-12px_var(--c-accent)] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
