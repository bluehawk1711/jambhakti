import { ExternalLink, Smartphone } from "lucide-react";

import { GOOGLE_PLAY_URL, appLinkForPath } from "@/lib/site/app-links";

/**
 * Optional fallback actions for visitors on the website: open the same route
 * in the installed Android app, or install it from Google Play. No automatic
 * redirect is attempted.
 */
export function OpenInAppButton({ path }: { path: string }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
      <a
        href={appLinkForPath(path)}
        className="focus-ring glass-inset inline-flex items-center gap-2 rounded-full border border-line bg-foreground/[0.02] px-4 py-2 text-xs font-bold text-ink2 transition hover:border-accent hover:text-accent"
      >
        <Smartphone className="size-3.5" /> Open in app
      </a>
      <a
        href={GOOGLE_PLAY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="focus-ring inline-flex items-center gap-1.5 rounded-full px-2 py-2 text-xs font-semibold text-ink3 transition hover:text-accent"
      >
        Get the app <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
