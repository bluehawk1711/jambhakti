import type { Metadata } from "next"
import { Geist_Mono, Outfit } from "next/font/google"

import "./globals.css"
import { Providers } from "@/components/providers"
import { ADSENSE_CLIENT } from "@/lib/site/ads"
import { SITE_URL } from "@/lib/site/seo"
import { cn } from "@/lib/utils";

const outfit = Outfit({subsets:['latin'],variable:'--font-sans'})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

/* axe "serious" finding: document.title was empty on every route — no
   segment below is a server component, so the root layout owns the title.
   The template extends it if a page ever exports its own metadata. */
export const metadata: Metadata = {
  // Absolute base for canonical / OG URLs declared as paths per route.
  metadataBase: new URL(SITE_URL),
  title: {
    default:
      "Jambh Bhakti — devotional music, bhajans & stotras to stream free",
    template: "%s · Jambh Bhakti",
  },
  description:
    "Stream bhajans, stotras, aartis and mantras. Browse albums, artists, playlists and categories — free, on web and mobile.",
  applicationName: "Jambh Bhakti",
  manifest: "/brand/site.webmanifest",
  openGraph: {
    type: "website",
    siteName: "Jambh Bhakti",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
  },
  // Official favicon set in /brand. app/favicon.ico carries the same bytes so
  // the classic /favicon.ico route (file convention) matches these <link>s —
  // without them the browser fell back to the default Vercel icon.
  icons: {
    icon: [
      { url: "/brand/favicon-20261215.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-20261215.ico", sizes: "any", type: "image/x-icon" },
      { url: "/brand/favicon-16x16-20261215.png", sizes: "16x16", type: "image/png" },
      { url: "/brand/favicon-32x32-20261215.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-96x96-20261215.png", sizes: "96x96", type: "image/png" },
    ],
    apple: "/brand/apple-touch-icon-20261215.png",
  },
  // Site-ownership signal for AdSense; harmless when no publisher is set.
  ...(ADSENSE_CLIENT
    ? { other: { "google-adsense-account": ADSENSE_CLIENT } }
    : {}),
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased", fontMono.variable, "font-sans", outfit.variable)}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
