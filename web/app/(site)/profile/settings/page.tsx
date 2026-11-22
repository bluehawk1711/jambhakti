"use client";

/**
 * Settings — mockup layout: account summary card on top, then the
 * "• APPEARANCE & LANGUAGE", "• APPLICATION & LEGAL" and
 * "• SUPPORT & COMMUNITY" sections with colored chips, the full-width
 * logout banner and the shared footer. Theme reuses ThemeToggle, the
 * language picker swaps the app dictionary, legal rows link to /terms and
 * /privacy, and logout always asks first.
 *
 * Deliberate deviation from the mockup: the "Player & Audio" section
 * (Audio Quality / Auto-expand mini player / Equalizer) is omitted — those
 * features don't exist on web, exactly like the mobile port.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  Contrast,
  FileText,
  Globe,
  Info,
  LogIn,
  Mail,
  Shield,
  Star,
} from "lucide-react";

import {
  AccountSummaryCard,
  AppFooter,
  LogoutBannerButton,
  MenuCard,
  MenuRow,
  ModeSegmented,
  SectionHeading,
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
import { LANGUAGES, useTranslation } from "@/lib/site/i18n";
import {
  useAppDetails,
  useFavourites,
  usePlaylists,
} from "@/lib/site/queries";
import { useSiteFavourites } from "@/lib/site/store/useSiteFavourites";
import { useSiteUi } from "@/lib/site/store/useSiteUi";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { cn } from "@/lib/utils";

const FALLBACK_VERSION = "1.0.0";

export default function SettingsPage() {
  const router = useRouter();
  const { t, language, setLanguage } = useTranslation();
  const user = useSiteUser((s) => s.user);
  const signOut = useSiteUser((s) => s.signOut);
  const openAuth = useSiteUi((s) => s.openAuth);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const userId = user?.userId;
  const favourites = useFavourites(1, userId);
  const playlists = usePlaylists(1);
  const appDetails = useAppDetails();

  const favoriteCount = favourites.data?.total ?? 0;
  const playlistCount = playlists.data?.total ?? 0;
  const appVersion = appDetails.data?.app_version || FALLBACK_VERSION;
  const appEmail = appDetails.data?.app_email;
  const appWebsite = appDetails.data?.app_website;

  const currentLangLabel =
    LANGUAGES.find((entry) => entry.code === language)?.nativeLabel ?? "English";

  const confirmLogout = () => {
    setLogoutOpen(false);
    useSiteFavourites.getState().clear();
    signOut();
    toast.success(t("common.logout"));
    // Logout always lands on the home page (web flow decision).
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-2 pb-10 sm:px-6">
      {/* Header + account card — stacked at every width (mobile == desktop,
          owner request: the 2-up desktop split looked bad). */}
      <div className="space-y-6">
      {/* AuraBeats appearance banner — glass panel, accent eyebrow. */}
      <header className="blur-panel p-5">
        <p className="text-[10px] font-bold tracking-[0.2em] text-accent uppercase">
          {t("settings.eyebrow")}
        </p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-ink">
          {t("settings.title")}
        </h1>
        <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink3">
          {t("settings.customize")}
        </p>
      </header>

      {/* Account card — identity + Edit pill + counts summary. */}
      {user ? (
        <div>
          <AccountSummaryCard
            name={user.name || "Listener"}
            email={user.email}
            avatarUrl={user.avatarUrl}
            favoriteCount={favoriteCount}
            playlistCount={playlistCount}
          />
        </div>
      ) : (
        <div className="blur-panel flex items-center gap-3 p-4">
          <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink3">
            {t("common.notSignedIn")} — sign in to save favourites and
            playlists.
          </p>
          <Button size="sm" className="rounded-full px-4" onClick={() => openAuth()}>
            <LogIn className="size-3.5" />
            {t("auth.signIn")}
          </Button>
        </div>
      )}
      </div>

      {/* Sections in one column at every width. */}
      <div className="space-y-6">
      {/* Appearance & Language */}
      <section>
        <SectionHeading label={t("settings.appearanceLanguage")} />
        <MenuCard>
          <MenuRow
            icon={Contrast}
            tone="brand"
            label={t("settings.theme")}
            sub={t("settings.themeSub")}
            trailing={<ModeSegmented />}
          />
          <MenuRow
            icon={Globe}
            tone="purple"
            label={t("settings.language")}
            sub={t("settings.languageSub")}
            value={currentLangLabel}
            onClick={() => setLangOpen(true)}
            chevron
          />
        </MenuCard>
      </section>

      {/* Application & Legal */}
      <section>
        <SectionHeading label={t("settings.appLegal")} />
        <MenuCard>
          <MenuRow
            icon={Info}
            tone="blue"
            label={t("settings.version")}
            value={appVersion}
            badge={
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-primary uppercase">
                {t("settings.latest")}
              </span>
            }
          />
          <MenuRow
            icon={FileText}
            tone="orange"
            label={t("settings.terms")}
            value={t("settings.view")}
            href="/terms"
            chevron
          />
          <MenuRow
            icon={Shield}
            tone="green"
            label={t("settings.privacyPolicy")}
            value={t("settings.view")}
            href="/privacy"
            chevron
          />
        </MenuCard>
      </section>

      {/* Support & Community */}
      <section>
        <SectionHeading label={t("settings.supportCommunity")} />
        <MenuCard>
          <MenuRow
            icon={Mail}
            tone="brand"
            label={t("settings.contact")}
            sub={appEmail || t("settings.notConfigured")}
            href={appEmail ? `mailto:${appEmail}` : undefined}
            onClick={
              appEmail
                ? undefined
                : () =>
                    toast.info(t("settings.contact"), {
                      description: t("settings.notConfigured"),
                    })
            }
            chevron
          />
          {appWebsite && (
            <MenuRow
              icon={Globe}
              tone="blue"
              label={t("settings.website")}
              sub={appWebsite.replace(/^https?:\/\//, "")}
              onClick={() =>
                window.open(appWebsite, "_blank", "noopener,noreferrer")
              }
              chevron
            />
          )}
          <MenuRow
            icon={Star}
            tone="yellow"
            label={t("settings.rate")}
            sub={t("settings.rateSub")}
            onClick={() =>
              toast.info("Thanks!", {
                description: "Ratings open in the app stores.",
              })
            }
            chevron
          />
        </MenuCard>
      </section>
      </div>

      {user && (
        <LogoutBannerButton
          label={t("settings.logoutAll")}
          onClick={() => setLogoutOpen(true)}
        />
      )}

      <AppFooter />

      {/* Never sign out on a stray click — same dialog as Profile. */}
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

      {/* Language picker — same two locales as the mobile app. */}
      <Dialog open={langOpen} onOpenChange={setLangOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>{t("lang.title", "Language")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {LANGUAGES.map((entry) => {
              const selected = language === entry.code;
              return (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => {
                    setLanguage(entry.code);
                    setLangOpen(false);
                    toast.success(
                      entry.code === "hi" ? "भाषा बदल गई" : "Language changed",
                    );
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors duration-200 ease-house",
                    "focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none",
                    selected
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-hairline text-foreground hover:bg-elevated",
                  )}
                >
                  <span>{entry.nativeLabel}</span>
                  {selected && <Check className="size-4" />}
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
