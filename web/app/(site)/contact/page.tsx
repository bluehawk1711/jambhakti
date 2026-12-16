import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone } from "lucide-react";

import { pageMeta } from "@/lib/site/seo";

const SUPPORT_PHONE = "+91 82391 03970";
const SUPPORT_PHONE_TEL = "+918239103970";

export const metadata: Metadata = pageMeta({
  title: "Contact",
  description:
    "Contact the Jambh Bhakti team about the catalogue, a wrongly credited bhajan, your account, advertising or partnerships. Email or call us directly.",
  path: "/contact",
});

/** Contact — real support channels from the app settings (email + phone). */
export default function ContactPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <header className="space-y-3">
        <p className="text-[11px] font-bold tracking-[0.18em] text-accent uppercase">
          Contact
        </p>
        <h1 className="text-3xl font-black tracking-tight text-balance text-ink sm:text-4xl">
          Talk to the Jambh Bhakti team
        </h1>
        <p className="text-sm leading-relaxed text-ink2 sm:text-base">
          We read every message. For catalogue corrections, include the song or
          album name and what is wrong — it is the fastest way to get a fix
          shipped.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* The anchor wraps ONLY the address/number: the audit compares the
            link text with the href, so labels and hints stay outside it. */}
        <div className="blur-panel flex items-start gap-3 p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Mail className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Email</p>
            <a
              href="mailto:info@jambhbhakti.com"
              className="mt-1 block truncate text-sm text-ink2 transition hover:text-accent"
            >
              info@jambhbhakti.com
            </a>
            <p className="mt-1 text-xs text-ink3">
              Best for detailed requests · replies within 2 working days
            </p>
          </div>
        </div>

        <div className="blur-panel flex items-start gap-3 p-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Phone className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">Phone</p>
            <a
              href={`tel:${SUPPORT_PHONE_TEL}`}
              className="mt-1 block text-sm text-ink2 transition hover:text-accent"
            >
              {SUPPORT_PHONE}
            </a>
            <p className="mt-1 text-xs text-ink3">
              Monday to Saturday, 10:00–18:00 IST
            </p>
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold tracking-tight text-ink">
          What we can help with
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-ink2">
          <li>· A bhajan that will not play, or plays the wrong recording.</li>
          <li>· Artist, album or lyric credits that need correcting.</li>
          <li>· Sign-in, favourites or playlist sync problems.</li>
          <li>· Advertising and partnership enquiries.</li>
          <li>· Privacy requests about your account data.</li>
        </ul>
        <p className="text-sm leading-relaxed text-ink2">
          For data requests, read the{" "}
          <Link href="/privacy" className="font-semibold text-accent hover:underline">
            privacy policy
          </Link>{" "}
          first — it explains what we store and how to have it removed. Use of the
          app is governed by the{" "}
          <Link href="/terms" className="font-semibold text-accent hover:underline">
            terms of service
          </Link>
          .
        </p>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ContactPage",
            name: "Contact Jambh Bhakti",
            url: "https://music.jambhbhakti.com/contact",
            mainEntity: {
              "@type": "Organization",
              "@id": "https://music.jambhbhakti.com/#organization",
              name: "Jambh Bhakti",
              url: "https://music.jambhbhakti.com",
              email: "info@jambhbhakti.com",
              telephone: SUPPORT_PHONE_TEL,
              contactPoint: [
                {
                  "@type": "ContactPoint",
                  contactType: "customer support",
                  email: "info@jambhbhakti.com",
                  telephone: SUPPORT_PHONE_TEL,
                  availableLanguage: ["en", "hi"],
                },
              ],
            },
          }),
        }}
      />
    </article>
  );
}
