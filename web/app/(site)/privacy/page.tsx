"use client";

/**
 * Privacy Policy — literal mirror of mobile/app/privacy.tsx sections
 * (copy sourced from mobile/lib/i18n/en.ts `legal.*`).
 */

import { LegalPage, PRIVACY_ICON, type LegalSection } from "@/components/site/legal-page";

const SECTIONS: LegalSection[] = [
  {
    heading: "Information We Collect",
    body: "We collect information you provide directly: your name, email address, and phone number when you create an account. We also collect usage data such as songs you play, favorites, and playlists to personalize your experience.",
  },
  {
    heading: "How We Use Your Information",
    body: "We use your information to operate and improve the App, personalize content recommendations, send service notifications, and respond to your support requests. We do not sell your personal data to third parties.",
  },
  {
    heading: "Data Storage & Security",
    body: "Your data is stored on secure servers and protected with industry-standard encryption. We retain your account information for as long as your account is active or as needed to provide services.",
  },
  {
    heading: "Third-Party Services",
    body: "The App may integrate third-party services (such as analytics, push notifications, and advertising). These services have their own privacy policies, and we encourage you to review them.",
  },
  {
    heading: "Your Rights",
    body: "You may access, update, or delete your personal information at any time through your profile settings. You may also request a copy of the data we hold about you.",
  },
  {
    heading: "Children's Privacy",
    body: "The App is not directed to children under 13. We do not knowingly collect personal information from children. If we learn that we have, we will delete it promptly.",
  },
  {
    heading: "Changes to This Policy",
    body: "We may update this Privacy Policy periodically. Material changes will be communicated through the App. Your continued use after changes means you accept the updated policy.",
  },
  {
    heading: "Contact Us",
    body: "For questions about this Privacy Policy or your data, contact us via the support email in Settings.",
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      icon={PRIVACY_ICON}
      intro="Your privacy is important to us. This Privacy Policy explains how Jambh Bhakti collects, uses, and protects your information when you use our App."
      sections={SECTIONS}
    />
  );
}
