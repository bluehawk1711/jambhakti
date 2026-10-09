"use client";

/**
 * Music site chrome — desktop sidebar + topbar, phone header + bottom tabs,
 * global player bar, singleton audio engine, auth modal.
 *
 * Three chrome modes (spec: legal pages render standalone, the player is
 * full screen):
 *  - "app"        → sidebar + topbar + tabs + player bar (default)
 *  - "standalone" → no sidebar/header/tabs for /terms & /privacy; the player
 *                   bar stays so playback keeps its controls
 *  - "fullscreen" → /player only: the page owns the whole viewport
 *
 * Onboarding overlay and the old ad-heavy rail were removed with the
 * redesign. The shell owns cross-route state only; pages render content.
 */

import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { useSyncFavourites } from "@/lib/site/queries";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

import { AudioEngine } from "@/components/site/audio-engine";
import { AuthModal } from "@/components/site/auth-modal";
import { MobileHeader } from "@/components/site/mobile-header";
import { MobileNavDrawer } from "@/components/site/mobile-nav-drawer";
import { MobileTabBar } from "@/components/site/mobile-tab-bar";
import { PlayerBar } from "@/components/site/player-bar";
import { SiteSidebar } from "@/components/site/sidebar";
import { SiteTopbar } from "@/components/site/topbar";

/** No sidebar, no header, no tabs — big heading + back button in the page. */
const STANDALONE_PATHS = ["/terms", "/privacy"];
/** The player owns the entire screen (queue lives in its own sidebar). */
const FULLSCREEN_PATHS = ["/player"];

type ChromeMode = "app" | "standalone" | "fullscreen";

function chromeMode(pathname: string): ChromeMode {
  if (FULLSCREEN_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return "fullscreen";
  }
  if (STANDALONE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return "standalone";
  }
  return "app";
}

function ShellBody({ children, mode }: { children: React.ReactNode; mode: ChromeMode }) {
  // Keeps the favourite index warm so every heart renders filled — the
  // player bar and full player are outside any favourites page.
  const userId = useSiteUser((s) => s.user?.userId);
  useSyncFavourites(userId);

  if (mode === "fullscreen") {
    return (
      <div className="min-h-svh bg-background">
        <main>{children}</main>
        <AudioEngine />
        <AuthModal />
      </div>
    );
  }

  if (mode === "standalone") {
    return (
      <div className="min-h-svh bg-background">
        <main className="pb-28">{children}</main>
        <AudioEngine />
        {/* Player bar without the tab-bar offset (tabs are hidden here). */}
        <PlayerBar aboveTabBar={false} />
        <AuthModal />
      </div>
    );
  }

  return (
    <div className="flex min-h-svh bg-background">
      <SiteSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <SiteTopbar />

        <main className="flex-1 px-4 pt-5 pb-44 sm:px-5 md:pb-32 lg:px-6">
          {children}
        </main>
      </div>

      {/* Audio element, docked player, auth gate — global singletons. */}
      <AudioEngine />
      <PlayerBar />
      <MobileTabBar />
      <MobileNavDrawer />
      <AuthModal />
    </div>
  );
}

/** Active-path reader — suspended so dynamic routes can prerender. */
function ShellRouter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <ShellBody mode={chromeMode(pathname)}>{children}</ShellBody>;
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellBody mode="app">{children}</ShellBody>}>
      <ShellRouter>{children}</ShellRouter>
    </Suspense>
  );
}
