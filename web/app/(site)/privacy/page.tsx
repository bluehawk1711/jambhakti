"use client";

import { LegalPage, PRIVACY_ICON, type LegalSection } from "@/components/site/legal-page";

const SECTIONS: LegalSection[] = [
  {
    heading: "Account and sign-in information",
    body: "When you register with an email and password, we process your name, email address, password and any phone number you choose to add to your profile. Passwords are stored as hashes, not readable text. For a password reset, we email an eight-character code; the server stores its hash and the code expires after 30 minutes. If you sign in with Google, we receive the Google account identifier and the name, email address and profile-photo URL Google shares with us. We use this information to create and manage your account.",
  },
  {
    heading: "Favourites, playlists and listening history",
    body: "Your favourites and playlists are linked to your account and stored on our server so they can appear when you sign in on the website or mobile app. Your recently played list is different: it is saved locally on the device or browser where you listen and is not uploaded to your account or synced between devices. The mobile app keeps a limited recent-play history on your device; the website keeps its own recent list in that browser.",
  },
  {
    heading: "Device, session and technical information",
    body: "We keep account activity needed to operate sign-in, including a last-login timestamp and session records. Session records contain a hash of the session token and expire after 30 days. If you allow notifications in the Android or iOS app, we receive that device's FCM or APNs push token and platform so we can deliver notifications to that device. Our servers also receive network request information, such as an IP address, and use it for rate limits and abuse prevention. Opening a song detail can increment an aggregate view count for that song; this counter is not tied to your account.",
  },
  {
    heading: "Information kept on your device or browser",
    body: "Recent tracks are stored locally (up to 100 plays in the mobile app and up to 50 tracks in a website browser). The mobile app also stores its playback queue, playback settings, resume position, language and basic profile details, plus a cache of public catalogue data. If you download a bhajan in the mobile app, its audio is encrypted in private app storage and its key is held in device secure storage. A temporary decrypted copy is kept in the private app cache only while the audio player needs it. Downloads are not placed in the public Downloads folder or synced to our server, and the app has no audio export or file-sharing control. Removing a download or clearing app data removes its saved copy. The app may send a song ID to the API to update an aggregate download counter. The website stores its recent list, language and theme preferences, and a profile display cache (name, email, photo and phone number when present) in browser storage. The website session itself is held in a Secure, HTTP-only cookie in production. The mobile app uses platform secure storage for its session token when available and falls back to app storage if secure storage is unavailable. Clearing app or browser storage removes local history and caches on that device, but does not delete account information stored on our server.",
  },
  {
    heading: "How we use information",
    body: "We use account information to authenticate you, provide streaming, sync favourites and playlists, update your profile, send password-reset emails, provide support and protect the service from misuse. If you report a song in the mobile app, we store the report, song ID and account ID so our team can review it. If you grant notification permission, we use the device token to send service updates such as new bhajans or playlists. We use local playback information only to provide player and recent-list features on that device or browser.",
  },
  {
    heading: "Service providers and advertising",
    body: "The service uses Google to verify Google sign-ins, Google Mobile Ads in the mobile app, Firebase Cloud Messaging on Android and Apple Push Notification service on iOS, and providers that host the website, API, database and email delivery. These providers process information needed for their services under their own terms. Google Mobile Ads may process device or advertising identifiers and ad request, view, interaction and diagnostic information. The mobile app may present Google's advertising consent choices depending on your region and the status returned by Google's consent service. The current app code does not send custom Firebase Analytics events; this does not stop the advertising SDK from processing ad-related events.",
  },
  {
    heading: "Retention and security",
    body: "We keep account details, favourites and playlists while needed to provide your account and service, and keep other records for as long as needed for security, operations or legal requirements. Passwords are hashed before storage, and the server stores only hashes of session tokens. Mobile sessions use secure device storage where available; the production website uses a Secure, HTTP-only session cookie. No method of storage or transmission is completely risk-free.",
  },
  {
    heading: "Your choices and privacy requests",
    body: "You can change profile details in the app or website and sign out to revoke the current session. You can turn push notifications off in your device settings; advertising consent options may also be available in the mobile app. There is no in-app account-deletion control today. To request access to, correction of, or deletion of account information, contact us at info@jambhbhakti.com or +91 82391 03970. We may ask you to verify account ownership and may retain information where required for legal or security reasons.",
  },
  {
    heading: "Children's privacy",
    body: "Jambh Bhakti is a general devotional music service and does not provide a separate child account or child-directed profile. A parent or guardian who believes a child has provided personal information can contact us so we can review the request under applicable law.",
  },
  {
    heading: "Changes to this policy",
    body: "We may update this policy when the service or its data practices change. The latest version and its update date will appear on this page. Please review it from time to time.",
  },
  {
    heading: "Contact us",
    body: "For questions or requests about this policy or your personal information, email info@jambhbhakti.com or call +91 82391 03970.",
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      icon={PRIVACY_ICON}
      intro="This policy explains what information Jambh Bhakti handles across the website and mobile app, what stays on your device, and the choices available to you."
      sections={SECTIONS}
    />
  );
}
