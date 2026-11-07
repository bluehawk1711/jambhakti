"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import LogoIcon from "@/assets/logo/logo-icon";
import { LoginForm } from "@/components/login-form";
import GlassCard from "@/components/ui/smoothui/glass-card";
import { hasSession } from "@/lib/api";

const HIGHLIGHTS = [
  { label: "Songs", value: "159" },
  { label: "Categories", value: "10" },
  { label: "Playlists", value: "10" },
];

export default function LoginPage() {
  const router = useRouter();

  // Already signed in → straight to the dashboard. The session cookie is
  // HttpOnly, so ask the server (`action=me`) instead of reading it.
  useEffect(() => {
    let active = true;
    hasSession()
      .then((signedIn) => {
        if (active && signedIn) router.replace("/dashboard");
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
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/dashboard" className="flex items-center gap-2 font-medium">
            <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <LogoIcon className="size-4 text-primary-foreground" />
            </span>
            Jambhakti
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-xs">
            <LoginForm />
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
        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-3">
            <LogoIcon className="size-8 text-white" />
            <span className="text-lg font-semibold tracking-tight">Jambhakti</span>
          </div>

          <div className="space-y-4">
            <h2 className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">
              Devotional music, managed with calm.
            </h2>
            <p className="max-w-sm text-sm text-white/85">
              Curate bhajans, artists and playlists, welcome new listeners, and keep the
              community clean — without a single ad in sight.
            </p>
          </div>

          <GlassCard
            interactive
            blur={12}
            border
            shadow
            radius={20}
            tint="rgba(255,255,255,0.12)"
            className="w-fit"
          >
            <div className="flex gap-8 px-6 py-4">
              {HIGHLIGHTS.map((h) => (
                <div key={h.label}>
                  <div className="text-xl font-semibold tabular-nums">{h.value}</div>
                  <div className="text-xs text-white/80">{h.label}</div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
