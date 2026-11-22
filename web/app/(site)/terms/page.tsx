"use client";

/**
 * Terms & Conditions — literal mirror of mobile/app/terms.tsx sections
 * (copy sourced from mobile/lib/i18n/en.ts `legal.*`).
 */

import { LegalPage, TERMS_ICON, type LegalSection } from "@/components/site/legal-page";

const SECTIONS: LegalSection[] = [
  {
    heading: "Acceptance of Terms",
    body: 'By accessing or using Jambh Bhakti (the "App"), you agree to be bound by these Terms & Conditions. If you do not agree with any part of these terms, please do not use the App.',
  },
  {
    heading: "Use License",
    body: "Permission is granted to temporarily use the App for personal, non-commercial streaming of devotional content. This is the grant of a license, not a transfer of title, and under this license you may not: modify or copy the materials; use the materials for any commercial purpose; attempt to reverse engineer any software contained in the App; or remove any copyright or other proprietary notations.",
  },
  {
    heading: "User Accounts",
    body: "You are responsible for safeguarding your account credentials and for all activity that occurs under your account. You must notify us immediately of any unauthorized use of your account.",
  },
  {
    heading: "Content & Copyright",
    body: "All devotional music, artwork, and content streamed through the App remain the property of their respective copyright holders. The App is provided for personal listening only. Redistribution or public performance of content without authorization is prohibited.",
  },
  {
    heading: "Payments & Subscriptions",
    body: "Any paid features or subscriptions are billed according to the plan you select. Refunds are handled in accordance with applicable law and the policies of the store from which you downloaded the App.",
  },
  {
    heading: "Limitation of Liability",
    body: 'The App is provided on an "as is" and "as available" basis. To the maximum extent permitted by law, we shall not be liable for any indirect, incidental, or consequential damages arising out of your use of the App.',
  },
  {
    heading: "Changes to Terms",
    body: "We may update these Terms from time to time. Continued use of the App after changes constitutes acceptance of the new Terms. We will notify users of material changes within the App.",
  },
  {
    heading: "Contact Us",
    body: "If you have questions about these Terms, please contact us through the support email listed in Settings.",
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      icon={TERMS_ICON}
      intro={
        'By accessing or using Jambh Bhakti (the "App"), you agree to be bound by these Terms & Conditions. If you do not agree with any part of these terms, please do not use the App.'
      }
      sections={SECTIONS}
    />
  );
}
