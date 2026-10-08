"use client";

/**
 * Top bar — SearchBar on the left, then cast/browse, notifications bell,
 * theme toggle and the circular avatar.
 */

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, Library, UserRound } from "lucide-react";

import { SearchBar } from "@/components/site/search-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

const ICON_BTN =
  "flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none";

export function SiteTopbar() {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);

  const initials = (user?.name || user?.email || "?").trim().charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 hidden h-16 shrink-0 items-center gap-3 border-b border-hairline bg-background/85 px-5 backdrop-blur md:flex">
      <SearchBar className="max-w-2xl" />

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          aria-label="Open library"
          className={ICON_BTN}
          onClick={() => router.push("/library")}
        >
          <Library className="size-4.5" />
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className={ICON_BTN}
          onClick={() =>
            toast.info("No new notifications", {
              description: "You are all caught up.",
            })
          }
        >
          <Bell className="size-4.5" />
        </button>

        <ThemeToggle className={ICON_BTN} />

        <button
          type="button"
          aria-label={user ? "Open profile" : "Sign in"}
          onClick={() => (user ? router.push("/profile") : openAuth())}
          className="flex size-9 items-center justify-center rounded-full bg-elevated text-sm font-bold text-foreground ring-1 ring-hairline transition-shadow duration-200 ease-house hover:ring-primary/50 focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
        >
          {user ? (
            <span>{initials}</span>
          ) : (
            <UserRound className="size-4.5 text-muted-foreground" />
          )}
        </button>
      </div>
    </header>
  );
}
