import Link from "next/link";
import { GOOGLE_PLAY_URL } from "@/lib/site/app-links";

/**
 * Site footer — the only place the legal and company pages are linked from on
 * every route. Kept inside the scroll panel so it reads as the end of the
 * page rather than fixed chrome (it scrolls away with the content).
 */
export function SiteFooter() {
  return (
    <footer className="mx-auto mt-8 w-full max-w-[1600px] border-t border-hairline px-1 pt-5 pb-2">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink3">
        {/* No dynamic year: `new Date()` in a server component breaks
            cacheComponents prerendering (next-prerender-current-time). */}
        <p>© Jambh Bhakti · Devotional music, free to stream.</p>
        <nav aria-label="Company and legal" className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href={GOOGLE_PLAY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent transition hover:brightness-110"
          >
            Get it on Google Play
          </a>
          <Link href="/about" className="transition hover:text-accent">
            About
          </Link>
          <Link href="/contact" className="transition hover:text-accent">
            Contact
          </Link>
          <Link href="/privacy" className="transition hover:text-accent">
            Privacy
          </Link>
          <Link href="/terms" className="transition hover:text-accent">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
