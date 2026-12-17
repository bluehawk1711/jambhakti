# Jambh Bhakti — Complete Setup & Production Guide

Everything required to take Jambh Bhakti from a fresh machine to a fully wired
production stack: Google OAuth, Firebase, direct FCM/APNs push, AdMob + ads.txt,
database migration, and every GitHub Actions secret / environment variable.

**Audience:** the maintainer setting this up on a new machine, a new GitHub
account, or a new hosting account. Read §2 first — every later section depends
on the configuration model it defines.

**Scope note:** values shown like `YOUR-…` are placeholders. Values shown in
`code` are real, already-committed configuration (they are public by design —
client IDs, package names, app IDs are not secrets).

---

## Table of contents

1. [System map & prerequisites](#1--system-map--prerequisites)
2. [Configuration model (read this first)](#2--configuration-model-read-this-first)
3. [Google Cloud project & OAuth clients](#3--google-cloud-project--oauth-clients)
4. [Firebase (Android FCM) — project, files & upload](#4--firebase-android-fcm--project-files--upload)
5. [Push delivery — APNs, admin sending & device verification](#5--push-delivery--apns-admin-sending--device-verification)
6. [AdMob — full setup, ads.txt & publisher ID](#6--admob--full-setup-adstxt--publisher-id)
7. [Database — fresh install & migrating an existing DB](#7--database--fresh-install--migrating-an-existing-db)
8. [GitHub Actions — environments & every secret](#8--github-actions--environments--every-secret)
9. [Production backend `.env` (Wasmer)](#9--production-backend-env-wasmer)
10. [Web (Next.js) environment & deploy](#10--web-nextjs-environment--deploy)
11. [Master setup order (checklist)](#11--master-setup-order-checklist)
12. [Troubleshooting catalog](#12--troubleshooting-catalog)
13. [Security rules & known gaps](#13--security-rules--known-gaps)

---

## 1 — System map & prerequisites

### 1.1 What runs where

```
                    ┌──────────────────────────────────────────────┐
                    │                Google Cloud                  │
                    │  OAuth consent screen + 3 OAuth clients      │
                    │  (Web / Android / iOS)                       │
                    └──────────────┬───────────────────────────────┘
                                   │ ID tokens (audience check)
   ┌────────────┐   user_google_login  ┌──────────────────────────┐
   │  Mobile    │ ───────────────────► │  PHP backend              │
   │  (Expo)    │  api.php + push APIs │  htdocs/ + backend/.env   │
   └─────┬──────┘                      └──────┬───────────────────┘
         │                                    │
         │ expo-notifications                 │ MySQL (tbl_push_tokens,
         │ native FCM / APNs token            │ tbl_push_settings, send log)
         ▼                                    ▼
   ┌──────────────────┐   FCM HTTP v1   ┌──────────────┐
   │ Firebase / APNs  │ ◄────────────── │ Push service │
   │ (delivery only)  │   APNs HTTP/2   │ (PHP)        │
   └──────────────────┘                 └──────────────┘
   ┌────────────┐  EXPO_PUBLIC_*   ┌──────────────┐
   │  AdMob     │ ◄── unit ids ─── │ GitHub Actions│  build-apk / build-aab /
   │  (in-app)  │                  │  (3 build +    │  build-ios / deploy-backend
   └────────────┘                  │   1 deploy)    │
   ┌────────────┐                  └──────┬───────┘
   │  AdSense   │  ca-pub + slots         │ FTPS → /htdocs (backend only)
   │  (website) │  ads.txt in web/public  ▼
   └────────────┘                  Next.js site (web/) — deployed separately
```
```

### 1.2 The things you will create externally

| # | Account | Created in | Feeds |
|---|---------|-----------|-------|
| 1 | **Google Cloud project** + OAuth consent + 3 client IDs | console.cloud.google.com | Google sign-in (web/mobile) |
| 2 | **Firebase project** + Android `google-services.json` + service account JSON | console.firebase.google.com | Android FCM push |
| 3 | **Apple Developer key** (APNs `.p8`, Key ID, Team ID) | developer.apple.com | iOS push |
| 4 | **AdMob account** + apps + ad units (+ AdSense for the site) | admob.google.com | In-app ads, website ads, ads.txt |

### 1.3 Prerequisites

- **Node 22** + **npm** (locked — never pnpm/yarn, see `AGENTS.md`)
- **PHP 7.4** (XAMPP locally; InfinityFree in production) + MySQL/MariaDB
- **GitHub account** with admin access to `bluehawk1711/jambhakti` (for
  Settings → Secrets and environments)
- **Apple Developer Program** ($99/yr) — required for iOS signing/push
- **Google account(s)** for Cloud Console, Firebase, AdMob
- `gh` CLI authenticated (`gh auth status`) — used for all secret commands
  below; the web UI path is given alongside each one

---

## 2 — Configuration model (read this first)

Almost every setup bug in a project like this comes from putting a value in
the wrong tier. There are **five** tiers, and they do not see each other.

### Tier 1 — GitHub Actions secrets (build time)

`EXPO_PUBLIC_*` values are **inlined into the JS bundle at build time** by
Expo. They end up inside the APK/AAB/IPA — therefore:

- They are **not secrets**. `EXPO_PUBLIC_SALT_KEY` ships in the binary by
  design; it only marks "our app" from stray traffic (real auth = session
  tokens in `tbl_user_tokens`).
- They must be **present when the workflow runs** — a missing secret is
  silently empty, and the build ships without it (the Google button then
  hides itself, ads fall back to test IDs, etc.).

Two scopes exist (Settings → Secrets and variables → Actions):

- **Repository secrets** — visible to every workflow/environment.
- **Environment secrets** (`dev`, `production`) — only used when a job binds
  `environment:`. **Environment secrets win over repository secrets of the
  same name.** This is how one workflow builds a dev APK against ngrok and a
  production AAB against the real domain with the same variable name.

### Tier 2 — Server-side `backend/.env` (runtime, PHP)

Read by `includes/env.php` on every request. **Never deployed by CI** —
`deploy-backend.yml` explicitly excludes `**/.env` from the FTP push, so you
create it manually on the host (§9). Contains the real secrets:
`DB_PASSWORD`, `STREAM_SECRET`, `SMTP_PASSWORD`, and optional FCM/APNs credential paths.

### Tier 3 — Database `tbl_settings` row `id=1` (runtime, admin-editable)

Holds app-wide, non-secret settings: `package_name`, every AdMob column (§6),
privacy policy, update prompts. Push credentials do **not** live here: FCM/APNs
files are stored under `backend/storage/push/` and their non-secret metadata
(project id, Key ID, Team ID, bundle id, environment) in `tbl_push_settings`.
Edited from the web admin (`/push` and settings cards) or the legacy PHP admin
(`settings.php` tabs).

### Tier 4 — Committed app config (`mobile/app.json`)

Public, version-controlled fallbacks: `extra.*` (test AdMob ids, salt),
plugin config (`react-native-google-mobile-ads` app ids and
`expo-notifications` — **baked into the native manifest**), entitlements,
plugin list. Env vars override `extra` where the code reads `env.X || extra.X`.
The Firebase `google-services.json` is referenced by
`android.googleServicesFile` but is never committed.

### Tier 5 — Local dev `.env` files (never committed; `.gitignore` covers `.env`)

| File | Consumed by |
|------|-------------|
| `backend/.env` | PHP (copy of `backend/.env.example`) |
| `mobile/.env` | Expo (`EXPO_PUBLIC_*`, copy of `mobile/.env.example`) |
| `web/.env.local` | Next.js (`NEXT_PUBLIC_*`, copy of `web/.env.example`) |

### Golden rules

1. Same value everywhere it is read: `EXPO_PUBLIC_SALT_KEY` (GitHub) must
   equal `API_SALT_KEY` (backend `.env`); `EXPO_PUBLIC_PACKAGE_NAME` must
   equal `API_PACKAGE_NAME` (`.env`) **and** `tbl_settings.package_name`.
2. Per-environment values (API URL!) go in **environment** secrets, not repo.
3. True secrets (`STREAM_SECRET`, keystores, `.p8`, service account JSON,
   `google-services.json`) live only in Tier 2 / GitHub secrets or
   `backend/storage/push/` — never in committed files.
4. A secret with a trailing newline gets it stripped by the workflows
   (`tr -d '[:space:]'`), but **pad nothing** — paste values exactly.

---

## 3 — Google Cloud project & OAuth clients

Google sign-in flow (both clients): the app/site obtains a signed **ID
token** from Google → posts it to `api.php?method_name=user_google_login` →
`includes/google_auth.php` verifies RS256 signature against Google's JWKS and
checks `iss`, **`aud` ∈ `GOOGLE_CLIENT_IDS`**, `exp`, `email_verified` → the
backend links/creates the `tbl_users` row by Google `sub` (column added by
migration **006**) → returns a normal session token. A client-supplied email
is never trusted.

> **Feature switch:** `GOOGLE_CLIENT_IDS` empty in `backend/.env` ⇒ the
> endpoint refuses every token (Google sign-in OFF). The mobile/web buttons
> also hide themselves when their client id env var is empty.

### 3.1 Create the Google Cloud project

1. Go to <https://console.cloud.google.com/> → project dropdown → **New
   Project** → name `Jambh Bhakti` → **Create**. (Using an existing project is
   fine — every step below is per-project.)
2. No APIs need enabling: token verification only fetches Google's public
   JWKS (`https://www.googleapis.com/oauth2/v3/certs`) over HTTPS.

### 3.2 OAuth consent screen

1. **APIs & Services → OAuth consent screen** → User type **External** →
   **Create**.
2. App information: App name `Jambh Bhakti`, user support email = yours, developer
   contact = yours.
3. **Scopes → Add/remove scopes** → add exactly `openid`, `email`, `profile`
   (these are what the flow requests).
4. **Test users** → add every Google account you will develop with. While the
   app is in *Testing* status, only these accounts can sign in (100-user cap).
5. Save. **Publish the app** when you launch (status *In production* removes
   the test-user restriction; review is not required for these scopes, but
   publishing is what makes arbitrary users able to consent).

### 3.3 OAuth client #1 — Web application (website **and** mobile `webClientId`)

**APIs & Services → Credentials → Create Credentials → OAuth client ID →
Application type: Web application.**

| Field | Value |
|-------|-------|
| Name | `Jambh Bhakti Web` |
| **Authorized JavaScript origins** | `https://jambhbhakti.com`, `https://www.jambhbhakti.com` (production), `http://localhost:3000` (local web) |
| **Authorized redirect URIs** | Not required for the ID-token flows used here (Google Identity Services uses the page origin; Expo's native flow uses the app scheme). Anything entered here is unused by this app. |

> **A client with only `http://localhost:3000` as a JavaScript origin is a
dev-only client.** Google rejects the One Tap / button request from
`https://jambhbhakti.com` with `origin_mismatch`, so production sign-in fails
the moment `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set. Add both production origins
(www **and** apex) before deploying, and make sure the consent screen's
**Authorised domains** contains `jambhbhakti.com` (never `localhost`).
> Changing origins can take a few minutes to propagate — retry before
debugging code.

Copy the client ID: `YOUR-….apps.googleusercontent.com`.

> Google sign-in on the site loads `https://accounts.google.com/gsi/client`;
> `web/proxy.ts` already allows that origin in `script-src`, `frame-src` and
> `connect-src` (commit `3f0e0bf`) — no CSP work is needed.

### 3.4 OAuth client #2 — Android (mobile sign-in)

**Create Credentials → OAuth client ID → Application type: Android.**

| Field | Value |
|-------|-------|
| Package name | `com.jambhbhakti.app` (must equal `android.package` in `mobile/app.json`) |
| **SHA-1 fingerprint** | from the keystore that **signs the build you are testing** (see below) |

**Why there can be more than one Android client:** the SHA-1 must match the
signature on the installed APK. The workflows currently use separate debug
and upload signing keys; register every additional signing certificate used
by a build or distribution channel as a separate Android OAuth client:

| Build | Signed with | Get its SHA-1 with |
|-------|-------------|--------------------|
| Local `npm run android` (debug) | `~/.android/debug.keystore` (alias `androiddebugkey`, password `android`) | `keytool -list -v -keystore ~/.android/debug.keystore -storepass android` |
| CI debug APK (`build-apk.yml`, build_type=debug) | the React Native default debug keystore (`android/app/debug.keystore`, generated by `expo prebuild`) | `SHA1: 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (read from the artifact of run 44482146190; also printed by the workflow, §8.7) |
| CI **release APK** (`build-apk.yml`, build_type=release) | **also the runner's debug keystore** — that workflow runs `assembleRelease` with no signing injection (the Expo template signs release with `signingConfigs.debug`) ⇒ sideload/test only | same as above |
| CI **AAB** (`build-aab.yml`) | the `ANDROID_KEYSTORE_*` upload keystore (injected by the workflow) | `keytool -list -v -keystore upload-keystore.jks -alias upload` |

**The upload keystore now exists** (fingerprints below; secrets already set).
Keep this procedure for reference or if you ever rotate the key:

```bash
keytool -genkeypair -v -storetype PKCS12 \
  -keystore upload-keystore.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias upload
# You will be prompted for a store password, key password and Distinguished Name.
# Back the file up OUTSIDE the repo (password manager / offline). Losing it
# means you can never update the Play Store listing again.
```

> **This repo's upload key (created 2026-11-19, kept outside the repo in
> `~/jambhakti-signing/`):** alias `upload`, PKCS12, validity 10,000 days.
> Its fingerprints are the ones to register for Play-signed builds:
>
> ```
> SHA1:   A3:99:EF:5C:04:AC:8F:B4:1F:D4:7D:F6:1C:5E:70:0B:F9:1D:57:DB
> SHA256: 56:4E:91:D3:F6:76:A2:C5:2D:DE:11:5E:87:8D:2E:D6:05:17:FF:C6:25:45:24:3D:83:E7:9B:A9:51:8E:D6:E1
> ```
>
> Back up `upload-keystore.jks` + `credentials.txt` somewhere offline now.
> The GitHub `production` secrets hold a copy of the keystore and its
> passwords; lose both and the Play listing can never be updated again.

Then create **one Android OAuth client per SHA-1 you actually build with**
(debug client + release client is the normal pair). All of them go into the
backend allow-list (§3.6); the *mobile* env var picks the right one per
environment (§8.4).

#### Exact console steps (release client, package `com.jambhbhakti.app`)

1. <https://console.cloud.google.com/apis/credentials> → project `Jambh Bhakti`
   → **Create credentials → OAuth client ID**.
2. Application type **Android**.
3. **Name**: `Jambh Bhakti Android (Play)`.
4. **Package name**: `com.jambhbhakti.app` — must match `expo.android.package`.
5. **SHA-1 certificate fingerprint**: create a separate Android OAuth client
   for each certificate used to sign an app you will test or distribute. The
   known fingerprints are:
   - Classic: `DD:73:72:77:71:58:5B:E3:F4:80:D2:0B:ED:76:F2:D9:3B:4A:C1:E3`
   - Post-quantum: `47:54:1E:47:82:B8:08:47:24:89:06:87:82:B0:7B:E1:D6:02:86:2A`
   - Additional certificate: `35:DD:CA:B7:41:28:35:56:EB:E2:40:E0:F2:72:B6:0C:91:0B:2E:A5`
   - Release/upload keystore (AAB):
     `A3:99:EF:5C:04:AC:8F:B4:1F:D4:7D:F6:1C:5E:70:0B:F9:1D:57:DB`
   - CI debug key (also used by the current release APK workflow):
     `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
   Add the Play App Signing SHA-1 as another client when distributing through
   Google Play, if it differs from these certificates.
6. **Create** → copy the client ID (`….apps.googleusercontent.com`). No
   redirect URI and no “Custom URI scheme” are needed: the app now uses the
   **native Google Sign-In SDK** (`@react-native-google-signin/google-signin`),
   which opens Google's account sheet inside the app and never leaves it via a
   browser redirect.
7. The Android client ID itself is **not** compiled into the app and does not
   go into `GOOGLE_CLIENT_IDS`. It only tells Google that this package + signing
   certificate may request a token; the returned ID token's audience is the
   **Web** client id, passed to the SDK as `webClientId`
   (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`). Only the Web client belongs in
   `GOOGLE_CLIENT_IDS`.
8. Also register the **Play App Signing** certificate once the app is published:
   Play Console → *Test and release → Setup → App signing* → copy the
   **App signing key certificate SHA-1** and create one more Android OAuth
   client for it. Builds installed from Play are signed with that key, not the
   upload key, so native sign-in fails there until it is registered.
9. `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` is now unused by the native flow and
   can be left unset (it was only needed for the old browser redirect).
10. Rebuild the APK/AAB — the SDK is a native module, so a JS-only update is
    not enough.

Verify on a device: **Continue with Google** → Google's account sheet opens
**over the app** (no browser/Custom Tab) → back on the home tabs, and
`tbl_users.google_sub` filled for a new account. `DEVELOPER_ERROR` (code 10)
means no Android OAuth client matches this package + SHA-1.

### 3.5 OAuth client #3 — iOS (mobile sign-in)

**Create Credentials → OAuth client ID → Application type: iOS.**

| Field | Value |
|-------|-------|
| Bundle ID | `com.jambhbhakti.app` (must equal `ios.bundleIdentifier`) |
| Team ID | your Apple Developer Team ID (same one used in §8.5) |

Resulting client ID looks like `YOUR-….apps.googleusercontent.com` — this
string is used verbatim as `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

> iOS native sign-in needs its **reversed client ID** registered as a URL
> scheme. The config plugin does that, but it requires the scheme at build
> time, so add it to `mobile/app.json` once the iOS client exists:
>
> ```json
> ["@react-native-google-signin/google-signin",
>  { "iosUrlScheme": "com.googleusercontent.apps.YOUR-CLIENT" }]
> ```
>
> Then `npx expo prebuild --platform ios --clean` and rebuild. Without the
> plugin Android still works; iOS sign-in fails to return from the sheet.

### 3.6 Wire every client ID to its consumer

| Consumer | Where it lives | Key |
|----------|----------------|-----|
| Backend audience check | `backend/.env` (Tier 2), **production file you create in §9** | `GOOGLE_CLIENT_IDS=web-id.apps.googleusercontent.com,android-release-id…,android-debug-id…,ios-id…` (comma-separated, **all** clients, no spaces needed) |
| Mobile builds | GitHub **environment** secrets (Tier 1) | `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` (differs per env!), `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` |
| Mobile local dev | `mobile/.env` | same three keys (see `mobile/.env.example`) |
| Website | deploy environment (`NEXT_PUBLIC_*`) / `web/.env.local` | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` = the **Web** client id only |

Code references: `mobile/lib/api/apiConfig.ts` (`GOOGLE_CONFIG`,
`isGoogleSignInConfigured()` — button renders `null` until one id exists),
`web/lib/site/config.ts`, `backend/includes/google_auth.php`.

### 3.7 Verify

```bash
# Unit-level (offline, no network): JWKS parsing + audience logic
php backend/tests/google_auth_test.php

# Full API smoke incl. the Google endpoint's negative paths
php backend/tests/api_smoke.php                       # local
php backend/tests/api_smoke.php https://jambhbhakti.wasmer.app/api.php   # production
```

Live test: open the app or site → **Continue with Google** → sign in with an
account listed in the consent-screen test users → you land on the home tabs
with a session token (mobile) or an HttpOnly cookie (web).

Failure messages you may see and what they mean:

| Message / symptom | Cause | Fix |
|-------------------|-------|-----|
| `Google sign-in is not available right now. Please sign in with email.` | `tbl_users.google_sub` missing → migration 006 not applied on that DB | run §7.3 |
| `Invalid audience` (or token rejected) | that client id is not in `GOOGLE_CLIENT_IDS` | add it to backend `.env`, redeploy `.env` |
| `Too many sign-in attempts…` (HTTP 429) | 30 attempts / 15 min / IP on `user_google_login` | wait 15 min; check `TRUSTED_PROXIES` if behind a proxy |
| Google sign-in fails with `DEVELOPER_ERROR` (code 10) | no Android OAuth client matches the installed package + SHA-1 | create/fix the Android client for that SHA-1 (§3.4) |
| Google sign-in still opens a browser | APK predates the native SDK | rebuild — the SDK is native, a JS reload cannot add it |
| Button not visible at all | no Web client id (Android) / iOS client id (iOS) in the build | set the secret / `.env` value and **rebuild** (inlined at build time) |

---

## 4 — Firebase (Android FCM) — project, files & upload



**Why:** Android push is sent directly to **FCM HTTP v1**. The backend signs a

Google OAuth assertion with your Firebase **service account**, and the app

registers its native FCM token through `expo-notifications`.



> Three different artifacts — do not mix them up:

>

> | File | Goes where | Purpose |

> |------|-----------|---------|

> | **Service account JSON** | **web admin → Push → Credentials** (stored in `backend/storage/push/`) | server-side FCM authorization |

> | **`google-services.json`** | **`mobile/google-services.json` at build time** (never committed) | tells the Android app which Firebase project to register with |

> | **APNs `.p8`** | **web admin → Push → Credentials** | iOS delivery (§5) |



### 4.1 Create the Firebase project and Android app



1. <https://console.firebase.google.com/> → **Add project** → name

   `Jambh Bhakti` → Google Analytics optional → **Create project**.

2. **Project settings → General → Your apps → Add app → Android**:

   - Package name: `com.jambhbhakti.app` (**exact**)

   - Nickname: `Jambh Bhakti Android`

3. **Download `google-services.json`** from the Android app card.

4. Place it at `mobile/google-services.json` for local native builds.

   `app.json` already references `./google-services.json` and

   `mobile/.gitignore` excludes it.



**CI builds:** the file must exist before `expo prebuild`. Store it once as a

base64 secret and let the workflows materialize it:



```bash

gh secret set GOOGLE_SERVICES_JSON_B64 -b "$(base64 -w0 mobile/google-services.json)"

# workflows decode it into mobile/google-services.json before prebuild

```



If the package in the JSON does not match `com.jambhbhakti.app`, prebuild

fails with `No matching client found for package name`.



### 4.2 Create and upload the service account



1. Firebase console → **Project settings → Service accounts** →

   **Generate new private key** → confirm. The JSON downloads **once**.

2. Treat it as a password: never commit it, never put it in `mobile/`.

3. Web admin → **Push → Credentials → Firebase service account** → upload the

   JSON. The backend validates it, stores it at

   `backend/storage/push/fcm-service-account.json` (mode `0600`, deny-all

   `.htaccess`), and records `project_id` / `client_email` in

   `tbl_push_settings`.

4. The card must show **FCM configured** with the right project id.



If the admin upload is not possible, the backend falls back to

`FCM_SERVICE_ACCOUNT_PATH` (and optional `FCM_PROJECT_ID`) in

`backend/.env`; see `backend/.env.example`. Uploaded credentials win.



**Rotation:** generate a new key in Firebase, upload it in the same card, then

delete the old key in Firebase. Rotate immediately if a key is exposed.



### 4.3 Verify FCM end-to-end



Real delivery requires a physical Android device with Google Play Services and

a development/release build (not Expo Go). The quickest check is:



1. Sign in on the device and allow notifications.

2. Confirm a row appears in `tbl_push_tokens` with `platform='android'`.

3. Web admin → Push → **Dry run** (validates credentials and payload without

   sending), then send a test broadcast to all devices.

4. The history row should show `sent`, `provider=fcm`, and a recipient count.



If the token row exists but delivery fails, check that the service account and

`google-services.json` come from the **same Firebase project**, and that the

device has Play Services.



---



## 5 — Push delivery — APNs, admin sending & device verification



### 5.1 Create the APNs key



1. Apple Developer → **Certificates, Identifiers & Profiles → Keys** → `+`

   → name `Jambh Bhakti APNs` → enable **Apple Push Notifications service

   (APNs)** → continue → **Download** the `.p8` (**one download only**) →

   note the **Key ID** and your **Team ID**.

2. Ensure the App ID `com.jambhbhakti.app` has the **Push Notifications**

   capability and that your provisioning profile includes it.

3. Web admin → **Push → Credentials → Apple APNs**:

   - upload the `.p8`

   - **Key ID** and **Team ID** from Apple

   - **Bundle ID**: `com.jambhbhakti.app`

   - **Environment**:

     - `production` for App Store and ad-hoc/TestFlight builds

     - `sandbox` only for development-signed device builds

4. The card must show **APNs configured**.



The key is stored at `backend/storage/push/apns-auth-key.p8` (mode `0600`).

Environment fallback is `APNS_KEY_PATH`, `APNS_KEY_ID`, `APNS_TEAM_ID`,

`APNS_BUNDLE_ID`, `APNS_ENVIRONMENT`.



### 5.2 How sending works



- **Web admin composer** → `POST admin_api.php?action=push_send`

  (`includes/admin_push.php`) → `includes/push_service.php` → FCM HTTP v1 for

  Android, APNs HTTP/2 token auth for iOS.

- Every send is logged in `tbl_notifications_log` with provider, message id,

  recipient count, failed count, status, and error.

- **`push_send` is a broadcast** to every registered device. Choosing a

  category/artist/album/song/link sets the notification data and deep link; it

  does **not** filter the audience. Audience selection is metadata only.

- **`push_history`** backs the history table. **`push_settings`** returns

  credential status and device counts; it never returns secret material.

- Failed tokens are deleted automatically when FCM/APNs report them invalid.



### 5.3 Mobile wiring (receiving)



| Piece | Location | Notes |

|-------|----------|-------|

| Plugin | `mobile/app.json` → `expo-notifications` | Android notification icon/channel config; `googleServicesFile` points at `./google-services.json` |

| Token lifecycle | `mobile/providers/push-provider.tsx` | requests permission with an in-app rationale, gets the native device token, uploads it after login, refreshes on change |

| Token upload | `api.savePushToken(uid, token, platform)` | stores `token` + platform in `tbl_push_tokens` |

| Logout cleanup | `mobile/lib/push/token.ts` + `useAuthStore.logout()` | calls `delete_push_token` before clearing the session |

| Taps/deep links | `push-provider.tsx` | opens the route from notification data (`song_id`, `cat_id`, link) |

| Android permission | manifest via plugin | `POST_NOTIFICATIONS` on Android 13+ |

| iOS capability | entitlements | `aps-environment` must be `production` for release (§5.4) |



> **Push does not work in Expo Go** — use a development build

> (`npx expo run:android`, `npx expo run:ios`, or a CI build).



### 5.4 iOS release entitlement (must stay correct)



`expo-widgets` has a `withPushNotifications` mod that can write

**`aps-environment: development`** unconditionally, overriding `app.json`.

A production/TestFlight binary with the sandbox entitlement cannot receive

production APNs.



`build-ios.yml` checks this (**Verify push entitlement is production**): it

fails release builds and warns on dev builds. If it fails, make the production

entitlement win — add a config plugin after `expo-widgets` that sets

`aps-environment` back to `production`, or reorder so `app.json` applies last.



### 5.5 Verify (in order)



1. **Credentials:** admin Push page shows FCM and/or APNs configured with the

   expected project/Key ID/Team ID.

2. **Registration:** sign in on a physical device → a row appears in

   `tbl_push_tokens` with the native token and the right platform. No row means

   registration has not completed: check permission, Expo Go, missing
   `google-services.json`, network access, session authentication, and database
   errors. The request uses `push_token` for FCM/APNs and `token` for the login
   session. Deploy the backend and updated mobile build together. Registration
   retries on app resume and network recovery. Missing token tables are created;
   legacy `player_id` columns are renamed without deleting existing rows.

3. **Dry run:** validates the payload and credentials without sending.

4. **Real send:** send a test broadcast → history shows `sent`; check device

   receipt with the app backgrounded and foregrounded.

5. **Android not receiving?** service account + `google-services.json` from the

   same project → Play Services present → POST_NOTIFICATIONS granted →

   battery optimization not blocking → dev/release build.

6. **iOS not receiving?** `.p8` Key ID/Team ID/bundle id correct → environment

   matches the build (`sandbox` for dev-signed, `production` for TestFlight/App

   Store) → `aps-environment` is production for release → capability/profile

   include push.



---



## 6 — AdMob — full setup, ads.txt & publisher ID

Three different Google ad identities exist — keep them straight:

| Identity | Format | Where it comes from | Used by |
|----------|--------|--------------------|---------|
| **AdMob App ID** | `ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY` | AdMob → Apps → your app | baked into the **native manifest** (`react-native-google-mobile-ads` plugin in `app.json`) — the SDK refuses to initialize without it |
| **Ad Unit ID** | `ca-app-pub-XXXXXXXXXXXXXXXX/ZZZZZZZZZZ` | AdMob → Ad units | runtime requests (banner/interstitial) |
| **Publisher ID** | `ca-pub-XXXXXXXXXXXXXXXX` (AdSense) / `pub-XXXXXXXXXXXXXXXX` (AdMob account) | AdSense *Account information* / AdMob *Account → Account information* | **ads.txt / app-ads.txt** lines, attribution |

### 6.1 Account & apps

1. <https://admob.google.com> → sign in with a Google account → accept the
   AdMob Terms (publisher account created; **payments profile** required
   before first payout: address + tax info; Google mails a PIN to verify the
   address — earnings are held until verified).
2. **Apps → Add app** → platform **Android** → name `Jambh Bhakti` → package
   name `com.jambhbhakti.app` → *Is the app published?* → answer truthfully
   (not yet) → **Add**. Note the **App ID**.
3. Repeat for platform **iOS** (same bundle id) → second App ID.
4. While in development keep using **Google's test App/Unit IDs** (already
   the committed defaults, prefix `ca-app-pub-3940256099942544`) — never
   click your own live ads (invalid traffic → account ban).

### 6.2 Create ad units

For each app: **Ad units → Add ad unit** → **Banner** and **Interstitial**
(the app renders these two; native fields exist in `tbl_settings` but the
current client only uses banner + interstitial). Copy each unit id.

Units to create (4 total): Android Banner, Android Interstitial, iOS Banner,
iOS Interstitial.

### 6.3 Where every AdMob value goes

**Layer A — build time (native + bundle):**

| Value | File / secret | Status today |
|-------|---------------|--------------|
| Android App ID | `mobile/app.json` → plugin `react-native-google-mobile-ads.androidAppId` + `extra.admobAndroidAppId` | **Google TEST id committed** — replace with your real App ID before the first production build (it is compiled into `AndroidManifest` as `GADApplicationIdentifier`; changing it requires a rebuild) |
| iOS App ID | same plugin → `iosAppId` + `extra.admobIosAppId` | **TEST id committed** — same rule |
| Android unit ids | GitHub secrets `EXPO_PUBLIC_ADMOB_ANDROID_{APP_ID,BANNER,INTERSTITIAL}` + local `mobile/.env` | **set** (still the *test* ids — swap for real ones before launch) |
| iOS unit ids | GitHub secrets `EXPO_PUBLIC_ADMOB_IOS_{APP_ID,BANNER,INTERSTITIAL}` | **missing everywhere** — until they exist, iOS builds fall back to `app.json`/`TestIds` (test ads) |

**Layer B — runtime remote config (wins over build time):**

`tbl_settings` AdMob columns, edited from the **web admin → AdMob settings
card** (same whitelist as legacy `settings.php`, see
`includes/admin_settings.php`):

| Column(s) | Meaning |
|-----------|---------|
| `banner_ad` / `interstital_ad` / `native_ad` | on/off switches (`'true'`/`'false'` strings) |
| `banner_ad_type` / `interstital_ad_type` / `native_ad_type` | `admob` \| `facebook` |
| `banner_ad_id` / `interstital_ad_id` / `native_ad_id` | the AdMob unit ids (what the app actually requests when set) |
| `*_facebook_id` | alternative network ids (unused by the current client) |
| `interstital_ad_click` | cooldown between interstitials |
| `native_position` | native placement |
| `publisher_id` | your AdMob **publisher id** (`pub-…`) — stored/echoed via `app_details` |

Flow: admin saves → `app_details` API emits them →
`mobile/lib/store/slices/configSlice.ts` → `providers/admob-provider.tsx`
(**remote id wins**; build-time id is the fallback; a *test*-prefixed remote
banner id is still rendered even when `banner_ad=false` so dev placements
stay visible; dev builds force Google's test banner).

**Resolution order in the provider:** `__DEV__` test banner → remote
`tbl_settings` → build-time env/app.json → SDK `TestIds`.

### 6.4 UMP consent (EEA/UK)

`providers/admob-provider.tsx` runs the **UMP** flow
(`requestConsentInfoUpdate` → `showConsentFormIfRequired`) **before**
initializing the SDK and **fails open** after an 8-second grace period so a
stall never kills ads. To make the form actually appear for EU traffic:
AdMob console → **Privacy & messaging → UMP** → create the consent message
for the app (and publish the privacy policy URL — `tbl_settings.app_privacy_policy`
/ site `/privacy`). Non-EEA traffic is unaffected either way.

### 6.5 ads.txt (website / AdSense) — with publisher ID

`ads.txt` is an IETF standard hosted at the **root of the domain that sells
the inventory**; ad crawlers read it to verify you own `ca-pub-…`.

1. Get your **AdSense publisher ID**: AdSense → **Account → Settings →
   Account information** → `ca-pub-XXXXXXXXXXXXXXXX`.
   (The committed default `ca-pub-3940256099942544` is **Google's public
   sample id** — replace it in production.)
2. Create **`web/public/ads.txt`** (Next.js serves `public/` at the root, so
   it appears at `https://YOUR-DOMAIN/ads.txt`):

   ```
   # Google AdSense (Jambh Bhakti website)
   google.com, ca-pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
   ```

   - Column 1: `google.com` (system domain), column 2: **your publisher id**,
     column 3: `DIRECT`, column 4: Google's fixed authority tag
     `f08c47fec0942fa0` (a Google constant — never change it).
   - Multiple entries = one line each; a `#` line is a comment.
3. Point AdSense at it: AdSense → **Sites → your site →** confirm it is
   *Ready* (AdSense fetches `/ads.txt` automatically; you can also paste the
   line under *Sites → Edit → ads.txt*).
4. Verify: `curl https://YOUR-DOMAIN/ads.txt` → 200 + the line.
5. Website ad slots: set `NEXT_PUBLIC_ADSENSE_CLIENT` (your `ca-pub-…`),
   `NEXT_PUBLIC_ADSENSE_TEST=false` for production, and one id per slot
   (`NEXT_PUBLIC_ADSENSE_SLOT_{BANNER,SIDEBAR,RAIL,MOBILE}`).
   While `NEXT_PUBLIC_ADSENSE_TEST` is not `false`, a placement without a
   configured slot id falls back to Google's public AdSense **test unit**
   (`ca-pub-3940256099942544` / slot `1234567890`, `data-adtest="on"`) so the
   layout can be reviewed before approval — it never earns and is never
   charged. Set the test flag to `false` in production. See §10.

### 6.6 app-ads.txt (AdMob app inventory) — the app equivalent

Advertisers verify **in-app** inventory through `app-ads.txt` hosted at the
**root of your developer website** (the site listed in the app store
listing):

1. AdMob → **Account → Account information** → copy the **Publisher ID**
   (`pub-XXXXXXXXXXXXXXXX` — AdMob's form; some accounts surface the same
   value as `ca-pub-…`; use exactly what the console shows).
2. Host at **`https://YOUR-DOMAIN/app-ads.txt`** (e.g. a file in
   `web/public/app-ads.txt`):

   ```
   # Google AdMob (Jambh Bhakti Android + iOS apps)
   google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
   ```

3. Verify with Google's **ads.txt app-ads.txt validator** (AdMob → Apps →
   *Manage app-ads.txt* / Google's ads.txt status page) or simply
   `curl https://YOUR-DOMAIN/app-ads.txt`.
4. Keep it live forever; a 404 once crawlers have indexed you de-verifies the
   app.

> `tbl_settings.publisher_id` (§6.3) should store the same AdMob publisher id
> so the backend and every client report one consistent value.

### 6.7 AdMob verification checklist

- [ ] AdMob account created, payments profile + address verified (PIN)
- [ ] Android + iOS **apps** registered (correct package/bundle)
- [ ] 4 **ad units** created (Android/iOS × Banner/Interstitial)
- [ ] Real App IDs written into `mobile/app.json` plugin (+ `extra`) before
      the production build; real unit ids in GitHub secrets **and** (for the
      runtime override) the admin AdMob card
- [ ] `EXPO_PUBLIC_ADMOB_IOS_*` secrets added (§8.4)
- [ ] `ads.txt` live with the AdSense `ca-pub-…` (§6.5)
- [ ] `app-ads.txt` live with the AdMob `pub-…` (§6.6)
- [ ] UMP consent message published (§6.4)
- [ ] Test devices use test ids; production never served by test ids

---

## 7 — Database — fresh install & migrating an existing DB

### 7.1 What exists

| Artefact | Role |
|----------|------|
| `backend/install/database.sql` | **Fresh-install baseline** — full schema + `tbl_settings` seed row (ships **primary keys only**) |
| `backend/install/seed.sql` + `backend/seed.php` | Demo/catalogue data (CLI-only, excluded from deploy) |
| `backend/migrations/*.sql` | **Additive** migrations for DBs created before a feature existed — all idempotent |
| `backend/migrations/add_indexes.sql` | Secondary indexes for every hot query (the baseline does a full table scan without them) |
| `backup.sql` (repo root) | **Empty (0 bytes) — not a backup.** Create real backups (§7.4) |

Migrations are plain SQL files applied by hand — **there is no migration
runner**. `README.md` / `backend/TESTING.md` document the same procedure.

### 7.2 Migration inventory (apply in this order)

| # | File | Creates / changes | Skipped ⇒ | Idempotent? |
|---|------|-------------------|-----------|-------------|
| — | `add_indexes.sql` | ~28 secondary indexes on hot paths + creates `tbl_push_tokens` | slow API (full scans) | Yes (MariaDB ≥10.1.4 `CREATE INDEX IF NOT EXISTS`) |
| 001 | `001_create_tbl_push_tokens.sql` | `tbl_push_tokens` (native token ↔ user_id) | `save_push_token` fails → no per-user push | Yes (`CREATE TABLE IF NOT EXISTS`) |
| 002 | `002_create_tbl_admin_tokens.sql` | `tbl_admin_tokens` (sha256-hashed bearer tokens for the web admin) | web admin login fails (auto-creates on some paths, but apply it) | Yes |
| 003 | `003_create_tbl_notifications_log.sql` | `tbl_notifications_log` (send history for the push composer) | admin push history fails | Yes |
| 004 | `004_create_tbl_user_tokens.sql` | `tbl_user_tokens` (session tokens — the real auth) | **every authenticated API call fails** (`checkSignSalt`) | Yes |
| 005 | `005_create_tbl_admin_password_resets.sql` | admin forgot-password codes (hashed, expiring) | admin password reset unavailable | Yes |
| 006 | `006_add_tbl_users_google_sub.sql` | `tbl_users.google_sub` (VARCHAR, `UNIQUE`, nullable) + index | **Google sign-in unavailable** — api.php logs `run migrations/006…` and returns *"Google sign-in is not available right now"* | Yes (guarded via `information_schema` — MySQL has no `ADD COLUMN IF NOT EXISTS`) |
| 007 | `007_create_tbl_user_password_resets.sql` | listener password-reset codes (sha256 hash, expiry, attempts, single use) | **listener OTP reset unavailable** — `forgot_pass` logs `run migrations/007…` and sends no mail | Yes (`CREATE TABLE IF NOT EXISTS`) |
| 007 | `007_add_tbl_users_avatar_url.sql` | `tbl_users.avatar_url` (nullable) | Google profile avatars unavailable | Yes (guarded via `information_schema`) |
| 008 | `008_push_fcm_apns.sql` | FCM/APNs metadata (`tbl_push_settings`), renames `player_id` → `token`, clears old relay tokens, adds log columns, drops old settings columns | Native push tokens cannot be stored correctly | Mostly — guarded; token table is truncated only on first run |
| 009 | `009_add_mobile_store_urls.sql` | `tbl_settings.play_store_url`, `app_store_url` | Web app card stays hidden; mobile Rate has no store target | Yes (guarded via `information_schema`) |
| 010 | `010_create_tbl_user_playlists.sql` | `tbl_user_playlists`, `tbl_user_playlist_songs` (shared web + mobile playlists) | `CREATE TABLE` fallback runs on first create; apply this so the schema is explicit | Yes (`CREATE TABLE IF NOT EXISTS`) |

> **The 005 rename:** commit `1ae6e93` renamed
> `005_add_tbl_users_google_sub.sql` → `006_…` because `005_create_tbl_admin_password_resets.sql`
> had taken the 005 slot. If an environment already ran the file under its
> **old** name, `google_sub` exists there — running the new `006` is still
> safe (it no-ops), and the new `005` (resets) must be run regardless.

### 7.3 Applying migrations to an **existing** database

Works identically for the local XAMPP DB and the production InfinityFree DB;
only the client differs.

**Option A — mysql CLI (local):**

```bash
# From the repo root. DB name per your backend/.env (README uses online_mp3_app_buyer;
# .env.example shows music_db — use YOUR actual name).
mysql -u root -p online_mp3_app_buyer < backend/migrations/add_indexes.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/001_create_tbl_push_tokens.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/002_create_tbl_admin_tokens.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/003_create_tbl_notifications_log.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/004_create_tbl_user_tokens.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/005_create_tbl_admin_password_resets.sql
mysql -u root -p --default-character-set=utf8mb4 online_mp3_app_buyer < backend/migrations/006_add_tbl_users_google_sub.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/007_add_tbl_users_avatar_url.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/007_create_tbl_user_password_resets.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/008_push_fcm_apns.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/009_add_mobile_store_urls.sql
mysql -u root -p online_mp3_app_buyer < backend/migrations/010_create_tbl_user_playlists.sql
```

**Option B — phpMyAdmin (production / no shell):**

1. Log into the hosting control panel → open **phpMyAdmin**.
2. Select the database in the left tree (name = `DB_NAME` in `backend/.env`).
3. Open the **SQL** tab → paste the **entire contents of one migration file**
   → **Go**. Repeat per file, **in the table order above**.
   - (The **Import** tab + "Choose file" works too; the SQL tab is easier for
     these small files and avoids the host's upload size cap.)
4. phpMyAdmin shows `0 rows affected` / `MySQL returned an empty result set`
   for idempotent no-ops — that is success, not failure.

**Option C — full fresh install** (new environment only):

1. Create the DB (`CREATE DATABASE online_mp3_app_buyer CHARACTER SET utf8mb4`).
2. Import `backend/install/database.sql`.
3. Then still apply **all** migrations (the baseline predates them).

**After any path — required settings fix-ups:**

```sql
-- The API rejects any other package name ("Invalid package name")
UPDATE tbl_settings SET package_name='com.jambhbhakti.app' WHERE id=1;
-- Optional: your AdMob publisher id (§6.3)
UPDATE tbl_settings SET publisher_id='pub-XXXXXXXXXXXXXXXX' WHERE id=1;
```

### 7.4 Back up first

```bash
mysqldump -u root -p --single-transaction online_mp3_app_buyer > backup-$(date +%F).sql
```
In phpMyAdmin: **Export → Quick → SQL → Go**. Keep the file off-repo. The
committed `backup.sql` is empty — do not rely on it.

### 7.5 Verification (run after migrating)

```sql
-- 1. google_sub present (Google sign-in prerequisite)
SHOW COLUMNS FROM tbl_users LIKE 'google_sub';       -- expect 1 row

-- 2. every new table exists
SHOW TABLES LIKE 'tbl_push_tokens';                  -- 1 row
SHOW TABLES LIKE 'tbl_admin_tokens';                 -- 1 row
SHOW TABLES LIKE 'tbl_notifications_log';            -- 1 row
SHOW TABLES LIKE 'tbl_user_tokens';                  -- 1 row
SHOW TABLES LIKE 'tbl_admin_password_resets';        -- 1 row
SHOW TABLES LIKE 'tbl_push_settings';                -- 1 row

-- 3. native token column, old relay columns gone
SHOW COLUMNS FROM tbl_push_tokens LIKE 'token';       -- 1 row
SHOW COLUMNS FROM tbl_settings LIKE 'one%';           -- 0 rows (old relay credentials removed)
SHOW COLUMNS FROM tbl_settings LIKE '%store_url';     -- 2 rows (Play + App Store)

-- 4. indexes landed (expect 28 distinct secondary index names)
SELECT COUNT(DISTINCT INDEX_NAME) FROM information_schema.STATISTICS
 WHERE TABLE_SCHEMA='online_mp3_app_buyer' AND INDEX_NAME<>'PRIMARY';

-- 5. package gate
SELECT package_name FROM tbl_settings WHERE id=1;    -- com.jambhbhakti.app
```

Then the PHP harnesses:

```bash
php backend/tests/api_smoke.php                       # full endpoint smoke
php backend/tests/google_auth_test.php                # Google token verification
php backend/tests/admin_api_smoke.php                 # web-admin BFF
php backend/tests/security_smoke.php                  # regression gate
```

> `api_smoke.php` rate-limits itself (60 req/min/IP). If a re-run reports
> *Rate limit exceeded*, clear the counters:
> `Remove-Item "$env:TEMP\api_rate_*" -Force` (PowerShell) or delete
> `/tmp/api_rate_*` on Linux.

### 7.6 If a migration is missing in production

Symptoms are explicit: `user_google_login` returns the *"not available right
now"* message and writes
`[jambhakti] user_google_login: tbl_users.google_sub missing — run
migrations/006…` to the PHP error log. Every other gap shows up as a SQL
error in the log for the affected endpoint. Migrations are additive-only —
there is nothing to roll back; fix forward by applying the file.

---

### 7.7 Listener password reset (OTP) — configuration & behaviour

The app and site use a **two-step** reset; no password is ever emailed.

| Step | Endpoint | What happens |
|------|----------|--------------|
| 1 | `forgot_pass` `{user_email}` | Generates an 8-char code, stores only its SHA-256 in `tbl_user_password_resets`, emails the code (30-min expiry, single use), then returns the same generic message for every address (no account-enumeration oracle). 3 requests/email + 10/IP per hour. |
| 2 | `reset_password` `{user_email, code, new_password}` | Verifies the code (max 5 wrong attempts, then the code is burned), sets a bcrypt hash, and revokes **every** session of that account. 20 attempts/IP per hour. |

Requirements:

1. Apply `backend/migrations/007_create_tbl_user_password_resets.sql` (§7.3).
   The endpoint also creates the table on demand, but a host whose DB user
   lacks `CREATE` cannot — then no code is stored and no email is sent.
2. Configure SMTP in the **admin panel → Settings → SMTP** (`tbl_smtp_settings`).
   `send_email()` reads only that table (the `SMTP_*` keys in
   `backend/.env.example` are documentation, not an override), so a fresh
   install silently logs `mail skipped: SMTP host/email is not configured`.
   Use an app password for Gmail (`smtp.gmail.com`, port 587, TLS), and set
   SPF/DKIM for your sending domain or Gmail will spam-folder the code.
3. Password rule is **8–200 characters** on both steps; the app's
   `MIN_PASSWORD_LENGTH` is 8 to match (`user_register` has always required 8).

Verification:

```bash
php backend/tests/api_smoke.php    # includes: generic answer, bad code rejected,
                                   # password unchanged by a failed reset
```

Manual: Forgot password → code arrives → wrong code shows *Invalid or expired
code* and the old password still works → right code + new password signs in
(and the old password stops working).

---

## 8 — GitHub Actions — environments & every secret

### 8.1 The four workflows

| Workflow | Trigger | Environment binding | Purpose |
|----------|---------|--------------------|---------|
| `build-apk.yml` | `workflow_dispatch` (inputs: `environment` = dev\|production, `build_type` = debug\|release) | `${{ inputs.environment }}` | APK via Expo prebuild + Gradle |
| `build-aab.yml` | `workflow_dispatch` | `production` (hard-coded) | Signed Play Store AAB (keytool guard → injected signing → jarsigner verify + fingerprint check → artifact) |
| `build-ios.yml` | `workflow_dispatch` (inputs: `build_type` = dev\|release, `signing_mode`, `export_method`) | `release`→`production`, `dev`→`dev` | Simulator `.app` (dev) or signed `.ipa` (release) |
| `deploy-backend.yml` | push to `main` touching `backend/**`, or manual | none (repo secrets) | FTPS sync `backend/` → InfinityFree `/htdocs/` (**excludes `.env`**, tests, install/, seed scripts) |

All four are `workflow_dispatch` except the backend deploy: run builds from
**Actions → pick workflow → Run workflow**.

### 8.2 Environments (already exist)

```
GitHub → Settings → Environments → dev / production
```

- `dev` and `production` both hold their own copies (§8.3); environment
  secrets override repository secrets of the same name.
- Jobs bind environments as shown above; **environment secrets override
  repository secrets of the same name**, which is how per-env values work.

### 8.3 Current state (verified with `gh` on 2026-11-19)

**Repository secrets (10):** `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SALT_KEY`,
`EXPO_PUBLIC_PACKAGE_NAME`, `GOOGLE_SERVICES_JSON_B64`,
`EXPO_PUBLIC_ADMOB_ANDROID_{APP_ID,BANNER,INTERSTITIAL}` (all still Google
**test** ids), `FTP_{SERVER,USERNAME,PASSWORD}`.

**`dev` environment (9):** the same `EXPO_PUBLIC_*` values plus
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`.

**`production` environment (9):** `ANDROID_KEYSTORE_BASE64`,
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS=upload`,
`ANDROID_KEY_PASSWORD`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, and (since 2026-11-20)
`EXPO_PUBLIC_API_URL=https://jambhbhakti.wasmer.app/api.php`,
`EXPO_PUBLIC_SALT_KEY`, `EXPO_PUBLIC_PACKAGE_NAME`. Production no longer
depends on the repository-scope URL. The AAB is signed with the upload key
fingerprinted in §3.4.

**Missing entirely (referenced by workflows but not set anywhere):**

| Secret | Needed by | Notes |
|--------|-----------|-------|
| `GOOGLE_SERVICES_JSON_B64` | apk, aab | base64 of `mobile/google-services.json`; workflows decode it before prebuild (§4.1) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | apk, aab, ios | set on `dev` + `production` (web client of project `election-managment`) |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | apk, aab, ios | **no longer read by the app** (native sign-in identifies the app by package + SHA-1); can be removed once the Android OAuth client exists (§3.4) |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | apk, aab, ios | same value everywhere → repo scope fine |
| `EXPO_PUBLIC_ADMOB_IOS_APP_ID` / `_BANNER` / `_INTERSTITIAL` | ios | iOS builds currently fall back to test ids |
| `EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING` | aab, ios | leave **unset** in `production` (ngrok only); `true` in `dev` |
| `ANDROID_KEYSTORE_BASE64` | aab | base64 of `upload-keystore.jks` (§3.4) |
| `ANDROID_KEYSTORE_PASSWORD` | aab | |
| `ANDROID_KEY_ALIAS` | aab | `upload` if you used the command in §3.4 |
| `ANDROID_KEY_PASSWORD` | aab | |
| `IOS_TEAM_ID` | ios (release) | Apple Developer → Membership |
| `IOS_CERTIFICATE_BASE64` | ios (manual mode) | Apple **Distribution** `.p12` |
| `IOS_CERTIFICATE_PASSWORD` | ios (manual mode) | export password of the `.p12` |
| `IOS_PROVISIONING_PROFILE_BASE64` | ios (manual) | main app `.mobileprovision` |
| `IOS_PROVISIONING_PROFILE_WIDGET_BASE64` | ios (manual) | **widget target** profile (`com.jambhbhakti.app.ExpoWidgetsTarget`) |
| `IOS_ASC_KEY_ID`, `IOS_ASC_ISSUER_ID`, `IOS_ASC_KEY_P8_BASE64` | ios (automatic mode + export) | App Store Connect API key |

### 8.4 What goes in which scope

| Scope | Secrets | Why |
|-------|---------|-----|
| **Repository** | `EXPO_PUBLIC_SALT_KEY`, `EXPO_PUBLIC_PACKAGE_NAME`, `GOOGLE_SERVICES_JSON_B64`, `EXPO_PUBLIC_ADMOB_ANDROID_*`, `EXPO_PUBLIC_ADMOB_IOS_*`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `FTP_*` | identical for every build |
| **`dev` env** | `EXPO_PUBLIC_API_URL` (ngrok/localhost URL), `EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING=true`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` (debug-SHA-1 client) | dev-only values |
| **`production` env** | `EXPO_PUBLIC_API_URL` (**real domain**, e.g. `https://YOUR-DOMAIN/api.php` — never ngrok: it gets baked into the binary), `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` (release-SHA-1 client), `ANDROID_KEYSTORE_*` (×4), `IOS_*` (×8) | production-only values |

> ℹ️ `EXPO_PUBLIC_API_URL` still exists at repository scope with the old dev
> tunnel, but the `dev` and `production` environments each define their own
> value, so it no longer reaches a build. **Production:**
> `https://jambhbhakti.wasmer.app/api.php`. **Dev:** localhost/LAN/ngrok.
> `build-aab.yml` now fails the build if the production URL is empty,
> `localhost`, or an ngrok host.

### 8.5 Adding secrets

**Web UI:** Settings → Secrets and variables → *(Actions | Environments)* →
`dev`/`production` → **Add secret** (name + value, no quotes).

**gh CLI** (authenticated as an admin):

```bash
# Repository scope
gh secret set GOOGLE_SERVICES_JSON_B64              -b "$(base64 -w0 mobile/google-services.json)"
gh secret set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID      -b "xxxx.apps.googleusercontent.com"
gh secret set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID      -b "yyyy.apps.googleusercontent.com"
gh secret set EXPO_PUBLIC_ADMOB_IOS_APP_ID          -b "ca-app-pub-REAL~REAL"
gh secret set EXPO_PUBLIC_ADMOB_IOS_BANNER          -b "ca-app-pub-REAL/REAL"
gh secret set EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL    -b "ca-app-pub-REAL/REAL"

# dev environment
gh secret set EXPO_PUBLIC_API_URL                   --env dev -b "https://countdown-rocket-hatred.ngrok-free.dev/api.php"
gh secret set EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING --env dev -b "true"
gh secret set EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID  --env dev -b "debug-client-id.apps.googleusercontent.com"

# production environment
gh secret set EXPO_PUBLIC_API_URL                   --env production -b "https://jambhbhakti.wasmer.app/api.php"
gh secret set EXPO_PUBLIC_SALT_KEY                  --env production -b "<same as API_SALT_KEY>"
gh secret set EXPO_PUBLIC_PACKAGE_NAME              --env production -b "com.jambhbhakti.app"
gh secret set EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID  --env production -b "release-client-id.apps.googleusercontent.com"
gh secret set ANDROID_KEYSTORE_BASE64               --env production -b "$(base64 -w0 upload-keystore.jks)"
gh secret set ANDROID_KEYSTORE_PASSWORD             --env production
gh secret set ANDROID_KEY_ALIAS                     --env production -b "upload"
gh secret set ANDROID_KEY_PASSWORD                  --env production
gh secret set IOS_TEAM_ID                           --env production -b "APPLETEAMID"
gh secret set IOS_CERTIFICATE_BASE64                --env production -b "$(base64 -w0 distribution.p12)"
gh secret set IOS_CERTIFICATE_PASSWORD              --env production
gh secret set IOS_PROVISIONING_PROFILE_BASE64       --env production -b "$(base64 -w0 app.mobileprovision)"
gh secret set IOS_PROVISIONING_PROFILE_WIDGET_BASE64 --env production -b "$(base64 -w0 widget.mobileprovision)"
gh secret set IOS_ASC_KEY_ID                        --env production -b "KEYID12345"
gh secret set IOS_ASC_ISSUER_ID                    --env production -b "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
gh secret set IOS_ASC_KEY_P8_BASE64                 --env production -b "$(base64 -w0 AuthKey_KEYID12345.p8)"

gh secret list                    # repo scope
gh secret list --env production   # production env
```

`base64 -w0` is GNU; on macOS use `base64 -i file`; on PowerShell:
`[Convert]::ToBase64String([IO.File]::ReadAllBytes('C:\path\file'))`.
The iOS workflow decodes with **`base64 -D`** (BSD) since it runs on macOS;
the Linux Android workflows use `base64 -d` — the values are standard base64
either way.

### 8.6 Generating the iOS signing material (manual mode)

1. **CSR:** macOS Keychain Access → Certificate Assistant → **Create a
   Certificate Signing Request** → save `csr.pem` (email + name; leave key
   pair empty if you already have one).
2. **Certificate:** Apple Developer → Certificates → `+` → **Apple
   Distribution** (App Store / ad-hoc) → upload CSR → download `distribution.cer`
   → double-click to import into the login keychain → Keychain → find it →
   **Export** as `distribution.p12` **with a password**.
3. **App ID:** Identifiers → `+` → App IDs → Bundle ID `com.jambhbhakti.app` →
   enable **Push Notifications** (and the capabilities you ship). The widget
   extension gets its own App ID: `com.jambhbhakti.app.ExpoWidgetsTarget`.
4. **Profiles** (two!): Profiles → `+` → **Ad Hoc** (for `export_method:
   ad-hoc`; register device UDIDs first, or **App Store** profile when
   exporting `app-store`) → select each App ID → download → `.mobileprovision`
   files. One for the app, one for the widget.
5. **Devices:** register every test device's UDID (Xcode → Devices window, or
   `xcrun devicectl list devices`) before creating ad-hoc profiles.
6. **Automatic mode alternative:** create an **App Store Connect API key**
   (App Store Connect → Users and Access → Integrations → API → `+` → role
   *App Manager* or higher → download `AuthKey_….p8` **once** → note Key ID
   + Issuer ID). The workflow then signs with Xcode's
   `-allowProvisioningUpdates` + those credentials and manages profiles
   itself. `signing_mode: automatic` is the least-maintenance option once the
   Apple account has the bundle id + push capability registered.

### 8.7 Getting the CI debug SHA-1 (for the dev Android OAuth client)

Debug builds are signed with the React Native default debug key (alias
`androiddebugkey`, store/key password `android`). `expo prebuild` writes it to
`mobile/android/app/debug.keystore`; a bare RN project keeps it at
`~/.android/debug.keystore`. Read its SHA-1 with:

```bash
keytool -list -v -keystore mobile/android/app/debug.keystore \
  -alias androiddebugkey -storepass android 2>/dev/null | grep -A1 "SHA1:"
```

That certificate is shared by every RN project, which is why the CI value is
stable; the one this repo's CI produced on 2026-11-19 is in §3.4.

`build-apk.yml` now runs this itself (**"Print debug signing SHA-1"**, after
the Gradle build), and `build-aab.yml` prints the **upload** key's SHA-1 in
its "Prepare release signing" step — so you never have to add a temporary
step. Dispatch the build, open the job log and read the `SHA1:` line.

**Which one to use:** the AAB/upload-key SHA-1 is the one that matters for
Play-distributed builds (and it is stable — the keystore is yours, so keep it).
Debug builds use the **React Native default debug key** that `expo prebuild`
puts at `mobile/android/app/debug.keystore`; its fingerprint is the same on
every machine and every CI run:

```
SHA1: 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
SHA256: FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C
```

Register this SHA-1 on a **debug/development** Android OAuth client
(package `com.jambhbhakti.app`) and use its client id in the `dev` environment.
The release AAB needs a **separate** Android client built from the upload
keystore's SHA-1 (§3.4, `A3:99:EF:…:DB`) — the secrets for that key are now
on the `production` environment, so the AAB build signs correctly.

Create the Android OAuth client with the correct fingerprint (§3.4) and put
**its** client id in the matching environment secret.

### 8.8 Run matrix & practical limits

| Goal | Workflow + inputs |
|------|-------------------|
| Dev APK on a device | `build-apk.yml` → environment `dev`, build_type `debug` |
| Play Store upload | `build-aab.yml` (production only) → artifact `app-release.aab` |
| iOS simulator build (no signing) | `build-ios.yml` → `build_type: dev` |
| iOS ad-hoc `.ipa` | `build-ios.yml` → `release`, `signing_mode: manual`, `export_method: ad-hoc` |
| iOS App Store `.ipa` | `build-ios.yml` → `release`, `manual`, `app-store` (or `signing_mode: automatic`) |
| Backend deploy | automatic on push to `main` under `backend/`, or run `deploy-backend.yml` manually |

Repo is **private on GitHub Free**: Linux minutes are cheap, **macOS counts
10×** — budget roughly **~6 iOS builds per month** on the free allowance.
Android builds are Linux (cheap). The workflows self-clean disk (GitHub's
~20 GB free fills during Expo prebuild + Gradle).

---

## 9 — Production backend `.env` (Wasmer)

**Live backend:** `https://jambhbhakti.wasmer.app/api.php` (PHP 8.3 WASI
package, `backend/wasmer.toml`; `?health=1` returns
`{"status":"ok","database":"connected"}`).

`deploy-backend.yml` still FTPS-syncs `backend/` to InfinityFree `/htdocs/`;
that host is **not** the live backend. Deploying to Wasmer is a separate

action (`wasmer deploy` from `backend/`, or the Wasmer dashboard) — confirm
which one you use before relying on the FTP workflow. Either way `.env` is
excluded — it must already exist on the host and is never overwritten.

**Create `htdocs/.env`** by copying `backend/.env.example` and filling it:

| Key | Production value | Notes |
|-----|------------------|-------|
| `DB_HOST` | `sqlNNN.infinityfree.com` | from the hosting client area — **never `localhost`**; `includes/env.php` reports *"must be sqlNNN.infinityfree.com"* if wrong |
| `DB_USER` / `DB_PASSWORD` / `DB_NAME` | hosting-provided | DB password ≠ hosting login password |
| `API_SALT_KEY` | **same value as `EXPO_PUBLIC_SALT_KEY`** | request signing; mismatch = every call rejected |
| `API_PACKAGE_NAME` | `com.jambhbhakti.app` | must equal `tbl_settings.package_name` and the built app |
| `GOOGLE_CLIENT_IDS` | all four+ client ids, comma-separated (§3.6) | **empty = Google sign-in OFF** |
| `STREAM_SECRET` | `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` | **no fallback** — `stream.php`/`api.php` fail loudly if unset (the old value was committed once; never reuse it) |
| `TRUSTED_PROXIES` | empty (or your CDN/proxy IPs) | only these may set `X-Forwarded-For`; empty + direct access = correct. **Not** ngrok unless ngrok is genuinely in front |
| `CORS_ALLOW_LAN_DEV` | `false` | dev only |
| `APP_DEBUG` | `false` | `true` leaks DB_HOST + env key names |
| `FCM_SERVICE_ACCOUNT_PATH` | optional absolute path | fallback when no JSON was uploaded in the admin (§4.2) |
| `FCM_PROJECT_ID` | optional | override the project id from the service account |
| `APNS_KEY_PATH` | optional absolute path | fallback when no `.p8` was uploaded in the admin (§5.1) |
| `APNS_KEY_ID` / `APNS_TEAM_ID` / `APNS_BUNDLE_ID` | optional | APNs token-auth metadata |
| `APNS_ENVIRONMENT` | `production` or `sandbox` | must match the build’s signing |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_ENCRYPTION` | e.g. `smtp.gmail.com` / `587` / your address / **Gmail app password** / `tls` | needed for admin forgot-password (005) + user emails; also stored in `tbl_smtp_settings` |
| `APP_NAME` | `Jambh Bhakti` | |
| `APP_URL` | `https://YOUR-DOMAIN` | canonical/links |
| `FILE_MANAGER_ACCESS_KEY` | **leave empty** (disabled) | never expose the file manager in production |

**After creating it:**

1. Confirm the file exists where `connection.php` looks:
   `htdocs/.env` (it logs `htdocs/.env found` vs `MISSING` in diagnostics).
2. Hit `https://YOUR-DOMAIN/api.php?health=1` → JSON, no PHP errors.
3. Run `php backend/tests/api_smoke.php https://YOUR-DOMAIN/api.php`.
4. If DB errors appear, temporarily set `APP_DEBUG=true`, re-test, **then set
   it back to `false`**.

**Local backend `.env`:** same keys, localhost values — see §1 quick start
(`DB_HOST=localhost`, `DB_USER=root`, tunnel via `start-backend.bat`).

---

## 10 — Web (Next.js) environment & deploy

No CI workflow deploys `web/` — deploy through your host (Vercel import of
the repo, or `npm run build && npm start` on a Node host). The two backend
URLs **default to the deployed Wasmer backend** in code, so a deploy with no
env vars still reads the live database; set `API_URL` /
`ADMIN_API_URL` (or the `NEXT_PUBLIC_*` equivalents) only to override them,
e.g. `http://localhost:8000/...` for local PHP development. Set these in the
platform's **environment variables** (and locally in `web/.env.local`):

| Key | Production value | Purpose |
|-----|------------------|---------|
| `API_URL` / `NEXT_PUBLIC_API_URL` | `https://jambhbhakti.wasmer.app/api.php` | catalogue/player/auth calls (this is now the code default) |
| `ADMIN_API_URL` / `NEXT_PUBLIC_API_BASE` | `https://jambhbhakti.wasmer.app/admin_api.php` | admin BFF calls (also the code default) |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR-DOMAIN` | canonical/OG/sitemap (defaults to `https://music.jambhbhakti.com` if unset!) |
| `NEXT_PUBLIC_ADS_ENABLED` | `true` | build-time ad master switch |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | the **Web** OAuth client id (§3.3) | empty hides the Google button |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | your `ca-pub-…` (§6.5) | currently Google's **sample** id |
| `NEXT_PUBLIC_ADSENSE_TEST` | `false` in production (`true` adds `data-adtest`) | |
| `NEXT_PUBLIC_ADSENSE_SLOT_{BANNER,SIDEBAR,RAIL,MOBILE}` | one ad unit id each | a placement with no id renders nothing |

Deploy checklist:

- [ ] `web/public/ads.txt` live (§6.5) and `app-accounts`/`app-ads.txt` if
      you host it here (§6.6)
- [ ] CSP: already allows `accounts.google.com` + AdSense origins
      (`web/proxy.ts`) — no action
- [ ] Admin login works (BFF cookie) and SMTP is configured for the
      forgot-password flow
- [ ] `npm run typecheck && npm run lint && npm run build` green before
      deploying (repo convention)

---

## 11 — Master setup order (checklist)

Ordered so each step's outputs feed the next. Estimated sequential time for
a first-time setup: 3–5 hours.

**A. Foundations**
- [ ] Clone repo; `cd mobile && npm install` (npm only)
- [ ] Create `backend/.env` from example (local DB) → import
      `backend/install/database.sql` → apply **all migrations** (§7.3) →
      fix `tbl_settings` (§7.3) → `php backend/tests/api_smoke.php` green
- [ ] Start backend (`start-backend.bat`) + verify
      `api.php?health=1`

**B. Google Cloud (§3)**
- [ ] Project + OAuth consent (scopes `openid,email,profile`, test users)
- [ ] **Generate the release keystore first** (§3.4) — you need its SHA-1
- [ ] Web client id → origins
- [ ] Android client id(s): release SHA-1 (+ debug SHA-1 from CI once run)
- [ ] iOS client id (bundle + Team)
- [ ] `GOOGLE_CLIENT_IDS` in `backend/.env` (all ids) → redeploy `.env` (§9)
- [ ] `php backend/tests/google_auth_test.php` green

**C. Firebase (§4)**
- [ ] Firebase project + Android app `com.jambhbhakti.app`
- [ ] `google-services.json` downloaded to `mobile/` (never committed) and
      `GOOGLE_SERVICES_JSON_B64` set for CI (§4.1)
- [ ] Service account JSON uploaded in **web admin → Push → Credentials**
      (or `FCM_SERVICE_ACCOUNT_PATH`) (§4.2)

**D. APNs & push delivery (§5)**
- [ ] APNs `.p8` + Key ID + Team ID + bundle id uploaded, environment matches
      the build (§5.1)
- [ ] App ID has the Push Notifications capability and the profile includes it
- [ ] Test push received on a real Android and iOS device (§5.5)
- [ ] Fix the `aps-environment` plugin order **before** any iOS release
      build (§5.4)

**E. AdMob (§6)**
- [ ] AdMob account + payments profile
- [ ] Register Android + iOS apps → real App IDs → `mobile/app.json`
      plugin (+ `extra`) — commit this before the production build
- [ ] 4 ad units → ids into GitHub secrets + admin AdMob card
- [ ] `ads.txt` (AdSense `ca-pub`) + `app-ads.txt` (AdMob `pub`) live
- [ ] UMP consent message published

**F. GitHub (§8)**
- [ ] Add every **missing** secret per the §8.4 scope table (§8.5 commands)
- [ ] Move/add `production` `EXPO_PUBLIC_API_URL` (real domain)
- [ ] `gh secret list` matches the §8.3 checklist

**G. Production backend (§9)**
- [ ] Confirm the Wasmer deployment is current with `main` (the FTP workflow
      targets InfinityFree, not Wasmer)
- [ ] `.env` present on Wasmer with `API_SALT_KEY`, `API_PACKAGE_NAME`,
      `GOOGLE_CLIENT_IDS`, `STREAM_SECRET`, SMTP keys, optional FCM/APNs paths (§9)
- [ ] Migrations applied **on the production DB** (§7.3/§7.5) + backup taken
- [ ] Health + smoke tests against `https://jambhbhakti.wasmer.app/api.php`

**H. Web (§10)**
- [ ] Deploy + env vars + ads.txt + Google button verified

**I. First builds**
- [ ] `build-apk.yml` dev/debug → install → Google sign-in, ads, push all
      verified on device
- [ ] `build-aab.yml` → download artifact → `jarsigner -verify` step green →
      upload to Play Console
- [ ] `build-ios.yml` dev → simulator; then release/manual → `.ipa` →
      TestFlight/devices

---

## 12 — Troubleshooting catalog

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Google button missing in a CI build | `EXPO_PUBLIC_GOOGLE_*` secret unset → inlined empty → `isGoogleSignInConfigured()` false | add the secrets (§8.4), rebuild |
| “Google sign-in is not available right now…” | migration 006 missing on that DB | §7.3 + §7.5 |
| “Invalid audience” / token rejected | client id not in `GOOGLE_CLIENT_IDS`, or `.env` not updated on server | §3.6, §9 |
| Google *signature does not match* | SHA-1 mismatch | §3.4 (debug vs release client per env) |
| 429 on sign-in | 30/15min/IP limiter | wait; fix `TRUSTED_PROXIES` if proxied |
| “Invalid package name” from API | whitespace/padded secret or mismatched `package_name` | secrets are trimmed by CI — check `tbl_settings.package_name`, `API_PACKAGE_NAME`, `EXPO_PUBLIC_PACKAGE_NAME` are all `com.jambhbhakti.app` |
| Every API call unauthorized | `EXPO_PUBLIC_SALT_KEY` ≠ `API_SALT_KEY`, or migration 004 missing | §9, §7.3 |
| Push: Android never receives | FCM service account not uploaded / wrong Firebase project / missing `google-services.json` / Expo Go build | §4.1–4.3, §5.5 |
| Push: iOS release blocked by build | `aps-environment` = `development` (expo-widgets mod) | §5.4 — build-ios fails on purpose |
| iOS build: “No provisioning profile for widget” | widget profile secret missing/wrong | §8.6 — both profiles required |
| iOS build: entitlement guard fails on dev | warning only — expected until §5.4 fixed | fix plugin order |
| Ads: SDK not initialized warning | `GADApplicationIdentifier` missing → plugin app id still test/blank | §6.3 Layer A, rebuild native |
| Ads: banner empty in production | remote `tbl_settings` id invalid, or `banner_ad=false` with a real id | admin AdMob card |
| Ads: no fill on real ids in dev | normal — dev forces test banner; real ids only matter in release | — |
| Website ads missing | `NEXT_PUBLIC_ADSENSE_SLOT_*` empty, or `NEXT_PUBLIC_ADS_ENABLED=false` | §10 |
| AdSense “ads.txt not found” | file missing from `web/public/` or deploy not live | §6.5 |
| Backend deploy succeeded but API says env missing | `.env` excluded from deploy by design | create on host (§9) |
| `npm ci` fails on a runner | workflows use `npm install`; lockfile is `package-lock.json` — do not introduce pnpm/yarn | AGENTS.md lock |
| ngrok interstitial error (`ERR_NGROK_6024`) | missing skip header locally | `EXPO_PUBLIC_NGROK_SKIP_BROWSER_WARNING=true` (dev only) |
| Rate limit on smoke tests | `api_rate_*` counters in temp | clear them (§7.5) |

---

## 13 — Security rules & known gaps

### Rules (from `AGENTS.md`, non-negotiable)

1. Never commit `.env` files, real API keys, `google-services.json`,
   `GoogleService-Info.plist`, keystores, `.p8`/`.p12`, provisioning
   profiles, or the Firebase service account JSON.
2. Use **Google test ad IDs** in development; rotate anything exposed.
3. `EXPO_PUBLIC_*` values are public by construction — treat them as
   configuration, not secrets; real auth is the session token
   (`tbl_user_tokens`, hash-only).
4. The **FCM service account**, **APNs `.p8` key**, and `STREAM_SECRET` are
   the credentials that most damage the backend if leaked — rotate
   immediately if exposed (push: upload a new credential in the admin and
   delete the old key upstream; `STREAM_SECRET`: regenerate and redeploy
   `.env`, all signed stream URLs die).

### Known gaps at the time of writing (fix as you go)

| # | Gap | Action |
|---|-----|--------|
| 1 | **No Android release keystore exists anywhere** — AAB workflow will fail its keytool guard by design | generate + back up (§3.4), add the 4 `ANDROID_*` secrets |
| 2 | ~~`EXPO_PUBLIC_API_URL` (repo scope) = ngrok dev tunnel~~ | **fixed 2026-11-20:** `production` env secret = `https://jambhbhakti.wasmer.app/api.php`; AAB build now rejects localhost/ngrok URLs |
| 3 | `EXPO_PUBLIC_GOOGLE_*` (3) and `EXPO_PUBLIC_ADMOB_IOS_*` (3) secrets **not set** | §8.3/§8.4 |
| 4 | `mobile/app.json` still carries **test** AdMob App/Unit IDs (plugin + `extra`) | replace with real ids before the production build (§6.3) |
| 5 | `expo-widgets` clobbers `aps-environment` → **iOS release build fails** until plugin order is fixed | §5.4 |
| 6 | Root `.gitignore` may not cover `*.jks`/`*.keystore`, `*.p8`, `*.mobileprovision` (mobile push files are covered) | add entries before the first release build |
| 7 | iOS rich notification images need a Notification Service Extension | add one when image pushes on iOS become a requirement |
| 8 | `backup.sql` at repo root is empty (0 bytes) | take real backups (§7.4) |
| 9 | Post-InfinityFree drift: `deploy-backend.yml` still uploads to InfinityFree while the live backend is Wasmer | decide on one target (§9) or add a Wasmer deploy job |
| 10 | Default admin credentials documented as `admin/admin` in README | change on first production login (forgot-password flow needs SMTP, migration 005) |

---

*Document generated from the repository state of 2026-11-19 (commit
`1ae6e93`). When a value here drifts from the code, the `.env.example`
files, the workflows and `backend/includes/*` are the source of truth.*
