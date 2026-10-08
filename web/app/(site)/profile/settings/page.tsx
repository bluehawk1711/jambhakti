"use client";

/**
 * Settings — mirror of mobile/app/settings/index.tsx sections (Appearance,
 * App, Support, Account) as flat cards. Theme reuses the shared ThemeToggle;
 * legal rows link to the new /terms and /privacy pages; logout asks first,
 * like mobile's AlertDialog.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  ChevronRight,
  FileText,
  Globe,
  Heart,
  Info,
  LogOut,
  Mail,
  Shield,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { ThemeToggle } from "@/components/theme-toggle";
import { useSiteUser } from "@/lib/site/store/useSiteUser";

const APP_VERSION = "1.0.0";
const CONTACT_EMAIL = "support@jambhakti.app";

interface RowProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub?: string;
  value?: string;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  danger?: boolean;
}

function SettingRow({
  icon: Icon,
  label,
  sub,
  value,
  href,
  onClick,
  chevron = false,
  danger = false,
}: RowProps) {
  const body = (
    <>
      <span
        className={
          danger
            ? "flex size-9 shrink-0 items-center justify-center rounded-lg bg-destructive/15 text-destructive"
            : "flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary"
        }
      >
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={
            danger
              ? "block truncate text-sm font-semibold text-destructive"
              : "block truncate text-sm font-semibold"
          }
        >
          {label}
        </span>
        {sub && (
          <span className="block truncate text-xs text-muted-foreground">{sub}</span>
        )}
      </span>
      {value && (
        <span className="max-w-40 truncate text-xs text-muted-foreground">{value}</span>
      )}
      {chevron && <ChevronRight className="size-4 shrink-0 text-muted-foreground" />}
    </>
  );

  const className =
    "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50";

  if (href) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick}>
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border/60 bg-card/60 [&>*+*]:border-t [&>*+*]:border-border/50">
      {children}
    </section>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-1 pb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">
      {children}
    </h2>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const user = useSiteUser((s) => s.user);
  const signOut = useSiteUser((s) => s.signOut);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const confirmLogout = () => {
    setLogoutOpen(false);
    signOut();
    toast.success("Signed out");
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Customize your listening</p>
      </header>

      {/* Appearance */}
      <div className="space-y-2">
        <SectionTitle>Appearance</SectionTitle>
        <SectionCard>
          <div className="flex w-full items-center gap-3 px-4 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Globe className="size-4.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Theme</span>
              <span className="block text-xs text-muted-foreground">
                Light or dark mode
              </span>
            </span>
            <ThemeToggle />
          </div>
          <SettingRow icon={Globe} label="Language" value="English" />
        </SectionCard>
      </div>

      {/* App */}
      <div className="space-y-2">
        <SectionTitle>App</SectionTitle>
        <SectionCard>
          <SettingRow icon={Info} label="Version" value={APP_VERSION} />
          <SettingRow
            icon={FileText}
            label="Terms & conditions"
            sub="Legal terms of use"
            value="View"
            href="/terms"
            chevron
          />
          <SettingRow
            icon={Shield}
            label="Privacy policy"
            sub="How we handle your data"
            value="View"
            href="/privacy"
            chevron
          />
        </SectionCard>
      </div>

      {/* Support */}
      <div className="space-y-2">
        <SectionTitle>Support</SectionTitle>
        <SectionCard>
          <SettingRow
            icon={Mail}
            label="Contact us"
            sub={CONTACT_EMAIL}
            href={`mailto:${CONTACT_EMAIL}`}
            chevron
          />
          <SettingRow
            icon={Heart}
            label="Rate this app"
            sub="Feedback welcome"
            onClick={() =>
              toast.info("Thanks!", {
                description: "Ratings open in the app stores.",
              })
            }
            chevron
          />
        </SectionCard>
      </div>

      {/* Account */}
      <div className="space-y-2">
        <SectionTitle>Account</SectionTitle>
        <SectionCard>
          <SettingRow
            icon={User}
            label="Profile"
            sub={user?.name || "Not signed in"}
            href="/profile/edit"
            chevron
          />
          {user && (
            <SettingRow
              icon={LogOut}
              label="Log out"
              danger
              onClick={() => setLogoutOpen(true)}
            />
          )}
        </SectionCard>
      </div>

      <Separator />

      <p className="pb-2 text-center text-xs text-muted-foreground">
        Jambhakti · Made with devotion
      </p>

      {/* Never sign out on a stray click — same dialog as mobile. */}
      <Dialog open={logoutOpen} onOpenChange={setLogoutOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Log out</DialogTitle>
            <DialogDescription>
              Are you sure you want to log out?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setLogoutOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmLogout}>Log out</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
