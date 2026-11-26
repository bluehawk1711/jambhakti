/** Field maps per settings section — mirrors the backend whitelists in
 *  backend/includes/admin_settings.php (admin_settings_sections()). */

export interface SettingsField {
  name: string;
  label: string;
  type?: "text" | "textarea" | "number" | "bool" | "select" | "password";
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  /** Spans both grid columns. */
  full?: boolean;
  /** Textarea row count (type: textarea). */
  rows?: number;
}

export interface SettingsSectionDef {
  /** POST `section` value + draft key. */
  key: string;
  title: string;
  description: string;
  fields: SettingsField[];
}

export const ENABLED_OPTIONS = [
  { value: "true", label: "Enabled" },
  { value: "false", label: "Disabled" },
];

export const SECURE_OPTIONS = [
  { value: "", label: "No encryption" },
  { value: "ssl", label: "SSL" },
  { value: "tls", label: "TLS" },
];

export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
  {
    key: "app",
    title: "App profile",
    description: "Name, version and contact details shown in the app and store listings",
    fields: [
      { name: "app_name", label: "App name", placeholder: "Jambh Bhakti" },
      { name: "app_version", label: "Version", placeholder: "1.0.0" },
      { name: "app_description", label: "Description", type: "textarea", full: true },
      { name: "app_author", label: "Author" },
      { name: "app_contact", label: "Contact phone" },
      { name: "app_email", label: "Support email", type: "text" },
      { name: "app_website", label: "Website", placeholder: "https://…" },
      {
        name: "play_store_url",
        label: "Google Play URL",
        placeholder: "https://play.google.com/store/apps/details?id=…",
        hint: "Shows the mobile-app card on the website and powers Rate in the Android app",
        full: true,
      },
      {
        name: "app_store_url",
        label: "App Store URL",
        placeholder: "https://apps.apple.com/app/id…",
        hint: "Used for iOS and shown alongside Google Play when both exist",
        full: true,
      },
      { name: "app_developed_by", label: "Developed by" },
    ],
  },
  {
    key: "download",
    title: "Downloads",
    description: "Whether listeners can save songs for offline playback",
    fields: [
      {
        name: "song_download",
        label: "Song downloads",
        type: "select",
        options: ENABLED_OPTIONS,
        hint: "Applies to the whole catalog on the mobile app",
      },
    ],
  },
  {
    key: "admob",
    title: "AdMob",
    description: "Ad unit IDs used by the mobile app",
    fields: [
      { name: "publisher_id", label: "Publisher ID", placeholder: "ca-app-pub-…~…", full: true },
      { name: "banner_ad_id", label: "Banner ad ID", placeholder: "ca-app-pub-…/…" },
      { name: "interstital_ad_id", label: "Interstitial ad ID", placeholder: "ca-app-pub-…/…" },
      { name: "native_ad_id", label: "Native ad ID", placeholder: "ca-app-pub-…/…" },
    ],
  },
  {
    key: "api",
    title: "API behaviour",
    description: "Limits and ordering used by the public mobile API",
    fields: [
      { name: "api_latest_limit", label: "Latest songs limit", type: "number" },
      { name: "api_cat_order_by", label: "Category order by", placeholder: "cid" },
      { name: "api_cat_post_order_by", label: "Category posts order by", placeholder: "id DESC" },
    ],
  },
  {
    key: "privacy",
    title: "Privacy policy",
    description: "Public privacy policy text served to listeners",
    fields: [
      { name: "app_privacy_policy", label: "Policy", type: "textarea", full: true, rows: 8 },
    ],
  },
  {
    key: "update",
    title: "App update prompt",
    description: "Forces the mobile app to ask users to upgrade",
    fields: [
      { name: "app_update_status", label: "Prompt for updates", type: "bool" },
      { name: "cancel_update_status", label: "Allow dismissing the prompt", type: "bool" },
      { name: "app_new_version", label: "Target version", placeholder: "1.1.0" },
      { name: "app_redirect_url", label: "Store URL", placeholder: "https://play.google.com/…" },
      { name: "app_update_desc", label: "What's new", type: "textarea", full: true },
    ],
  },
];
