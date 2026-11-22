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
  openGraph: {
    type: "website",
    siteName: "Jambh Bhakti",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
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
