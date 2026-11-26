# Push & Mobile Bhajans Migration Plan

Approved: 2026-11-24

## Scope

1. Port the web **All Bhajans** experience to mobile.
2. Remove the mobile **"Made by / Developed by Gaurav"** credit.
3. Remove **OneSignal completely**.
4. Replace push with **`expo-notifications` + direct FCM/APNs**, including admin credential management and sending.

Old OneSignal player IDs cannot be reused. Existing installs stop receiving push until updated; there is no safe dual-send period.

---

## 1. Mobile — All Bhajans parity

| File | Change |
|---|---|
| `mobile/lib/api/queryKeys.ts` | Add `allSongsInfinite`. |
| `mobile/lib/api/queries.ts` | Add `useAllSongsInfinite` over `all_songs` with `makePage` / `nextPageParam`. |
| `mobile/app/(tabs)/(home)/bhajans.tsx` | New screen: header, count, Play all, recent strip, infinite list. |
| `mobile/components/AllBhajansPreview.tsx` | Home preview section + View all. |
| `mobile/components/RecentBhajanStrip.tsx` | Horizontal recently played shelf. |
| `mobile/app/(tabs)/(home)/index.tsx` | Render the preview after category songs. |
| `mobile/app/(tabs)/(home)/_layout.tsx` | Register the route. |
| `mobile/lib/i18n/en.ts`, `hi.ts` | New labels. |

Behaviour: Play all queues loaded tracks; infinite scroll 10 at a time; recently played from SQLite; pull-to-refresh + skeleton/empty/error states.

---

## 2. Remove mobile author credit

- Delete `mobile/components/CreditLine.tsx`.
- Remove it from `mobile/components/AppFooter.tsx`; keep the brand / "Made with devotion" pill.
- Remove unused `credit.madeBy` and `settings.developedBy` translation keys.

---

## 3. Mobile push — expo-notifications + native tokens

- Install `expo-notifications@~57.0.22`.
- Remove `react-native-onesignal`, `onesignal-expo-plugin`, the plugin config, and `extra.onesignalAppId`.
- Add `expo-notifications` plugin, Android `googleServicesFile`, notification icon, and ignore `google-services.json`.
- New `mobile/providers/push-provider.tsx`:
  - foreground notification handler
  - Android `default` channel
  - one-time permission request after sign-in
  - `getDevicePushTokenAsync()` (FCM on Android, APNs on iOS)
  - upload via `save_push_token`
  - token rotation listener
  - response/deep-link listener, including cold start
  - skip web/simulators
- Add `delete_push_token`; `useAuthStore.logout()` removes the device token before revoking the session.
- CI: materialise `google-services.json` from `GOOGLE_SERVICES_JSON_B64` before prebuild.

---

## 4. Backend — direct FCM/APNs

New `backend/includes/push_service.php` (PHP 7.4, no external libraries):

- FCM HTTP v1: RS256 OAuth JWT from service account, token exchange, `messages:send`, batching, invalid-token cleanup.
- APNs: ES256 `.p8` JWT, HTTP/2, production/sandbox, invalid-token cleanup.
- Payload supports title, body, image (Android), data, sound, channel.

Credentials:

- Uploads stored in `backend/storage/push/` with deny-all `.htaccess`.
- `tbl_push_settings` stores non-secret metadata only.
- Env fallback:
  - `FCM_PROJECT_ID`
  - `FCM_SERVICE_ACCOUNT_PATH`
  - `APNS_KEY_ID`
  - `APNS_TEAM_ID`
  - `APNS_BUNDLE_ID`
  - `APNS_ENVIRONMENT`
  - `APNS_KEY_PATH`

API:

- `save_push_token` uses `token` + prepared statements.
- `delete_push_token` new.
- `app_details` stops emitting OneSignal fields.

Admin:

- `push_settings` GET/POST (multipart uploads).
- `push_send` loads tokens and dispatches by platform.
- `push_history` stays.
- Audience remains metadata/deep-link only; all registered devices receive, preserving current behaviour.

Migration `008_push_fcm_apns.sql`:

- rename `tbl_push_tokens.player_id` -> `token`
- truncate old OneSignal tokens
- remove `onesignal_id`; add `provider`, `message_id`, `failed`
- create `tbl_push_settings`
- drop OneSignal settings columns
- update fresh-install schema/seed

---

## 5. Web admin

- Replace OneSignal copy and settings card with FCM/APNs credential upload + status + device counts.
- Update composer dry-run/result copy.
- Update history for failed counts.
- Update query hooks and types.

---

## 6. Remove OneSignal everywhere

- Delete `backend/send_notification.php`; remove menu link.
- Remove `send_notification()` helper and OneSignal constants.
- Remove mobile provider/config/types/env.
- Remove packages and lock entries (delete stale `pnpm-lock.yaml`).
- Update `AGENTS.md`, `README.md`, `SETUP.md`, `api.md`, `mobile/README.md`, `mobile/issues.md`, lock tables.

Gate: `rg -i onesignal` returns zero outside dependencies/build output. Allowed exceptions: this plan and migration 008, which must name the old columns to migrate them.

---

## 7. Verification

Mobile:

- `npm run typecheck`, `npm run lint`
- `npx expo config --type public` with `google-services.json`
- `npx expo prebuild --platform android --no-install`
- manual All Bhajans / infinite / play all / recent

Backend:

- `php -l` changed files
- existing API smoke tests
- JWT generation validation
- `push_send` dry-run, no network
- migration on schema copy

Web:

- `tsc --noEmit`, ESLint, `npm run build`

Real-device FCM/APNs delivery requires credentials and physical devices; not claimable before that.

---

## Credentials

| Credential | Destination |
|---|---|
| Firebase Android app `com.jambhbhakti.app` | `mobile/google-services.json`; CI `GOOGLE_SERVICES_JSON_B64` |
| Firebase service account JSON | Admin push settings or `FCM_SERVICE_ACCOUNT_PATH` |
| Firebase project ID | JSON or `FCM_PROJECT_ID` |
| APNs `.p8` | Admin push settings or `APNS_KEY_PATH` |
| APNs Key ID / Team ID | Admin settings or env |
| APNs bundle ID | `com.jambhbhakti.app` |
| APNs environment | production / sandbox |

## Accepted decisions

1. iOS ships text + tap target first; rich images need a Notification Service Extension.
2. Old OneSignal installs receive nothing until updated.
3. Delete stale `mobile/pnpm-lock.yaml` (npm is the locked package manager).
