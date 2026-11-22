"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { ForgotPasswordDialog } from "@/components/admin/forgot-password-dialog";
import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "@/components/login-form";
import { hasSession } from "@/lib/api";
import { navigateAfterAuth } from "@/lib/admin-navigation";

export default function LoginPage() {
  const router = useRouter();

  // Already signed in → straight to the dashboard. The session cookie is
  // HttpOnly, so ask the server (`action=me`) instead of reading it.
  useEffect(() => {
    let active = true;
    hasSession()
      .then((signedIn) => {
        if (active && signedIn) navigateAfterAuth(router);
      })
      .catch(() => {
        // Backend unreachable: stay on the form so the visitor can retry.
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        {/* The brand mark is deliberately NOT a link: a <Link href="/dashboard">
            here would be prefetched while the visitor is signed out, and the
            proxy's redirect to /login would be cached under /dashboard — the
            stale entry then swallowed the post-login navigation. */}
        <div className="flex justify-center gap-2 md:justify-start">
          <div className="flex items-center gap-2 font-medium">
            <span className="flex size-8 items-center justify-center overflow-hidden rounded-lg bg-primary/10">
              <BrandMark
                imgClassName="size-8 rounded-lg object-contain"
                fallbackClassName="size-5 text-primary"
              />
            </span>
            Jambh Bhakti
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-sm md:max-w-md">
            <LoginForm />
            <div className="mt-4 text-center">
              <ForgotPasswordDialog />
            </div>
          </div>
        </div>
      </div>

      {/* Saffron brand panel — replaces login-02's missing placeholder image */}
      <div className="relative hidden overflow-hidden bg-card lg:block">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(120%_120%_at_20%_0%,#FF6B00_0%,#FF8C33_38%,#FFB366_65%,transparent_100%)] opacity-90 dark:opacity-70"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(80%_60%_at_80%_100%,rgba(0,0,0,0.45),transparent_60%)]"
        />
        <div className="relative flex h-full flex-col justify-center p-10 text-white">
          <div className="space-y-4">
            <h2 className="max-w-sm text-3xl leading-tight font-semibold tracking-tight">
              Devotional music, managed with calm.
            </h2>
            <p className="max-w-sm text-sm text-white/85">
              Curate bhajans, artists and playlists, welcome new listeners, and keep the
              community clean — without a single ad in sight.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
