"use client";

/**
 * FavButton — the one heart every screen uses.
 *
 * Behaviour (report: "can't be liked from search / library / popular, no
 * loading state anywhere"):
 *  - auth-gated: guests open the sign-in modal instead of a dead click,
 *  - optimistic fill via useToggleFavourite (rollback + error toast on fail),
 *  - shows a spinner inside the button while the toggle is in flight,
 *  - string/number id agnostic (backend sometimes answers "id":"12").
 *
 * Styling stays with the caller: `className` is always applied and
 * `favedClassName` is appended while the song is liked.
 */

import { Heart, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  favouriteToast,
  useIsFavourite,
  useToggleFavourite,
} from "@/lib/site/queries";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

interface FavButtonProps {
  /** Song id — string ids from the API are normalised inside. */
  songId?: number;
  /** Always-on classes (size, resting colours, hover, focus ring). */
  className?: string;
  /** Appended while the song is liked (fill colour, forced opacity…). */
  favedClassName?: string;
  /** Extra classes for the icon/spinner itself. */
  iconClassName?: string;
  /** Set false where the host element already stops propagation. */
  stopPropagation?: boolean;
  /** Extra disabled state (e.g. no id resolved yet). */
  disabled?: boolean;
}

export function FavButton({
  songId,
  className,
  favedClassName,
  iconClassName,
  stopPropagation = true,
  disabled = false,
}: FavButtonProps) {
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const faved = useIsFavourite(songId);
  const toggle = useToggleFavourite();

  const id = Number(songId ?? 0);
  const ready = Number.isFinite(id) && id > 0 && !disabled;

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) event.stopPropagation();
    if (!ready) return;
    if (!user) {
      openAuth();
      return;
    }
    toggle.mutate(id, {
      onSuccess: (result) => {
        const { kind, message } = favouriteToast(result);
        toast[kind](message);
      },
    });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={faved ? "Remove from favourites" : "Add to favourites"}
      aria-pressed={faved}
      aria-busy={toggle.isPending || undefined}
      disabled={!ready}
      className={cn(
        "focus-ring flex size-8 shrink-0 items-center justify-center rounded-full transition-all duration-200 ease-house",
        "disabled:opacity-40",
        className,
        faved && favedClassName,
      )}
    >
      {toggle.isPending ? (
        <Loader2 className={cn("size-4 animate-spin", iconClassName)} />
      ) : (
        <Heart
          className={cn("size-4", faved && "fill-current", iconClassName)}
        />
      )}
    </button>
  );
}
