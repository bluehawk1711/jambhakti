"use client";

import { ExternalLink, Music2, Smartphone } from "lucide-react";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

import {
  androidIntentForPath,
  customAppUriForPath,
  GOOGLE_PLAY_URL,
  safeContentPath,
  SITE_ORIGIN,
} from "@/lib/site/app-links";

function HandoffContent() {
  const searchParams = useSearchParams();
  const path = safeContentPath(searchParams.get("path") ?? "/");
  const fallback = new URL(path ?? "/", SITE_ORIGIN).toString();
  const appHref = path ? customAppUriForPath(path) : "jambhbhakti://";

  useEffect(() => {
    if (!path) {
      window.location.replace(`${SITE_ORIGIN}/`);
      return;
    }

    const userAgent = navigator.userAgent.toLowerCase();
    const isAndroid = userAgent.includes("android");
    const isAppleMobile = /iphone|ipad|ipod/.test(userAgent);
    if (!isAndroid && !isAppleMobile) {
      window.location.replace(fallback);
      return;
    }

    const fallbackTimer = setTimeout(() => window.location.replace(fallback), 1400);
    let leftPageForApp = false;
    const clearFallback = () => clearTimeout(fallbackTimer);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        leftPageForApp = true;
        clearFallback();
      } else if (leftPageForApp) {
        window.location.replace(fallback);
      }
    };
    const onPageShow = () => {
      if (leftPageForApp) window.location.replace(fallback);
    };
    const onPageHide = () => {
      leftPageForApp = true;
      clearFallback();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    try {
      window.location.assign(
        isAndroid ? androidIntentForPath(path) : customAppUriForPath(path),
      );
    } catch {
      // In-app browsers may reject custom schemes; the web fallback still runs.
    }
    return () => {
      clearFallback();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [fallback, path]);

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center px-5 py-16">
      <section className="blur-panel w-full rounded-3xl border border-line p-7 text-center sm:p-10">
        <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
          <Music2 className="size-7" />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
          Jambh Bhakti
        </p>
        <h1 className="mt-3 text-2xl font-extrabold text-ink sm:text-3xl">
          Opening your bhajan…
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-ink3">
          If the app is installed, this link will open the same song or page there. Otherwise, you’ll continue on the music website.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <a
            href={appHref}
            className="focus-ring inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-bold text-white transition hover:brightness-105"
          >
            <Smartphone className="size-4" /> Open in app
          </a>
          <a
            href={fallback}
            className="focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line px-5 py-3 text-sm font-bold text-ink2 transition hover:border-accent hover:text-accent"
          >
            Continue on web
          </a>
        </div>
        <a
          href={GOOGLE_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring mt-5 inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ink3 transition hover:text-accent"
        >
          Get the app <ExternalLink className="size-3" />
        </a>
      </section>
    </main>
  );
}

export default function OpenPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center px-5 py-16 text-sm font-semibold text-ink3">
          Opening Jambh Bhakti…
        </main>
      }
    >
      <HandoffContent />
    </Suspense>
  );
}
