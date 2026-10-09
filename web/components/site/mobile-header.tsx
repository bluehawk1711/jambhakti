"use client";

/**
 * Phone top header — mirrors the RN app's HomeHeader (logo, search entry,
 * auth avatar). Only rendered below lg where the desktop topbar hides.
 */

import { useRouter } from "next/navigation";
import { Menu, Music2, Search, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export function MobileHeader() {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const openAuth = useSiteUi((s) => s.openAuth);
  const toggleNav = useSiteUi((s) => s.toggleNav);
  const navOpen = useSiteUi((s) => s.navOpen);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-hairline bg-background/85 px-3 backdrop-blur md:hidden">
      {/* Main sidebar toggle — the desktop rail is hidden below md, so the
          header carries the only way into it. */}
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0"
        aria-label="Open navigation menu"
        aria-expanded={navOpen}
        onClick={() => toggleNav()}
      >
        <Menu className="size-5" />
      </Button>

      <button
        type="button"
        className="flex min-w-0 items-center gap-2"
        onClick={() => router.push("/")}
        aria-label="Jambhakti home"
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Music2 className="size-4" />
        </span>
        <span className="truncate text-sm font-bold tracking-tight">
          Jambhakti
        </span>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label="Search"
          onClick={() => router.push("/search")}
        >
          <Search className="size-4.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          aria-label={user ? "Profile" : "Sign in"}
          onClick={() => (user ? router.push("/profile") : openAuth())}
        >
          <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UserRound className="size-3.5" />
          </span>
        </Button>
      </div>
    </header>
  );
}
