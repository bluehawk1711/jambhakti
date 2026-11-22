import type { Metadata } from "next";
import Link from "next/link";
import { HeartHandshake, Music2, Smartphone } from "lucide-react";

import { pageMeta } from "@/lib/site/seo";

export const metadata: Metadata = pageMeta({
  title: "About Jambh Bhakti — Devotional Music",
  description:
    "Jambh Bhakti is a free devotional music app and website for bhajans, aartis, stotras and mantras — built for daily puja, festivals and quiet listening.",
  path: "/about",
});

/**
 * About — trust page for E-E-A-T and for listeners who want to know who runs
 * the catalogue. Plain server-rendered content; no data fetching.
 */
export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <header className="space-y-3">
        <p className="text-[11px] font-bold tracking-[0.18em] text-accent uppercase">
          About
        </p>
        <h1 className="text-3xl font-black tracking-tight text-balance text-ink sm:text-4xl">
          Devotional music, free for everyone
        </h1>
        <p className="text-sm leading-relaxed text-ink2 sm:text-base">
          Jambh Bhakti is a listening library for bhajans, aartis, stotras and
          mantras. It exists for the everyday moments of practice — the lamp lit
          at dawn, the aarti bell at dusk, the long drive to a temple town — and
          for anyone who simply wants these songs within reach.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Music2,
            title: "A real catalogue",
            body: "Thousands of devotional recordings across albums, artists and curated playlists — organised by deity, mood and occasion.",
          },
          {
            icon: Smartphone,
            title: "Web and app",
            body: "The same library on music.jambhbhakti.com and in the Android app, with favourites and playlists that follow your account.",
          },
          {
            icon: HeartHandshake,
            title: "Free to listen",
            body: "Streaming the catalogue costs nothing. No download paywalls, no subscription required to press play.",
          },
        ].map(({ icon: Icon, title, body }) => (
          <section key={title} className="blur-panel space-y-2 p-5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Icon className="size-4.5" />
            </span>
            <h2 className="text-sm font-bold text-ink">{title}</h2>
            <p className="text-xs leading-relaxed text-ink3">{body}</p>
          </section>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-ink">
          How the library is organised
        </h2>
        <p className="text-sm leading-relaxed text-ink2">
          Every recording belongs to an album and an artist, and most also appear
          in editorial playlists built around a time of day or a festival. The{" "}
          <Link href="/library/songs" className="font-semibold text-accent hover:underline">
            song library
          </Link>{" "}
          is the full index,{" "}
          <Link href="/library/artists" className="font-semibold text-accent hover:underline">
            artists
          </Link>{" "}
          lists the singers,{" "}
          <Link href="/library/playlists" className="font-semibold text-accent hover:underline">
            playlists
          </Link>{" "}
          group them by occasion, and{" "}
          <Link href="/popular" className="font-semibold text-accent hover:underline">
            popular
          </Link>{" "}
          shows what listeners are playing most this week.
        </p>
        <p className="text-sm leading-relaxed text-ink2">
          Playlists you create are tied to your account, so a queue started on
          the phone can be picked up on the web. Favourites work the same way.
          Listening history stays on your device unless you are signed in.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-ink">Who we are</h2>
        <p className="text-sm leading-relaxed text-ink2">
          Jambh Bhakti is an independent project run by a small team of listeners and
          engineers in India. We work directly with the recordings already
          published in the app catalogue, and we credit artists and albums on
          every song page. If a track is credited incorrectly, tell us and we
          will correct it.
        </p>
        <p className="text-sm leading-relaxed text-ink2">
          Jambh Bhakti runs at music.jambhbhakti.com and as an Android app. One account works
          on both: favourites, playlists and recently played items synchronise as
          soon as you connect, while the audio itself streams on demand, so
          nothing has to be stored on your device. New recordings are added to
          the catalogue regularly, and the most-played list refreshes every day.
        </p>
        <p className="text-sm leading-relaxed text-ink2">
          Questions, corrections or partnership requests are welcome through the{" "}
          <Link href="/contact" className="font-semibold text-accent hover:underline">
            contact page
          </Link>
          .
        </p>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "AboutPage",
            name: "About Jambh Bhakti",
            url: "https://music.jambhbhakti.com/about",
            mainEntity: {
              "@type": "Organization",
              "@id": "https://music.jambhbhakti.com/#organization",
              name: "Jambh Bhakti",
              url: "https://music.jambhbhakti.com",
              description:
                "A free devotional music service for bhajans, aartis, stotras and mantras on the web and Android.",
              email: "info@jambhbhakti.com",
              telephone: "+91-9227777522",
              areaServed: "IN",
            },
          }),
        }}
      />
    </article>
  );
}
