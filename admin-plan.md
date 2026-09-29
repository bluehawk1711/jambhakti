# Jambhakti — Backend & Admin Panel Review + Premium Admin Rebuild Plan

**Date:** 2026-09-28
**Scope:** `backend/` (PHP 7.4 + MySQL), current PHP admin panel, `web/` scaffold
**Motivation:** Previous published build had 18+ ads and spammy notifications — biggest turnoff
for a bhajan app. Verify the rework contains nothing resembling it, and plan a premium
admin dashboard.
**Companion docs:** `plan.md` (deep mobile/backend remediation), `plan-legacy.md`

---

## Decisions (confirmed)

| Decision | Choice |
|---|---|
| Ads / AdMob | **Leave as-is** — test IDs serve Google test ads; the plumbing is gated by remote flags and is not the source of the old problem. Optional hygiene items below (non-blocking). |
| Admin panel | **Rebuild in `web/`** (Next.js 16 + shadcn/ui) against a **thin PHP admin REST API** that reuses existing upload/thumb/import/OneSignal logic. |
| Push notifications | **Fix as a manual composer** — compose, target, preview, send history. Manual only, never automated. |

---

# Part 1 — Review Report

## 1.1 Ads & notification audit — verdict

**NO ad spam and NO notification spam exists in this codebase.** The old app's problem is
not reproduced here.

**Searches run (full repo):** `admob|adsense|interstitial|ca-app-pub|pagead2|googlesyndication|
popunder|doubleclick|ad_slot|dfp` and `onesignal|push.?notification|fcm|webpush|schedule|cron`.

### Ad inventory (complete — nothing hidden)

| Surface | Finding | Evidence |
|---|---|---|
| Backend/admin web pages | **Zero ads** — no AdSense, no popups, no ad scripts, no redirect JS | full-repo search: only vendor jQuery/CKEditor libs matched |
| API responses | Ad **config passthrough only** (flags + IDs), no ad content injected | `backend/api.php:2365-2384` |
| Mobile banner | **Exactly 1 placement** (Home); renders `null` unless remote flag ON + unit ID present | `mobile/app/(tabs)/(home)/index.tsx:389`, `mobile/components/AdBanner.tsx:18` |
| Mobile interstitial | **Exactly 1 trigger** — every Nth track change (min 2, default 5), never on first track, only if remote flag ON | `mobile/providers/admob-provider.tsx:136-140` |
| Native ads | **Config fields exist but NO native ad is ever rendered** — no component exists | `mobile/lib/store/slices/configSlice.ts:16-18` only |
| Notification spam | **Impossible** — admin "Send" handler is commented out (`backend/send_notification.php:68-167`); `send_notification()` helper has **zero callers** (`backend/includes/function.php:243`). No cron, no scheduler, no auto-push anywhere | grep `cron|schedule` = vendor JS only |
| Mobile push | OneSignal asks OS permission **once on launch**, registers token — no local/scheduled notifications; `expo-notifications` installed but never imported | `mobile/providers/onesignal-provider.tsx:51` |

### Findings worth knowing (no action required per decision)

1. **Fresh installs seed ads ENABLED** — `backend/install/database.sql:380` sets
   `interstital_ad='true'`, `banner_ad='true'`, `interstital_ad_click='5'` with Google
   **test** IDs. `settings.php` "Admob Settings" tab has live toggles.
2. **AdMob consent (UMP) form pops once at app launch** whenever the SDK initializes
   (app IDs set in `mobile/app.json:15-20`) — even if both ad flags are off
   (`mobile/providers/admob-provider.tsx:94-115`).
3. **AGENTS.md locks "Ads: AdMob"** (`AGENTS.md:324`); `plan.md` Phase 1 A2/A3 wired ads
   to work — that wiring is done and functional.

### Optional ads hygiene (non-blocking)

- Flip `interstital_ad`/`banner_ad` to `'false'` in `backend/install/database.sql:380`.
- Note the UMP consent form still appears once at launch (`admob-provider.tsx:94-115`).

## 1.2 Backend review

**Solid (verified by reading):** prepared statements in `checkSignSalt`/user lookups,
package + MD5 request signing, 60 req/min IP rate limiter, payload size cap (100KB),
bcrypt + rate-limited admin login (`login_db.php`), `session_regenerate_id`, session
guard on every admin page (`includes/session_check.php`), CORS origin whitelist
(`includes/cors.php`), HMAC-signed stream URLs with 1h expiry (`api.php:99`, `stream.php`).

**Issues that matter (beyond `plan.md`):**

| # | Issue | Where |
|---|---|---|
| B1 | **SQL injection** — `$_GET['filterByYear']` interpolated raw into SQL | `backend/home.php:56-63` (admin-only, still bad) |
| B2 | **Reflected XSS** — same param echoed unescaped into page/JS | `backend/home.php:285` |
| B3 | **No CSRF tokens on any admin form** (settings, delete, user mgmt) | all `backend/*.php` forms |
| B4 | `error_reporting(0)` hides real failures | `backend/includes/connection.php:2` |
| B5 | `Insert()`/`Update()` helpers use escaping, not prepared statements — used by all admin CRUD | `backend/includes/function.php:38-80` |
| B6 | Dev artifacts in deployable root: `check_count.php` (unauth DB probe), `verification.php`, `seed.php`, `import_songs.php`, stale `includes/app.default` (old api.php copy) | `backend/` |
| B7 | `.env` untracked ✅ but API salt hardcoded `"viaviweb"` (`function.php:310`) and stream secret hardcoded (`api.php:99`, `stream.php:36`) | |
| B8 | **Broken feature:** admin "Send Notification" button posts to a dead handler — push cannot be sent at all | `send_notification.php:169` vs form at `:246` |

## 1.3 Current admin panel review

**Stack:** 25 PHP pages on a 2016-era "flat-admin" **Bootstrap 3** template — jQuery,
DataTables, CKEditor 4, SweetAlert, select2, 4 theme CSS files, inline styles
(`includes/header.php:18-31`).

- **Dashboard** (`home.php`): 9 static count cards + one Google Charts line chart
  (monthly registrations) + SMTP warning. No activity feed, no top songs, no health view.
- **CRUD pages**: card grids with checkboxes (songs), plain tables (others),
  `pagination.php` include, image-based enable/disable buttons (`manage_mp3.php:289-297`).
- **Settings**: 6 tabs in one 707-line file (App / Download / **Admob** / API / Privacy /
  App Update) — `settings.php:195-201`.
- **No**: roles/permissions, audit log, global search, dark mode, responsive layout,
  empty states, toasts, skeletons, drag-drop upload, rich bulk edit.

It looks like an undermade website because it *is* — an old purchased template
(Viaviwebtech/Envato) with forms bolted on.

**`web/` is already prepared for exactly this:** Next.js 16 + Tailwind 4 +
**shadcn/ui (base-mira)** + `shadcn` CLI + hugeicons + next-themes, freshly scaffolded
(`components.json`), currently holding only `button.tsx`.

---

# Part 2 — Premium Admin Rebuild Plan

## Architecture

```
web/ (Next.js 16 + Tailwind 4 + shadcn/ui)        ← NEW premium dashboard
   │  fetch, JSON, Bearer token (httpOnly cookie)
   ▼
backend/admin_api.php (NEW, thin REST layer)       ← reuses existing PHP logic
   │  prepared statements, validate_upload(), create_thumb_image(),
   │  import logic, OneSignal send(), tbl_admin bcrypt auth
   ▼
MySQL (existing schema — no changes required initially)
```

- **Keep the old PHP admin running** until the new one reaches parity, then retire it
  (no big-bang; old admin stays as fallback during transition).
- **Auth:** `POST /admin_api.php?action=login` reuses the `tbl_admin` bcrypt check from
  `login_db.php`, returns an HMAC token (stored in `tbl_admin_tokens`, expiry + revoke).
  Next.js keeps it in an httpOnly cookie and forwards it as `Bearer`. Existing
  `session_check.php` logic is mirrored as a `require_token()` helper.
- **CORS:** add `http://localhost:3000` (+ prod domain) to `includes/cors.php` whitelist —
  already supported.
- ⚠️ `web/AGENTS.md` warns Next 16 differs from training data — **read
  `node_modules/next/dist/docs/` before writing any Next code**.
- ⚠️ Repo lock says **npm**, but `web/` has a `pnpm-lock.yaml` — standardize on npm
  (delete pnpm lock) unless an exception is wanted.

## API surface (one new file, ~10 groups)

| Group | Endpoints |
|---|---|
| auth | login, logout, me, change-password |
| stats | `dashboard` → counts + 30-day registration series + top songs by views + recent users + pending suggestions/reports + API health + SMTP status |
| content | categories, artists, albums, **songs** (CRUD, bulk status/delete, CSV/ZIP import), playlists, banners |
| users | list/search, enable/disable, delete |
| moderation | reports, suggestions (list, resolve, dismiss) |
| settings | app, download, admob, api, privacy, app-update, smtp (same fields `settings.php` handles today) |
| notifications | send (OneSignal), history (new `tbl_notifications_log`) |
| uploads | multipart image endpoint (reuses `validate_upload` + thumbnailing) |

Every write endpoint: token required + input validated (port `cleanInput`/`validate_upload`),
replacing the CSRF-less form posts.

## UI plan (the "premium dashboard" part)

**Shell** — collapsible sidebar with grouped nav (Content / Community / System), topbar
with ⌘K global search, dark/light toggle (`next-themes` installed), admin menu,
breadcrumbs. Animated, responsive, mobile-friendly.

**Dashboard** — KPI stat cards (Total Users, Songs, Plays, Pending Reports/Suggestions)
with sparklines; area chart of registrations (replaces the Google Chart); Top 10 Songs
table with thumbnails; Recent activity feed (new users, suggestions); system health strip
(API health endpoint + SMTP configured?). All data from the single `dashboard` endpoint.

**Content** — songs as the flagship module: server-paginated **shadcn DataTable**
(search, sort, column filter, row selection, bulk enable/disable/delete, column
visibility) + grid/list toggle with cover art and inline preview; drag-drop upload with
progress; bulk import wizard. Categories/artists/albums/playlists/banners reuse the same
table primitive.

**Forms** — react-hook-form + zod (validated schemas, inline errors, unsaved-changes
guard), image fields with crop/preview, CKEditor → modern lightweight rich text only
where needed (app description/privacy).

**Settings** — vertical section nav (App, Download, AdMob, API, Privacy, App Update,
SMTP) with live preview pane; SMTP test button.

**Push composer (fixed)** — title/message/image with **live phone-style notification
preview**, targeting selectors (All / Category / Artist / Album / Song / link) reusing
`getData.php` search, and a **Send history table** (`tbl_notifications_log`: date, title,
target, recipients, status). Manual only — no scheduling (matches the no-spam promise).

**Craft** — toasts (`sonner`), skeletons everywhere, friendly empty states, confirm
dialogs for destructive actions, focus rings, keyboard navigation.

## Phases

| Phase | Deliverable | Status |
|---|---|---|
| **A. Admin API** | `admin_api.php` + token auth + CORS + dashboard/stats endpoints; smoke-test with curl | ✅ **2026-09-28** — 13/13 admin smoke green, mobile API regression 27/27 green |
| **B. Shell + Auth** | Next layout (sidebar/topbar/theme), login page, token handling, route guards |
| **C. Dashboard** | KPI cards, charts, top songs, activity feed, health strip |
| **D. Content** | Songs module first (table + upload + edit), then categories → artists → albums → playlists → banners |
| **E. Community + System** | Users, Reports, Suggestions, all Settings sections, SMTP |
| **F. Push composer** | Composer + preview + send history (fixes the dead `send_notification` handler) | ✅ **2026-09-28** — see Phase F verification below |
| **G. Hardening + retire** | Fix `home.php:56` SQLi/XSS (B1/B2), drop `error_reporting(0)` (B4), move dev artifacts (B6) out of web root, move hardcoded salts to `.env` (B7), docs; decommission old PHP admin |

Each phase ends green: `npm run typecheck` + `npm run lint` in `web/`, curl smoke set
for the API.

---

## Verification log (this review)

| Step | Result |
|---|---|
| Repo-wide ad-pattern search | Only app config + vendor libs; **zero web ads** |
| Repo-wide push/cron search | No scheduler/auto-push; admin send **dead** (commented) |
| Ad placements in mobile | 1 banner (home), 1 interstitial cadence — both remote-flag gated |
| Native ads | config-only, never rendered |
| Admin auth | bcrypt + rate limit + session guard ✅ |
| API auth | package + MD5 signature + rate limit + prepared statements ✅ |
| CSRF coverage | ❌ none (B3) |
| Admin SQLi/XSS | ❌ `home.php:56-63`, `:285` (B1/B2) |
| `web/` scaffold | Next 16 + shadcn base-mira, `button.tsx` only |

### Phase A verification (2026-09-28)

| Step | Result |
|---|---|
| Files created | `backend/admin_api.php`, `backend/includes/admin_auth.php`, `backend/migrations/002_create_tbl_admin_tokens.sql`, `backend/tests/admin_api_smoke.php` |
| Migration 002 applied | ✅ `tbl_admin_tokens` live (sha256-hashed tokens, unique index) |
| `admin_api_smoke.php` | ✅ **13 passed / 0 failed** (health, 401/422 negatives, login, me, dashboard shape, 404, logout revocation) |
| CORS preflight from `localhost:3000` | ✅ 204, `Authorization` allowed, credentials on |
| Legacy mobile API regression | ✅ `api_smoke.php` 27 passed / 0 failed (ALL GREEN) |
| Legacy PHP admin login | ✅ still works — and was previously **locked out**: vendor shipped `tbl_admin.password` as plaintext `admin`, which `password_verify` rejects. Local dev row normalized to bcrypt (same password `admin`); hybrid `verify_password()` also auto-upgrades legacy-MD5 rows on first login |
| Rate limiting | failed logins 5/15min per user+IP; attempts 20/15min per IP |
| Known fixes during build | `admin_api_require_auth(array $mysqli)` → untyped `$mysqli` (mysqli object caused 500s); last-used throttle compared `expires_at` instead of `last_used_at` |

### Phase B+ verification (2026-09-28) — premium admin dashboard (`web/`)

Stack: Next 16.2.6 (App Router, Turbopack), React 19, Tailwind 4, shadcn base-mira,
motion, @tanstack/react-query, zustand (persist), client-side cookie auth
(`jb_admin_token`, 7d = backend TTL), sonner toasts. Theme tokens in
`web/app/globals.css` mirror the mobile BNA saffron palette (light #FF6B00 primary /
dark pure-black card stack).

| Check | Result |
|---|---|
| `pnpm typecheck` | ✅ 0 errors |
| `pnpm lint` | ✅ 0 errors, 17 warnings (all `react-hooks/set-state-in-effect`, demoted to warn — fires on shadcn's own `use-mobile.ts` + registry code) |
| Routes render (`pnpm dev` :3000) | ✅ `/login` `/dashboard` `/songs` `/songs/new` `/categories` `/users` `/community` all 200, zero compile errors |
| Login flow (API) | ✅ `POST ?action=login` → token → `dashboard`/`list_songs`/`list_users`/`form_options`/`search_global`/`list_reports`/`list_suggestions` all `success:1` |
| JSON-body mutations (exact web payloads) | ✅ `row_status` roundtrip (`categories` map key), `row_delete id=0 → 422 guard`, `song_save empty title → 422` |
| List field shapes vs page expectations | ✅ categories(`song_count`), artists(no status col → page omits `withStatus`), albums/playlists/banners(status), songs(`thumbnail_thumb`,`total_views`), users |
| Auth guard | ✅ `/dashboard` serves AuthGuard shell; client clears cookie + redirects on 401 (`lib/api.ts handleUnauthorized`) |
| Dev server log | ✅ no errors/warnings after full route sweep |

Component-by-component usage (all wired in `components/admin/admin-shell.tsx` unless noted):

| Component | Source | Where used |
|---|---|---|
| NotchNavbar (patched: left/right items, logo→/dashboard) | VengeanceUI | AdminShell top bar |
| GooeySearch | VengeanceUI | dashboard hero search |
| AnimatedTooltip | VengeanceUI | dashboard stat cards |
| SearchModal | VengeanceUI | global search (`?action=search_global`) |
| BloomMenu | VengeanceUI | quick-create FAB menu |
| CommandPalette ⌘K | beui → `components/motion/command-palette.tsx` | AdminShell |
| Tabs (motion) | beui → `components/motion/tabs.tsx` | dashboard sections |
| GlassCard (default export) | smoothui | login panel, stat cards |
| Combobox (default export, Base-UI patched `render` + `--anchor-width`) | smoothui | songs/category filters |
| AnimatedTags (patched: `label` prop) | smoothui | dashboard content breakdown |
| smooth-button (`@radix-ui/react-slot`) | smoothui | installed but unused — shadcn `Button` (Base-UI) covers all button needs; kept for future use |
| Sheet / Dialog / ConfirmDialog | shadcn | all edits (songs = `EditSongSheet`; entities = `EntityCrudPage` sheet) |
| DataTable (Table), Sidebar, Chart (`chart-area-interactive` patched: data/title/monthly props) | shadcn | lists, nav, dashboard |
| login-02 + custom `login-form.tsx` | shadcn | `/login` (real API, zustand persist + cookie) |
| dashboard-01 blocks | shadcn | StatCards, TopSongs, RecentUsers, ContentBreakdown, ChartAreaInteractive |
| ThemeToggle | hand-rolled | NotchNavbar right slot (next-themes) |

Data layer: `lib/queries.ts` (react-query, 30s staleTime, mutation invalidation
`[table]` → dashboard/formOptions), `lib/api.ts` (cookie bearer, 401→/login),
`lib/store/useAuthStore.ts` (zustand persist), `lib/song-draft.ts` + `/songs/new`
(localStorage draft autosave/restore), `lib/nav.ts` (NAV_ITEMS shared by
AppSidebar/CommandPalette/NotchNavbar).

Backend contract confirmed during smoke: action via `?action=` query param
(GET reads, POST writes), JSON body for plain mutations, FormData for `row_save`
(image) and `song_save` (audio/thumbnail), table keys are map aliases
(`categories`…`banners`), not raw table names.

Known follow-ups (Phase C+ per plan): report/suggestion moderation UI polish,
legacy `home.php` SQLi/XSS fixes (B1/B2), CSRF (B3).

### Phase F verification (2026-09-28) — push composer (`/push`)

Backend (`backend/includes/admin_push.php`, dispatched from `admin_api.php` after auth):

| Check | Result |
|---|---|
| Migration 003 | ✅ `tbl_notifications_log` applied (idempotent) |
| `GET/POST push_settings` | ✅ app id read/write; REST key masked (`test•••…`) — never returned in full; **blank key = keep old**; unauthenticated → 401 |
| `GET push_history` | ✅ paged rows newest-first |
| `POST push_send` validation | ✅ empty title → 422, >255 title → 422, `ftp://` link → 422, GET → 405, no token → 401 |
| `dry_run=1` | ✅ returns exact OneSignal payload + resolved target, sends nothing, logs nothing |
| Real send (bogus creds) | ✅ reached OneSignal, rejected ("Failed to parse app_id"), **failure logged** to `tbl_notifications_log` with status=failed + error text |
| Multipart send + image | ✅ `admin_store_image` stores `images/*_push_img.png` + thumb, `big_picture` absolute URL in payload |
| Web-shaped FormData post | ✅ same as `usePushSend` sends — success, target resolved (category → "Bollywood Music") |
| Mobile contract | ✅ `data.url` (absolute http/https) matches `onesignal-provider.tsx` click listener; legacy `cat_id/artist_id/album_id/song_id/external_link` keys kept |
| Regression | ✅ `admin_api_smoke.php` 13/13, `api_smoke.php` 27/27 |
| Env fix found en route | ✅ PHP 7.4 had **GD disabled** (`imagecreatetruecolor` undefined → 500 on any image upload). Enabled `extension=gd2` in `php.ini`, restarted server, **and** made `admin_store_image()` degrade gracefully without GD (`function_exists` guards) |
| Test cleanup | ✅ test creds emptied, test images removed, failed-attempt log row kept (real audit record) |

Web (`web/app/(admin)/push/` + `components/admin/push/`):

| Check | Result |
|---|---|
| `pnpm typecheck` / `pnpm lint` | ✅ 0 errors / 0 errors + 18 warnings (all the demoted `set-state-in-effect` rule) |
| `/push` route | ✅ 200, no compile errors in dev log |
| Components | `PushComposer` (audience chips: all/category/artist/album/song/external link, async song search via `list_songs`, image picker with client-side png/jpg guard, **Dry run** button showing the exact payload JSON, ConfirmDialog before send, success toast with recipient count) · `PushPreview` (Android-style tray mock, live) · `PushSettingsCard` (masked REST key, configured indicator) · `PushHistory` (paged, status badges, failure reason on hover) |
| Guard fixed during review | ✅ song target previously allowed empty selection → would have silently broadcast to **all users**; `isValid` now requires a target id for every non-all audience |
| Nav | ✅ `NAV_ITEMS` gains Push (Bell, group "System") → sidebar, palette and navbar pick it up automatically |
| Design locks | ✅ Sheet not used (push is a dedicated page like song upload), all edits via form on page, lucide icons, BNA/saffron theme, files < 500 lines |

No scheduling/automation was added — every send is an explicit confirmed action (no-spam promise).
