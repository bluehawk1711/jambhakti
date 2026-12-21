"use client";

import { LegalPage, TERMS_ICON, type LegalSection } from "@/components/site/legal-page";

const SECTIONS: LegalSection[] = [
  {
    heading: "Acceptance of these terms",
    body: "These Terms & Conditions apply when you use the Jambh Bhakti website or mobile app. By using the service, you agree to these terms and the Privacy Policy. If you do not agree, stop using the service.",
  },
  {
    heading: "Your account",
    body: "Provide accurate account information and keep your sign-in details secure. You are responsible for activity through your account. Tell us promptly if you believe someone else has accessed it. You may sign out to end the current session. To request account closure, contact us using the details below; account deletion is not currently available in the app or website.",
  },
  {
    heading: "Personal use and restrictions",
    body: "You may use Jambh Bhakti for personal, non-commercial listening and to create playlists for your own use. Do not copy, extract, redistribute, rebroadcast or commercially use streamed music or artwork without permission from the rights holder. Do not scrape the catalogue, interfere with the service, bypass access or security controls, or use the service unlawfully. These terms do not restrict rights that cannot be limited by law.",
  },
  {
    heading: "Music and other content",
    body: "Bhajans, recordings, lyrics, artwork and other catalogue material remain owned by Jambh Bhakti or their respective rights holders. Access through the app or website does not transfer ownership or grant rights beyond personal listening. You can use the mobile app's report option or contact info@jambhbhakti.com if you believe content is inaccurate or infringes your rights.",
  },
  {
    heading: "Free service, advertising and updates",
    body: "The current service does not offer paid features, in-app purchases or subscriptions. The mobile app may show advertisements. We may change the catalogue, features or ad placements, and may release app updates. For compatibility or security, an older app version may be asked or required to update before continuing.",
  },
  {
    heading: "Internet access and third-party services",
    body: "Streaming normally requires an internet connection. Bhajans you choose to download in the mobile app are encrypted in private app storage and can play offline on that device. They are not placed in the public Downloads folder, and the app does not provide a file export or audio sharing control. Google sign-in, mobile advertising, notification delivery, app distribution and other linked services are provided by third parties and may have their own terms and privacy policies. Their services are not controlled by Jambh Bhakti.",
  },
  {
    heading: "Availability and account access",
    body: "We work to keep the service available, but access may be interrupted for maintenance, technical issues, security concerns or circumstances outside our control. We may suspend or restrict an account or app version when needed to protect the service, users or rights holders, or to meet legal requirements. You can stop using the service at any time.",
  },
  {
    heading: "Disclaimers and liability",
    body: "The service and catalogue are provided as available. To the extent allowed by applicable law, Jambh Bhakti is not responsible for indirect loss arising from interruptions or use of the service. Nothing in these terms excludes a consumer right or liability that cannot legally be excluded.",
  },
  {
    heading: "Changes and contact",
    body: "We may revise these terms as the service changes. The latest version and update date will be posted here. Questions about these terms can be sent to info@jambhbhakti.com or +91 82391 03970.",
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      icon={TERMS_ICON}
      intro="These terms explain the rules for using Jambh Bhakti's website and mobile app."
      sections={SECTIONS}
    />
  );
}
