# Site Plan — Jambhakti Music Website (Fomu-style UI)

Status: **PLANNED — approved before implementation (2026-10-05)**
Reference: Fomu desktop music app screenshot (dark red/black, left nav sidebar, hero
artist banner, Popular table, Discography row, curated-album right rail).

## 0. Confirmed decisions

| # | Decision | Choice |
|---|----------|--------|
| 1 | Mobile requirement | **Responsive website**: on phone viewports the site mirrors the React Native app's layout (bottom tab bar, header search, card carousels, mini player above tabs). The RN app itself is **not** touched. |
| 2 | Routing | **Site takes over `/`**; admin panel stays on every URL it owns (`/dashboard`, `/songs`, `/albums`, `/artists`, `/playlists`, `/banners`, `/categories`, `/community`, `/push`, `/settings`, `/users`, `/login`). Site list pages live under `/library/*` and `/radio` — zero admin link changes. |
| 3 | Data | **Live signed `api.php` API** through a Next.js server proxy (MD5 signing stays server-side). Empty/error states render gracefully while PHP/MySQL are down. |

## 1. Product requirements (from brief)

1. Music **playing** website using the Fomu layout in the image.
2. **Mini player** — global, persists across routes, docked bottom.
3. **Mobile view matches the mobile app's layout/design** (tab bar + carousels).
4. **Ad placeholders** in the UI (sidebar, feed, right rail, mobile).
5. **Boolean toggle to quickly hide all ads** (env default + runtime switch).
6. **Playback locked behind auth**: logged-out user presses play → **auth modal**
   (login/register); after successful login the pending play resumes.
7. Browsing stays open without auth (only *playing* + favourites need a user).

## 1b. Tech mandate (confirmed by user)

- **React Query** (`@tanstack/react-query`, already installed) — all server state:
  lists, detail fetches, search, favourites. Shared query hooks live in
  `lib/site/queries.ts` so every page reuses one cache (fast navigation, no
  refetch storms).
- **Zustand** (already installed) — all client state: site user, player queue,
  UI flags (auth modal, ads toggle). Persisted slices for user + ads flag.
- **shadcn/ui components** (`components/ui/*`) — every control (dialog, tabs,
  input, button, card, skeleton, switch/toggle, slider, sonner toasts) comes from
  the shared library; no one-off control implementations.
- **Shared UI + shared logic** — cross-page building blocks (`song-row`,
  `album-card`, `artist-card`, list pages) live in `components/site/` and are
  composed everywhere; data access is never inlined into pages.

## 2. Architecture

```
web/
├── app/
│   ├── api/site/route.ts        NEW  server proxy: signs + forwards to api.php
│   ├── (site)/                  NEW  route group → resolves to /, /radio, /library/*, …
│   │   ├── layout.tsx           NEW  SiteShell (sidebar + topbar + mini player + tabs)
│   │   ├── page.tsx             NEW  Home (replaces root redirect to /dashboard)
│   │   ├── radio/page.tsx       NEW  Radio (category stations)
│   │   ├── search/page.tsx      NEW  Search results
│   │   ├── profile/page.tsx     NEW  Account + ads toggle + logout
│   │   ├── library/
│   │   │   ├── page.tsx         NEW  Library overview (playlists/favourites entry)
│   │   │   ├── artists/page.tsx NEW
│   │   │   ├── albums/page.tsx  NEW
│   │   │   ├── songs/page.tsx   NEW
│   │   │   └── playlists/page.tsx NEW
│   │   └── [entity]/            NEW  album/[id] · artist/[id] · playlist/[id] detail
│   ├── (admin)/…                UNCHANGED
│   ├── login/…                  UNCHANGED (admin login)
│   └── page.tsx                 DELETE (root redirect — superseded by (site)/page.tsx)
├── components/site/             NEW  all site UI (each file < 300 lines)
│   ├── site-shell.tsx           frame: sidebar + topbar + content + rail + player + tabs
│   ├── sidebar.tsx              desktop nav (Main / Library groups, promo card, logout)
│   ├── topbar.tsx               search input + user chip (guest → "Sign in")
│   ├── mobile-tab-bar.tsx       Home / Albums / Library / Profile (mirrors RN tabs)
│   ├── mobile-header.tsx        logo + search icon (mirrors RN header)
│   ├── hero-banner.tsx          home banner w/ gradient, play CTA
│   ├── popular-table.tsx        #, name, album, listeners, time, play
│   ├── discography.tsx          tabs + album card row + SEE ALL
│   ├── curated-rail.tsx         right rail: album panel + track list
│   ├── album-card.tsx · artist-card.tsx · song-row.tsx   shared cards
│   ├── mini-player.tsx          fixed bottom bar, expandable, auth-aware
│   ├── audio-engine.tsx         singleton <audio> element driven by player store
│   ├── auth-modal.tsx           login/register tabs (user_login/user_register)
│   └── ad-slot.tsx              placeholder banner (renders null when ads hidden)
├── lib/site/
│   ├── api.ts                   client → POST /api/site { method, params }
│   ├── types.ts                 ApiSong/ApiAlbum/ApiArtist/ApiBanner/ApiUser mirrors
│   ├── queries.ts               react-query hooks (home, lists, search, favourites)
│   ├── mappers.ts               API rows → UI models (duration parse, image pick)
│   ├── config.ts                ADS_ENABLED default (env), package/API constants
│   └── store/
│       ├── useSiteUser.ts       persisted site user (user_id, name, email)
│       ├── useSitePlayer.ts     queue + current track + play state + auth gate
│       └── useSiteUi.ts         authModal open/pending action, adsEnabled flag
```

### 2.1 Server proxy (`/api/site`)

- Body: `{ method: string; params?: Record<string, unknown> }`.
- Builds the mobile-format payload: `{ method_name, sign: md5("viaviweb" + salt), salt,
  package_name: "com.Jambh.bhakti", ...params }`, base64 → `data=` POST to
  `API_URL` (server env `API_URL` / `NEXT_PUBLIC_API_URL`, default
  `http://localhost:8000/api.php`).
- Unwraps `ONLINE_MP3`; returns `{ ok, data?, msg? }`. Node `crypto` for MD5 —
  **no new dependencies** (npm install is broken; web deps frozen).
- Same-origin from the browser ⇒ CORS never involved.

### 2.2 Player + auth gate

- `useSitePlayer` (zustand): `{ queue, index, isPlaying, currentTime, duration,
  play(song, queue), toggle, next, prev, seek }`.
- `play()` first checks `useSiteUser.userId`:
  - **guest** → store `pendingPlay` in `useSiteUi`, open `AuthModal`. No audio.
  - **user** → load track into `audio-engine` (one singleton `<audio>`).
- `AuthModal` on success → resume `pendingPlay` if present.
- `mini-player` renders only when a track is queued (hidden-until-played, like admin's).
  Desktop: fixed bottom bar. Mobile: sits **above** the tab bar (RN PlayerBar parity).

### 2.3 Ads

- `AdSlot` variants: `sidebar` (promo card position), `banner` (feed inline),
  `rail` (right rail rectangle), `mobile` (inline on phone). All render a dashed
  "Advertisement" placeholder sized to the slot — real ad network hooks come later.
- `adsEnabled` boolean in `useSiteUi`, persisted to localStorage, initialized from
  `lib/site/config.ts#ADS_ENABLED` ← `process.env.NEXT_PUBLIC_ADS_ENABLED !== "false"`.
- **Quick hide**: flip in `profile/page.tsx` (Switch), or set the env var — both take
  effect immediately (`AdSlot` returns `null`).

### 2.4 Route map (site vs admin — no collisions)

| Site | Admin (untouched) |
|------|-------------------|
| `/` home | `/dashboard` |
| `/radio`, `/search`, `/profile` | `/login` |
| `/library`, `/library/{artists,albums,songs,playlists}` | `/songs`, `/albums`, `/artists`, `/playlists` |
| `/album/[id]`, `/artist/[id]`, `/playlist/[id]` | `/songs/new`, `/banners`, `/categories`, … |

## 3. Design translation (image → Jambhakti)

- **Tokens**: keep Jambhakti brand — primary saffron `#FF6B00`, dark `#000`
  surfaces, `#1A1A1A` cards (matches both the screenshot's near-black panels and
  `theme/colors.ts`). Red-glow accents only inside the hero gradient (screenshot's
  orange→red hero maps naturally onto saffron).
- **Desktop (lg+)**: 240px left sidebar (brand, Main: Home/Radio; Library: Artists/
  Albums/Songs/Playlists; promo card; logout) · topbar search · content column ·
  320px right rail on home.
- **Mobile (<lg)**: `mobile-header` (logo + search), horizontal carousels instead of
  tables, `mobile-tab-bar` (Home/Albums/Library/Profile — exact RN tab parity),
  mini player docked above tab bar. The Fomu table degrades to song rows w/ thumbnail.
- Icons: `lucide-react` only (already a web dep; matches AGENTS rule).
- Styling: Tailwind 4 + existing shadcn/ui tokens; dark theme default (next-themes
  already `defaultTheme="dark"`). No new UI deps.

## 4. API surface used (all existing, documented in api.md)

| Method | Use |
|--------|-----|
| `home` | banners (hero), trending (Popular), latest albums (Discography), latest artists |
| `latest` / `all_songs` | `/library/songs` pagination |
| `cat_list`, `cat_songs` | Radio + `/library` categories |
| `album_list`, album songs | albums list/detail + curated rail |
| `artist_list`, artist songs | artists list/detail |
| `playlist`, `playlist_songs` | playlists list/detail |
| `song_search` | topbar + `/search` |
| `user_login`, `user_register` | AuthModal |
| `get_favourite_post`, `favourite_post` | favourites (auth'd users) |
| `app_details` | brand/logo settings |

## 5. Phases

- **Phase 1 — Data & auth plumbing**: `/api/site` proxy, `lib/site/{api,types,queries,mappers,config}.ts`,
  stores (`useSiteUser`, `useSiteUi`, `useSitePlayer`), `auth-modal`.
- **Phase 2 — Shell**: `(site)/layout` + `site-shell`, `sidebar`, `topbar`,
  `mobile-tab-bar`, `mobile-header`, delete root `page.tsx` redirect.
- **Phase 3 — Pages**: home (hero, popular, discography, curated rail), `/radio`,
  `/library/*`, `/album|artist|playlist/[id]`, `/search`, `/profile`.
- **Phase 4 — Player**: `audio-engine`, `mini-player` (desktop + mobile offsets),
  auth-gated `play()` with pending-resume.
- **Phase 5 — Ads**: `ad-slot` in sidebar/feed/rail/mobile, `adsEnabled` env +
  profile switch.
- **Phase 6 — Verify**: `tsc --noEmit`, `eslint`, `next build`; manual route walk.

## 6. Non-goals

- No changes to `mobile/`, `backend/`, or `app/(admin)/**`.
- No new npm dependencies (install pipeline broken; current `node_modules` frozen).
- No real ad-network integration (placeholders only), no payments/subscription
  (Fomu's price buttons are out of scope — replaced by favourite/play actions).
- No PWA/offline audio.

## 7. Verification log

(filled in during implementation)
