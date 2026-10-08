"use client";

/**
 * Profile — listener account and sign-in/out. Guests see a sign-in CTA,
 * not a dead end. (The "show ads" switch was removed at the user's request.)
 */

import {
  ChevronRight,
  FileText,
  LogIn,
  LogOut,
  Settings,
  Shield,
  UserRound,
  UserRoundPen,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useSiteUser } from "@/lib/site/store/useSiteUser";
import { useSiteUi } from "@/lib/site/store/useSiteUi";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="px-1 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">
      {children}
    </h2>
  );
}

function ProfileLink({
  href,
  icon: Icon,
  label,
  sub,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  sub: string;
}) {
  return (
    <Link
      href={href}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
        <Icon className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs text-muted-foreground">{sub}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export default function ProfilePage() {
  const user = useSiteUser((s) => s.user);
  const signOut = useSiteUser((s) => s.signOut);
  const openAuth = useSiteUi((s) => s.openAuth);

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Profile</h1>
        <p className="text-sm text-muted-foreground">Your listening account</p>
      </header>

      {/* Account card */}
      <section className="flex items-center gap-4 rounded-2xl border border-border/60 bg-card/60 p-5">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <UserRound className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          {user ? (
            <>
              <p className="truncate text-base font-semibold">
                {user.name || "Listener"}
              </p>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </>
          ) : (
            <>
              <p className="text-base font-semibold">Guest</p>
              <p className="text-sm text-muted-foreground">
                Sign in to play music and save favourites
              </p>
            </>
          )}
        </div>
        {user ? (
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={() => {
              signOut();
              toast.success("Signed out");
            }}
          >
            <LogOut className="size-4" />
            Log out
          </Button>
        ) : (
          <Button className="gap-2" onClick={() => openAuth()}>
            <LogIn className="size-4" />
            Sign in
          </Button>
        )}
      </section>

      <Separator />

      {/* Account links — Edit profile / Settings / Terms / Privacy (mobile profile parity). */}
      <nav aria-label="Profile links" className="space-y-2">
        <SectionTitle>Account</SectionTitle>
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card/60 [&>*+*]:border-t [&>*+*]:border-border/50">
          <ProfileLink
            href="/profile/edit"
            icon={UserRoundPen}
            label="Edit Profile"
            sub="Update your personal information"
          />
          <ProfileLink
            href="/profile/settings"
            icon={Settings}
            label="Settings"
            sub="Theme, language, about"
          />
          <ProfileLink
            href="/terms"
            icon={FileText}
            label="Terms & Conditions"
            sub="Legal terms of use"
          />
          <ProfileLink
            href="/privacy"
            icon={Shield}
            label="Privacy Policy"
            sub="How we handle your data"
          />
        </div>
      </nav>

      <Separator />


      <p className="text-center text-xs text-muted-foreground">
        Jambhakti · devotional streaming
      </p>
    </div>
  );
}
