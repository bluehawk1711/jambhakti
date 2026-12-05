"use client";

/**
 * Music site chrome — floating sidebar + content panel + phone header/tabs,
 * global player pill, singleton audio engine, auth modal.
 *
 * AuraBeats layout (their src/App.tsx): the whole app is a viewport-locked
 * frame — `h-dvh` row with p-0/sm:p-3/md:p-5 padding, a floating glass
 * sidebar on the left and a rounded glass content panel on the right. The
 * panel's <main> is the scroller (document never scrolls), so the aurora
 * background stays fixed and route changes reset the panel, not the window.
 *
 * Three chrome modes (spec: legal pages render standalone, the player is
 * full screen):
 *  - "app"        → sidebar + header + tabs + player pill (default)
 *  - "standalone" → no sidebar/header/tabs for /terms & /privacy; the player
 *                   pill stays so playback keeps its controls
 *  - "fullscreen" → /player only: the page owns the whole viewport
 *
 * The shell owns cross-route state only; pages render content.
 */

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { motion } from "motion/react";

import { useSyncFavourites } from "@/lib/site/queries";
import { useSitePlayer } from "@/lib/site/store/useSitePlayer";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

import { AudioEngine } from "@/components/site/audio-engine";
import { AuthModal } from "@/components/site/auth-modal";
import { MobileHeader } from "@/components/site/mobile-header";
import { MobileNavDrawer } from "@/components/site/mobile-nav-drawer";
import { MobileTabBar } from "@/components/site/mobile-tab-bar";
import { PlayerBar } from "@/components/site/player-bar";
import { PlaylistUiHost } from "@/components/site/playlist-dialogs";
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

function ShellBody({
  children,
  mode,
  pathname,
  footer,
}: {
  children: React.ReactNode;
  mode: ChromeMode;
  /** Active path from ShellRouter (a plain prop so the fallback stays static). */
  pathname?: string;
  /**
   * Footer slot from the (server) site layout. It must arrive as a slot, not
   * as an import here: importing a server component into this client module
   * made the whole shell resolve client-side only, which removed the page
   * (and its H1) from the server HTML.
   */
  footer?: React.ReactNode;
}) {
  // Keeps the favourite index warm so every heart renders filled — the
  // player bar and full player are outside any favourites page.
  const userId = useSiteUser((s) => s.user?.userId);
  useSyncFavourites(userId);

  // Reserve the pill's slot in the scroll area only while something plays.
  const hasTrack = useSitePlayer((s) => Boolean(s.queue[s.index]));

  // The panel <main> is the scroller (AuraBeats ab-scroll parity) — Next
  // only resets the window on navigation, so scroll the panel back manually.
  useEffect(() => {
    document.getElementById("site-scroll")?.scrollTo({ top: 0 });
  }, [pathname]);

  // AudioEngine + AuthModal render ONCE above the chrome-mode branches.
  // Previously each branch mounted its own <AudioEngine />, so every
  // app ↔ standalone ↔ fullscreen switch (e.g. opening /player) remounted
  // the <audio> element mid-track and restarted playback from zero.
  return (
    <>
      <AudioEngine />
      <AuthModal />
      {/* Create / add-to-playlist dialogs — one host for the whole site. */}
      <PlaylistUiHost />

      {/* Bypass block for keyboard users — the sidebar repeats on every page. */}
      <a
        href="#site-scroll"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to content
      </a>

      {mode === "fullscreen" && (
        <div className="min-h-svh bg-background">
          <main id="site-scroll">{children}</main>
        </div>
      )}

      {mode === "standalone" && (
        <div className="min-h-svh bg-background">
          <main id="site-scroll" className={hasTrack ? "pb-28" : undefined}>
            {children}
            {footer ? <div className="px-5 sm:px-8">{footer}</div> : null}
          </main>
          {/* Player pill without the tab-bar offset (tabs are hidden here). */}
          <PlayerBar aboveTabBar={false} />
        </div>
      )}

      {mode === "app" && (
        <div className="relative z-0 flex h-dvh w-full gap-4 overflow-hidden p-0 sm:p-3 md:p-5">
          <SiteSidebar />

          <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-[2rem] border border-line bg-elev/80 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl">
            <MobileHeader pathname={pathname} />
            <SiteTopbar pathname={pathname} />

            <main
              id="site-scroll"
              className={cn(
                "scroll-area min-h-0 flex-1 overflow-y-auto px-4 pt-4 transition-[padding] duration-300 sm:px-8",
                hasTrack
                  ? "pb-[calc(env(safe-area-inset-bottom)+12rem)] md:pb-[calc(env(safe-area-inset-bottom)+9rem)]"
                  : "pb-[calc(env(safe-area-inset-bottom)+6.5rem)] md:pb-10",
              )}
            >
              {/* key = per-route fade-in (subtle motion), max width shared
                  by every view */}
              <motion.div
                key={pathname ?? "shell"}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto w-full max-w-[1600px] pb-8"
              >
                {children}
              </motion.div>
              {footer}
            </main>
          </div>

          {/* Floating player pill + phone chrome (audio/auth are hoisted). */}
          <PlayerBar />
          <MobileTabBar />
          <MobileNavDrawer />
        </div>
      )}
    </>
  );
}

/** Active-path reader — suspended so dynamic routes can prerender. */
function ShellRouter({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <ShellBody mode={chromeMode(pathname)} pathname={pathname} footer={footer}>
      {children}
    </ShellBody>
  );
}

export function SiteShell({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  // The fallback must stay EMPTY. Rendering the chrome (or the page) here put a
  // second copy of the whole layout in the streamed HTML — two <main>
  // landmarks, two <h1> per page and every link twice — because React keeps
  // the fallback markup next to the resolved tree. A blank placeholder keeps
  // exactly one copy of the page in the document; the resolved shell streams
  // in with the request.
  return (
    <Suspense fallback={<div className="h-dvh bg-background" aria-hidden />}>
      <ShellRouter footer={footer}>{children}</ShellRouter>
    </Suspense>
  );
}
