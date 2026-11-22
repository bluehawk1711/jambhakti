"use client";

/**
 * Mobile drawer for the main navigation sidebar.
 *
 * The desktop rail (`SiteSidebar`) is `hidden` below md, so phones had no way
 * to reach Playlists/Popular/Settings from the header. This overlay hosts the
 * same `SidebarNav` — one source of truth for nav items — and is toggled by
 * the hamburger in `MobileHeader` (`useSiteUi.navOpen`).
 */

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { BrandMark } from "@/components/brand-mark";
import { SidebarNav } from "@/components/site/sidebar";
import { useAppDetails } from "@/lib/site/queries";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

export function MobileNavDrawer() {
  const open = useSiteUi((s) => s.navOpen);
  const closeNav = useSiteUi((s) => s.closeNav);
  const app = useAppDetails();

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            aria-label="Close navigation menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeNav}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden"
          />
          <motion.aside
            key="nav-drawer"
            aria-label="Main navigation"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "tween", duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 left-0 z-50 flex w-[264px] max-w-[82vw] flex-col border-r border-hairline bg-background px-4 pt-4 md:hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2.5">
                <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(140deg,#ff8c33,#ff6b00_55%,#c2410c)] text-white shadow-[0_6px_16px_-8px_rgba(255,107,0,0.6)]">
                  <BrandMark
                    logoUrl={app.data?.app_logo_url}
                    imgClassName="size-7 rounded-md object-contain"
                    fallbackClassName="size-5.5"
                  />
                  <span aria-hidden className="absolute inset-0 rounded-xl ring-1 ring-white/20" />
                </span>
                <span className="text-[15px] font-bold tracking-tight">
                  Jambh Bhakti
                </span>
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={closeNav}
                className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 ease-house hover:bg-elevated hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none"
              >
                <X className="size-4.5" />
              </button>
            </div>

            <div className="mt-3 flex min-h-0 flex-1 flex-col">
              <SidebarNav onNavigate={closeNav} />
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
