"use client";

/**
 * Profile — listener account and sign-in/out, laid out to the dashboard
 * mockup: gradient avatar + PRO badge, Edit/Log out actions, the 3-up
 * Favorites · Playlists · Listened stats card, "• MY MUSIC" rows with
 * colored chips, "• PREFERENCES", the full-width logout banner and the
 * shared footer. Guests see a sign-in CTA, not a dead end.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Clock,
  Contrast,
  Disc,
  Heart,
  Info,
  ListMusic,
  LogIn,
  LogOut,
  Mic,
  Pencil,
  Settings,
} from "lucide-react";
import { toast } from "sonner";

import {
  AppFooter,
  LogoutBannerButton,
  MenuCard,
  MenuRow,
  ModeSegmented,
  ProfileAvatar,
  SectionHeading,
  StatsCard,
} from "@/components/site/profile-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/lib/site/i18n";
import { useAppDetails, useFavourites, usePlaylists } from "@/lib/site/queries";
import { useSiteFavourites } from "@/lib/site/store/useSiteFavourites";
import { useSiteRecent } from "@/lib/site/store/useSiteRecent";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

/**
 * Compact "38h"-style label for the Listened stat: hours once past an hour,
 * otherwise minutes — same copy as the mobile profile.
 */
function formatListened(seconds: number): string {
  if (seconds <= 0) return "0m";
  const hours = Math.floor(seconds / 3600);
  if (hours > 0) return `${hours}h`;
  return `${Math.max(1, Math.round(seconds / 60))}m`;
}

export default function ProfilePage() {
  const router = useRouter();
  const { t } = useTranslation();
  const user = useSiteUser((s) => s.user);
  const signOut = useSiteUser((s) => s.signOut);
  const openAuth = useSiteUi((s) => s.openAuth);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const userId = user?.userId;
  // Page 1 of favourites is already cached by the shell's useSyncFavourites,
  // so `total` (total_records) arrives without an extra request.
  const favourites = useFavourites(1, userId);
  const playlists = usePlaylists(1);
  const recentTracks = useSiteRecent((s) => s.tracks);
  const appDetails = useAppDetails();

  const favoriteCount = favourites.data?.total ?? 0;
  const playlistCount = playlists.data?.total ?? 0;
  const appVersion = appDetails.data?.app_version || "1.0.0";
  // Unique-track approximation of the mobile SQLite listening stats.
  const listenedSeconds = recentTracks.reduce(
    (sum, track) => sum + (track.duration || 0),
    0,
  );

  const confirmLogout = () => {
    setLogoutOpen(false);
    useSiteFavourites.getState().clear();
    signOut();
    toast.success(t("common.logout"));
    // Logout always lands on the home page (web flow decision).
    router.push("/");
  };

  // Logged-out visitors are taken straight to login (auth modal) instead of
  // a dead guest profile. Read from getState() at mount only, so logging out
  // from this page doesn't immediately reopen the modal.
  useEffect(() => {
    if (!useSiteUser.getState().user) useSiteUi.getState().openAuth();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 pt-2 pb-10 sm:px-6">
      <header className="pb-1">
        <p className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase">
          {t("profile.eyebrow")}
        </p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-ink">
          {t("profile.title")}
        </h1>
      </header>

      {/* Hero — one layout at every width (mobile == desktop, owner request). */}
      <section className="blur-panel mt-4 mb-6 flex flex-col items-center gap-5 p-6 text-center">
        <ProfileAvatar
          name={user?.name ?? ""}
          online={Boolean(user)}
          className="size-20 shrink-0"
          textClass="text-3xl font-bold"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h2 className="truncate text-2xl font-bold tracking-tight text-ink">
              {user?.name || t("common.guest")}
            </h2>
            {user && (
              <span
                aria-hidden
                className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-primary"
              >
                PRO
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-sm text-subtle">
            {user?.email || t("common.notSignedIn")}
          </p>
          {!user && (
            <p className="mt-1.5 text-xs text-subtle">
              Sign in to play music and save favourites
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {user ? (
            <>
              <Link
                href="/profile/edit"
                className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_20px_-8px_rgba(194,65,12,0.75)] transition-colors duration-200 ease-house hover:bg-primary/90"
              >
                <Pencil className="size-4" />
                {t("profile.edit")}
              </Link>
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-destructive/40 bg-elevated px-5 text-sm font-medium text-destructive transition-colors duration-200 ease-house hover:bg-destructive/10"
              >
                <LogOut className="size-4" />
                {t("common.logout")}
              </button>
            </>
          ) : (
            <Button
              size="lg"
              className="h-10 rounded-full px-5"
              onClick={() => openAuth()}
            >
              <LogIn className="size-4" />
              {t("auth.signIn")}
            </Button>
          )}
        </div>
      </section>

      {/* Desktop layout dropped — one stacked column at every width. */}
      <div className="space-y-6">
      <div className="space-y-6">

      {/* Stats — Favorites / Playlists / Listened (mockup 3-up card). */}
      <StatsCard
        stats={[
          {
            icon: Heart,
            tone: "brand",
            value: String(favoriteCount),
            label: t("profile.statFavorites"),
          },
          {
            icon: ListMusic,
            tone: "purple",
            value: String(playlistCount),
            label: t("profile.playlists"),
          },
          {
            icon: Clock,
            tone: "orange",
            value: formatListened(listenedSeconds),
            label: t("profile.statListened"),
          },
        ]}
      />

      {/* My Music */}
      <nav aria-label={t("profile.myMusic")}>
        <SectionHeading label={t("profile.myMusic")} />
        <MenuCard>
          <MenuRow
            icon={Heart}
            tone="brand"
            label={t("profile.favorites")}
            sub={`${favoriteCount} ${t("profile.favoritesSub")}`}
            href="/library/favourites"
          />
          <MenuRow
            icon={ListMusic}
            tone="purple"
            label={t("profile.myPlaylists", "My Playlists")}
            sub={t("profile.myPlaylistsSub")}
            href="/library/playlists"
          />
          <MenuRow
            icon={Clock}
            tone="blue"
            label={t("profile.recent")}
            sub={t("profile.recentSub")}
            href="/recent"
          />
          <MenuRow
            icon={Disc}
            tone="green"
            label={t("profile.albums")}
            sub={t("profile.albumsSub")}
            href="/library/albums"
          />
          <MenuRow
            icon={Mic}
            tone="brand"
            label={t("profile.artists")}
            sub={t("profile.artistsSub")}
            href="/library/artists"
          />
        </MenuCard>
      </nav>
      </div>

      {/* Preferences */}
      <nav aria-label={t("profile.preferences")}>
        <SectionHeading label={t("profile.preferences")} />
        <MenuCard>
          <MenuRow
            icon={Settings}
            tone="blue"
            label={t("profile.settings")}
            sub={t("profile.settingsSub")}
            href="/profile/settings"
            chevron
          />
          <MenuRow
            icon={Contrast}
            tone="brand"
            label={t("settings.theme")}
            sub={t("settings.themeSub")}
            trailing={<ModeSegmented />}
          />
          <MenuRow
            icon={Info}
            tone="green"
            label={t("settings.version")}
            value={appVersion}
            badge={
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-primary uppercase">
                {t("settings.latest")}
              </span>
            }
          />
        </MenuCard>
      </nav>
      </div>

      {user && (
        <LogoutBannerButton
          label={t("profile.logoutAll")}
          onClick={() => setLogoutOpen(true)}
        />
      )}

      <AppFooter />

      {/* Never sign out on a stray click — same dialog as Settings. */}
      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>{t("common.logoutTitle")}</DialogTitle>
            <DialogDescription>{t("common.logoutMsg")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={confirmLogout}>
              {t("common.logout")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
