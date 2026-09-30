# Legacy PHP Admin Panel — Premium UI Enhancement Plan

**Date:** 2026-09-29
**Target:** `backend/` legacy admin panel (Flat-Admin / Bootstrap 3 template, PHP 7.4)
**Status:** EXECUTED — Phases 0–8 complete (2026-09-29), see §8 execution log
**Companion docs:** `admin-plan.md` (custom Next.js admin in `web/`), `plan.md`, `plan-legacy.md`

---

## 0. Deprecation notice (mandatory first step)

This panel is **legacy and scheduled for deprecation**. A custom, premium admin panel is
already in development (`web/` — Next.js 16 + shadcn/ui, see `admin-plan.md`). Until that
panel ships and is verified in production, **this panel remains the production admin and
must stay fully usable**.

Rules that follow from that:

- **UI, hygiene, and safety only.** No new features, no new admin pages, no new business
  logic here — feature work goes to `web/`.
- Every enhancement must preserve existing behavior: all POST handlers, JS click-wiring
  (`swal`, `notify`, `.btn_delete_a`, `.toggle_btn_a`, `.post_ids`, `data-action`), and
  URLs stay functionally identical.
- Keep changes reversible and layered (override CSS, shared partials) so the eventual
  deletion of this panel is trivial.

### The comment to add

Paste this docblock at the top of **`backend/includes/header.php`** (covers all 24 pages
that include it) and **`backend/index.php`** (login, which has its own `<head>`):

```php
<?php
/**
 * ============================================================================
 *  LEGACY ADMIN PANEL — SCHEDULED FOR DEPRECATION
 * ============================================================================
 *  A custom replacement admin panel is in development at /web (Next.js).
 *  Once that panel ships and is verified, this entire legacy panel will be
 *  decommissioned and should not be used anymore.
 *
 *  Until then THIS IS THE PRODUCTION ADMIN and must remain fully usable.
 *
 *  Allowed changes here: UI/CSS polish, shared partials, output escaping,
 *  asset hygiene, bug fixes.
 *  NOT allowed: new features, new admin pages, new business logic — those
 *  belong in /web.
 * ============================================================================
 */
```

Additionally (recommended, low-cost visibility): a small non-dismissible chip in the
sidebar header rendered from `header.php`:

```html
<span class="legacy-chip" title="Custom admin panel in development">Legacy</span>
```

styled in `premium.css` (muted amber pill). Optional — the code comment alone satisfies
the requirement.

---

## 1. Current state audit

### 1.1 What exists

| Area | Finding |
|---|---|
| Pages | 40 PHP files; **24** share `includes/header.php` (single shell — one place to restyle) |
| Template | Flat-Admin (Bootstrap 3), `flat-admin.css` **190 KB / 8,208 lines**, `vendor.css` **223 KB** |
| Themes | **4 theme CSS files loaded simultaneously** (`blue-sky`, `blue`, `red`, `yellow`) — dead weight; `theme/default.css` not even loaded |
| Icons | FontAwesome 4 (local) ✅ |
| Fonts | Poppins via Google Fonts CDN (render-blocking, no preconnect) |
| Dialogs | sweetalert v1 (`swal(` ×32), notify.min.js toasts (`notify(` ×4) |
| Dashboard | `home.php` — 9 KPI cards, SMTP warning alert, Google Charts line chart |
| List pages | 9 × `manage_*` — shared idioms: `card mrg_bottom` + `page_title_block` + search + `table table-striped table-bordered table-hover` + `pagination.php` |
| Form pages | 8 × `add_*` / `edit_mp3` — Bootstrap form groups, image preview helper `render_upload_image()` |
| Settings | `settings.php` (6 tab panes), `smtp_settings.php`, `send_notification.php` (423 L) |
| Login | `index.php` — own `<head>`, references **`assets/js/login.js` which does not exist (404)** |

### 1.2 Problems to fix (mapped to phases)

**Dashboard correctness (touches lines we're rewriting anyway):**
- `home.php:56-63` — `filterByYear` interpolated raw into SQL → **SQLi** (`$year = $_GET['filterByYear']`).
- 9 separate `COUNT(*)` queries + **12 separate queries** to build the chart series (N+1) on every load.
- Chart blocks on `https://www.gstatic.com/charts/loader.js` — if CDN is blocked/offline, the widget spins forever (no fallback).
- Output not consistently `htmlspecialchars`-escaped.

**Assets / performance:**
- 4 theme CSS files → 1 (or 0, replaced by our override layer).
- `assets/js/app1.js` (777 KB) and `canvasjs.min.js` (460 KB) — **referenced nowhere** → delete.
- jQuery UI loaded from `code.jquery.com` CDN in `footer.php` — **no usage found** in panel code → verify, then remove (kills an external dependency).
- jQuery loaded twice (`vendor.js` bundle + `jquery.min.js` **after** `app.js`) → verify order, load jQuery once, before `app.js`.
- `index.php` → 404 on `login.js`.
- Google Fonts render-blocking → `preconnect` + `font-display: swap`.

**UX / visual:**
- Sidebar: 17 flat items, no grouping.
- KPI cards: raw Bootstrap color blocks, no hierarchy.
- Tables: dense, striped-3.0 look; weak empty states ("Sorry no data found!").
- Login page: dated template look.
- Toasts/alerts/dialogs don't match the app's saffron brand (`#ff6b00` — mobile + `web/` already use it).

---

## 2. Design direction

Match the **saffron BNA brand** already live in `mobile/` and `web/` so the eventual
cutover feels continuous — not a different product.

**Tokens (CSS custom properties, defined once in `premium.css`):**

```css
:root {
  --jb-primary: #ff6b00;        /* saffron — brand */
  --jb-primary-600: #e85d00;
  --jb-primary-50: #fff3ea;
  --jb-ink: #1c1c1e;            /* iOS-ish neutral text */
  --jb-muted: #6b7280;
  --jb-surface: #ffffff;
  --jb-canvas: #f6f7f9;
  --jb-line: #e6e8eb;
  --jb-success: #16a34a;
  --jb-danger: #dc2626;
  --jb-warning: #d97706;
  --jb-radius: 12px;            /* cards */
  --jb-radius-sm: 8px;          /* buttons/inputs */
  --jb-shadow: 0 1px 2px rgba(16,24,40,.05), 0 8px 24px -12px rgba(16,24,40,.15);
  --jb-font: 'Poppins', system-ui, sans-serif;   /* already loaded */
}
```

**Layering rule (no build step, no Tailwind — plain CSS served as-is):**

```html
vendor.css → flat-admin.css → premium.css   <!-- premium.css LAST, wins overrides -->
```

`premium.css` **overrides** the template via tokens + higher-consistency selectors; we
never edit `flat-admin.css`/`vendor.css` (keeps the diff surgical and revertible).

**Deprecation constraint:** every visual change must be expressible as CSS overrides +
markup already present in shared partials. If a page needs bespoke new markup, put it in
a shared partial, not copied into 9 files.

---

## 3. Phases

### Phase 0 — Deprecation notice + asset truth (½ day)

| # | Change | File(s) |
|---|---|---|
| 0.1 | Add deprecation docblock (§0) | `includes/header.php`, `index.php` |
| 0.2 | Optional "Legacy" chip in sidebar header | `includes/header.php`, `premium.css` |
| 0.3 | Confirm `app1.js`, `canvasjs.min.js` unreferenced → **delete** | `assets/js/` |
| 0.4 | Confirm jQuery UI unused → remove CDN `<link>/<script>` | `includes/footer.php` |
| 0.5 | Fix script order: `jquery.min.js` → `app.js` → rest (once) | `includes/footer.php` |
| 0.6 | Remove dead `login.js` ref or add tiny stub (focus first field) | `index.php` |
| 0.7 | Drop the 4 theme CSS links; keep `flat-admin.css` + new `premium.css` | `includes/header.php`, `index.php` |
| 0.8 | `preconnect` + `font-display:swap` for Poppins | `includes/header.php` |

**Verify:** `php -l` on every touched file; load login + home + one manage page with
DevTools network tab — zero 404s, zero unexpected external hosts (gstatic chart loader
is the only allowed CDN until Phase 3 decides otherwise).

### Phase 1 — Design foundation `assets/css/premium.css` (1 day)

New file, linked **last** in both `header.php` and `index.php`. Contents:

1. **Tokens** (§2).
2. **Shell overrides** — sidebar (dark ink surface or white-with-strong-typography,
   saffron active state, grouped sections — see Phase 2), topbar (flat, white, 1px
   `--jb-line`, sticky), content canvas `--jb-canvas`.
3. **Component overrides:**
   - `.card` → white, `--jb-radius`, `--jb-shadow`, no Bootstrap gray headers
   - `.btn` family → 8px radius, saffron primary / quiet secondary / danger ghost
   - `.form-control` → 8px radius, focus ring `0 0 0 3px rgba(255,107,0,.18)`
   - `.table` → flat, 14px, header uppercase-tracking, row hover, cell padding rhythm
   - `.pagination` → pill items, active = saffron
   - `.badge` → soft-tinted (success/danger/warning/neutral) instead of solid Bootstrap
   - `.nav-tabs` (settings) → underline tabs, active saffron
   - `.alert` → left-accent, rounded, icon + dismiss alignment
   - sweetalert v1 + notify.js toast overrides (radius, font, saffron confirm button)
4. **Utilities:** `.jb-kpi`, `.jb-grid`, `.jb-empty` (empty state), `.jb-page-head`,
   `.jb-quick-actions`, `.jb-section-title`, `.legacy-chip`.
5. **Responsive:** sidebar collapse ≤991px already exists in template — re-verify with
   new styles; KPI grid 5→3→2→1; tables get `.table-responsive` wrapper where missing.
6. **A11y:** `:focus-visible` rings on links/buttons/pagination, WCAG-AA contrast on
   muted text, `prefers-reduced-motion` guard for transitions.

**Verify:** every page type renders (login, dashboard, 9 manage, 8 form, settings,
smtp, notification, profile, verification, api_urls, privacy) — screenshot pass, no
broken layout, no Bootstrap/saffron conflicts.

### Phase 2 — Shell redesign: sidebar + topbar + footer (1–1.5 days)

All in **`includes/header.php` + `includes/footer.php`** → propagates to 24 pages.

**Sidebar (grouped IA, same URLs):**

```
[logo] [Legacy chip]
CONTENT      Categories · Artist · Album · Playlist · Home Banners
CATALOG      Mp3 Songs
COMMUNITY    Users · Suggestion · Reports
SYSTEM       Notification · SMTP Settings · Settings · Verify Purchase · API URLS
─────────
Dashboard (top, standalone) · Manage (top, standalone)
```

- Markup: wrap existing `<li>`s in section headers (`<li class="nav-section">`) —
  **no URL or `active`-logic changes** (the `$currentFile == ...` conditions stay as-is).
- Active item: saffron tint bg + 3px left bar.
- Hover/press micro-transitions (150ms), icon alignment cleanup.

**Topbar:** page context left (APP_NAME breadcrumb), profile dropdown right — restyle
only; keep `profile.php` / `logout.php` targets.

**Footer:** copyright line restyle; script block restructured per 0.5.

**Verify:** `active` state correct on all 24 pages (spot-check ≥8), mobile drawer works,
profile dropdown opens, logout works.

### Phase 3 — Dashboard: fully premium & production-ready (2–3 days) ⭐

`backend/home.php` — flagship deliverable.

**3.1 Data layer (correctness + speed):**

- **One aggregate query** replaces the 9 counts:
  ```sql
  SELECT
    (SELECT COUNT(*) FROM tbl_category)   AS categories,
    (SELECT COUNT(*) FROM tbl_artist)     AS artists,
    (SELECT COUNT(*) FROM tbl_album)      AS albums,
    (SELECT COUNT(*) FROM tbl_mp3)        AS songs,
    (SELECT COUNT(*) FROM tbl_playlist)   AS playlists,
    (SELECT COUNT(*) FROM tbl_users)      AS users,
    (SELECT COUNT(*) FROM tbl_banner)     AS banners,
    (SELECT COUNT(*) FROM tbl_song_suggest) AS suggestions,
    (SELECT COUNT(*) FROM tbl_reports)    AS reports
  ```
- **One grouped query** replaces the 12 monthly queries:
  ```sql
  SELECT MONTH(FROM_UNIXTIME(registered_on)) AS m, COUNT(*) AS c
  FROM tbl_users WHERE id <> 0
    AND YEAR(FROM_UNIXTIME(registered_on)) = ?
  GROUP BY m
  ```
  PHP fills missing months with `0` for the series.
- **Fix SQLi:** `$year = intval($_GET['filterByYear'])`, clamped to
  `2020..(int)date('Y')`; fallback to current year. (This is the `home.php:56-63` B1 fix.)
- **Escape all output** through `htmlspecialchars(..., ENT_QUOTES)` (B2 hygiene on the
  lines we're already rewriting).
- Optional cheap extras from the same data: **“+N this month”** delta under the Users
  KPI (`MONTH()=MONTH(NOW()) AND YEAR()=YEAR(NOW())`).

**3.2 Layout (wireframe):**

```
┌ Page head: "Dashboard" · today's date ──── Quick actions: [+ Song] [+ Category]
│                                              [Send notification] [Add banner]  ┐
├ KPI GRID — 9 cards (5-up desktop):                                            │
│   Categories · Artists · Albums · Songs · Playlists                            │
│   Users (+N this month) · Banners · Suggestions · Reports                      │
│   each: icon in soft saffron tile · thousands-formatted value · label ·        │
│         whole card clickable to its manage_*.php, hover lift                   │
├───────────────────────────────┬────────────────────────────────────────────────┤
│ USERS ANALYSIS (8 cols)       │  NEEDS ATTENTION (4 cols)                      │
│  · restyled line chart        │  · SMTP configured? (red/green status → link)  │
│  · year select (validated)    │  · Suggestions pending → manage_suggestion     │
│  · theme colors (saffron line, │  · Reports open → manage_reports              │
│    subtle grid, tooltip)      │  · Latest 5 registrations → user_profile       │
│  · graceful fallback if the   │  · (empty states styled)                      │
│    chart CDN fails:           └────────────────────────────────────────────────┤
│    rendered SVG/CSS bar or                                  SYSTEM HEALTH     │
│    friendly message — never an    App version · DB rows · last-ish updated     │
│    infinite spinner               (values from tbl_settings, read-only)       │
└───────────────────────────────┴────────────────────────────────────────────────┘
```

**3.3 Chart decision:** keep **Google Charts** (no new dependency, already works) but:
- add `preconnect` to gstatic,
- guard: if `window.google` undefined after load → replace spinner with styled
  fallback panel (simple CSS bars built from the same `$countStr`, or a message + retry),
- restyle options: saffron `lineWidth`, faint gridlines, no legend clutter, Poppins.

**3.4 SMTP warning:** keep the existing warning logic (it's correct) but render as the
“Needs Attention” card instead of a giant alert — still links to `smtp_settings.php`.

**3.5 Production-readiness checklist for the dashboard:**

- [ ] Single page load = ≤4 SQL queries (aggregate, monthly, latest users, smtp row)
- [ ] `filterByYear` can never inject SQL (intval + bounds)
- [ ] All dynamic output escaped
- [ ] Chart degrades gracefully offline / CDN-blocked
- [ ] Zero dead spinners, zero `undefined` notices (`error_reporting` display check)
- [ ] KPI click-throughs land on the right `manage_*.php`
- [ ] Works at 360px / 768px / 1280px / 1920px
- [ ] `php -l home.php` clean

**Verify:** dev server `php -S localhost:8000` (cwd `backend`) → login → dashboard;
DevTools: query count, no console errors, offline chart fallback test (block
gstatic in DevTools), SQLi probe `?filterByYear=2026' OR '1'='1` → must yield a safe
integer-filtered result, not raw interpolation.

### Phase 4 — List pages (`manage_*`, 9 files) (1.5–2 days)

- **Extract shared partial** `includes/page_head.php`: title + search form + primary
  "Add" button + optional bulk-actions slot (currently duplicated with drift across
  files, e.g. `manage_users.php:57-90`). Keep per-page parameters (`$page_title`,
  `$targetpage`, add-URL) — markup identical, classes upgraded via `premium.css`.
- Table: keep `table table-striped table-bordered table-hover` **class names** (JS and
  expectations depend on them), restyle via CSS: avatar/thumbnail column treatment for
  image-bearing lists (category/artist/album/banner), soft status badges
  (reuse existing `.badge-success`/`.badge-danger` markup, restyle colors), nowrap
  action cell with icon buttons + tooltips.
- Empty states → illustrated (FontAwesome icon) centered panel with a relevant CTA
  ("No categories yet — Add category").
- Pagination (`pagination.php`): markup untouched, styled as pills (Phase 1).
- Add `.table-responsive` wrappers where columns overflow on mobile.
- Bulk action dropdown + "Select All" — visual restyle only, handlers untouched.

**Verify per page:** search works (incl. `keyword` with quotes/`%`), pagination links
preserve query params, edit/delete/toggle flows fire their existing `swal` confirms,
bulk enable/disable/delete still posts, empty-state renders when filtered to zero.

### Phase 5 — Form pages (`add_*` ×7 + `edit_mp3`) (1–1.5 days)

- Shared visual pattern: single column card, section titles, label + hint text,
  consistent input heights, required-field markers.
- Sticky primary action bar (Save / Cancel) at bottom of form card.
- Image/audio upload zones: styled preview frame reusing existing
  `render_upload_image()` + thumb previews (markup hooks already present).
- Validation: keep server-side flow; add red/green input states from the existing
  session error/success mechanism (no new logic).
- Breadcrumb "Manage X → Add/Edit X" using existing `$page_title`.

**Verify:** create + edit + cancel on ≥3 form pages (category, mp3, banner), file
upload + thumbnail generation still works (GD enabled — see `admin-plan.md` env notes).

### Phase 6 — Settings / SMTP / Notification / Profile (1 day)

- `settings.php`: restyle 6 tab panes (underline tabs, sectioned form groups, helper
  text, save button placement consistency). No field/POST-name changes.
- `smtp_settings.php`: same treatment; mask password field visually (existing type
  stays), status chip Configured/Not configured if the value is already derivable from
  existing output (no new endpoints).
- `send_notification.php` (423 L): composer layout — audience select, message preview
  panel, big Send with the existing confirm flow; restyle only.
- `profile.php` / `user_profile.php`: avatar + field cards.
- `verification.php`, `api_urls.php`, `privacy_policy.php`: apply Phase-1 component
  styles (they inherit automatically; fix local markup quirks only).

### Phase 7 — Login page (`index.php`) (½–1 day)

- Own `<head>` → link `premium.css` too.
- Centered card, saffron brand mark (APP_LOGO), subtle gradient/pattern background,
  floating-label or icon-input fields (markup change local to this file), disabled
  state + spinner on submit, styled error alert (existing `$_SESSION['msg']` logic).
- Fix/remove `login.js` (0.6).
- **Verify:** bad credentials show styled error; good credentials → `home.php`.

### Phase 8 — Feedback & micro-interactions (½ day)

- Unify toasts: notify.js theme (top-center, card style) matches alerts.
- sweetalert: saffron confirm, danger cancel, Poppins (CSS overrides only — **32 call
  sites untouched**).
- Page-load fade-in for content card, hover lift on KPI cards, 150ms transitions —
  all gated by `prefers-reduced-motion`.

---

## 4. Explicit non-goals

- ❌ No new admin features/pages/logic (→ `web/`).
- ❌ No framework/build-step in `backend/` (no Tailwind, no npm, no bundled fonts beyond
  what exists).
- ❌ No rewrite of POST handlers, SQL behavior (beyond the dashboard fixes above), or
  URL structure.
- ❌ No edits to `flat-admin.css` / `vendor.css` (overrides only).
- ❌ No touching `admin_api.php` / Phase E–G work except as consumers.
- ❌ Deferred: `error_reporting(0)`/salts/CSRF hardening (Phase G in `admin-plan.md`) —
  separate follow-up, not part of UI pass.

---

## 5. File change map

| File | Phases | Nature |
|---|---|---|
| `assets/css/premium.css` | 1–8 | **NEW** — all styling lives here |
| `includes/header.php` | 0, 1, 2 | deprecation docblock, CSS links, sidebar groups, topbar |
| `includes/footer.php` | 0, 2 | script order, drop jQuery UI CDN, footer restyle |
| `includes/page_head.php` | 4 | **NEW** shared list-page header partial |
| `home.php` | 3 | dashboard rebuild (data + markup + chart guard) |
| `index.php` | 0, 1, 7 | login redesign, deprecation docblock, `login.js` fix |
| `manage_*.php` (9) | 4 | use partial, table wrappers, empty-state markup |
| `add_*.php` + `edit_mp3.php` (8) | 5 | form layout markup |
| `settings.php`, `smtp_settings.php`, `send_notification.php`, `profile.php`, `user_profile.php`, `verification.php`, `api_urls.php`, `privacy_policy.php` | 6 | layout markup |
| `assets/js/app1.js`, `canvasjs.min.js` | 0 | **DELETE** (unreferenced — confirm first) |

Estimated total: **~7–9 working days**, ordered so each phase leaves the panel fully
usable (0 → 1 → 3 → 2 → 4 → 5 → 6 → 7 → 8; Phase 3 can start after 1 even before the
sidebar groupings if the dashboard is the priority).

---

## 6. Verification (per phase + final sweep)

**Automated / CLI:**
- `php -l` on every touched PHP file (loop over changed files).
- `grep` for removed assets: zero references to `app1.js`, `canvasjs`, theme CSS,
  `login.js` (if deleted), `code.jquery.com`.
- Grep safety: `grep -n "filterByYear" backend/home.php` → must show `intval`.

**Manual smoke (dev server, `admin`/`admin`):**

| # | Check |
|---|---|
| 1 | Login page styled; bad + good credentials |
| 2 | Dashboard: KPIs, click-throughs, year filter, chart renders, chart-CDN-blocked fallback |
| 3 | SQLi probe on `filterByYear` safe |
| 4 | All 9 `manage_*`: search, paginate, edit, delete (swal), bulk action, toggle, empty state |
| 5 | ≥3 `add_*` forms: create, edit, image upload + thumb |
| 6 | Settings: all 6 tabs render, save one field, reload persists |
| 7 | SMTP page saves; Notification composer sends (existing flow) |
| 8 | Profile edit; logout; re-login |
| 9 | Responsive: 360 / 768 / 1280 |
| 10 | DevTools: no 404, no console errors, no external hosts except gstatic chart loader (+Google Fonts if kept) |
| 11 | `notice`/`warning` free with `error_reporting(E_ALL)` temporarily enabled locally |

**Regression guard:** `api_smoke.php` 27/27 + `admin_api_smoke.php` 13/13 still pass
(the API layer is untouched, but run to prove it).

---

## 7. Deprecation endgame (for when `web/` ships)

1. Add a red dismissible banner to `includes/header.php`:
   `"This legacy panel has been replaced by the new admin. It will be removed soon."`
   with link to the new panel.
2. After one release cycle: redirect all `backend/*.php` admin pages to the new panel
   (keep `api.php` / uploads / `admin_api.php` alive — only the UI goes away).
3. Delete the legacy UI files; keep `includes/` helpers still required by `api.php`.

Until that day: **this panel is production, and this plan keeps it premium.**
