"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SearchIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { AppSidebar } from "@/components/app-sidebar";
import { AuthGuard } from "@/components/auth-guard";
import { BottomPlayer } from "@/components/admin/bottom-player";
import { BrandLogo } from "@/components/admin/brand-logo";
import { CommandPalette, type CommandItem } from "@/components/motion/command-palette";
import { BloomMenu } from "@/components/motion/bloom-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { NotchNavbar } from "@/components/ui/notch-navbar";
import { SearchModal, type SearchResult } from "@/components/ui/search-modal";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CREATE_ITEMS, CREATE_TRIGGER, NAV_ITEMS } from "@/lib/nav";
import { useGlobalSearch, useLogout } from "@/lib/queries";
import { useAuthStore } from "@/lib/store/useAuthStore";

/**
 * Authenticated app chrome: fixed notch navbar + icon sidebar + ⌘K palette +
 * global search modal + BloomMenu quick-create.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { setTheme, resolvedTheme } = useTheme();
  const signOut = useAuthStore((s) => s.signOut);
  const logoutMutation = useLogout();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);
  const search = useGlobalSearch(deferredQuery);

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        signOut();
        router.replace("/login");
      },
    });
  };

  const paletteItems = useMemo<CommandItem[]>(() => {
    const nav: CommandItem[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.href}`,
      label: item.label,
      group: "Navigate",
      icon: item.icon,
      keywords: [item.group],
      onSelect: () => router.push(item.href),
    }));
    const create: CommandItem[] = CREATE_ITEMS.map((item) => ({
      id: `create-${item.label}`,
      label: `New ${item.label}`,
      group: "Create",
      icon: item.icon,
      hint: "C",
      onSelect: () => router.push(item.href),
    }));
    const prefs: CommandItem[] = [
      {
        id: "toggle-theme",
        label: "Toggle dark mode",
        group: "Preferences",
        onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      { id: "logout", label: "Log out", group: "Preferences", onSelect: handleLogout },
    ];
    return [...create, ...nav, ...prefs];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, resolvedTheme, logoutMutation, signOut]);

  const searchResults = useMemo<SearchResult[]>(() => {
    const data = search.data;
    if (!data) return [];
    return [
      ...data.songs.map((s) => ({
        name: s.title,
        meta: "Song",
        avatar: s.thumbnail || undefined,
        href: `/songs?search=${encodeURIComponent(s.title)}`,
      })),
      ...data.users.map((u) => ({
        name: u.name,
        meta: u.email,
        href: `/users?search=${encodeURIComponent(u.email)}`,
      })),
      ...data.categories.map((c) => ({
        name: c.name,
        meta: "Category",
        href: `/categories?highlight=${c.id}`,
      })),
    ];
  }, [search.data]);

  const navActions = (
    <div className="flex items-center gap-3">
      <BloomMenu
        items={CREATE_ITEMS.map((c) => ({ label: c.label, icon: c.icon }))}
        onSelect={(label) => {
          const target = CREATE_ITEMS.find((c) => c.label === label);
          if (target) router.push(target.href);
        }}
        className="hidden sm:inline-flex"
      />
      <Button
        variant="ghost"
        size="icon"
        className="size-9"
        aria-label="Search (opens global search)"
        onClick={() => setSearchOpen(true)}
      >
        <SearchIcon className="size-4" />
      </Button>
      <ThemeToggle />
    </div>
  );

  // Global tooltips (sidebar, nav) open in 150ms instead of Base UI's 600ms.
  return (
    <AuthGuard>
      <TooltipProvider delay={150}>
      <SidebarProvider
        defaultOpen
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
          } as React.CSSProperties
        }
      >
        <AppSidebar variant="inset" />
        <SidebarInset className="min-h-svh bg-background">
          <NotchNavbar
            className="left-0 right-0 md:left-(--sidebar-width) md:group-has-data-[collapsible=icon]/sidebar-wrapper:left-(--sidebar-width-icon)!"
            mobileItems={NAV_ITEMS.map((i) => ({ label: i.label, href: i.href, icon: i.icon }))}
            actions={navActions}
            logo={
              <Link
                href="/dashboard"
                className="flex items-center justify-center relative group"
              >
                <BrandLogo
                  imgClassName="w-7 h-7 object-contain"
                  fallbackClassName="w-7 h-7 text-primary rotate-180 hover:scale-105 transition-transform relative z-10"
                />
              </Link>
            }
          />
          <main className="flex flex-1 flex-col px-4 pb-20 pt-20 lg:px-6">{children}</main>
          <footer className="px-4 pb-28 text-center text-xs text-muted-foreground lg:px-6">
            Jambhakti Admin · {CREATE_TRIGGER.label} anything from the navbar
          </footer>
          <BottomPlayer />
        </SidebarInset>

        <CommandPalette
          items={paletteItems}
          shortcut="k"
          placeholder="Search commands, pages, actions…"
          emptyMessage="No commands found"
        />

        <SearchModal
          modal
          open={searchOpen}
          onOpenChange={setSearchOpen}
          hotkey={null}
          placeholder="Search songs, users, categories…"
          defaultQuery=""
          onQueryChange={setSearchQuery}
          results={searchResults}
          tags={[
            { label: "Content" },
            { label: "Community" },
          ]}
          quickActions={NAV_ITEMS.slice(0, 5).map((item) => ({
            label: `Go to ${item.label}`,
            icon: <item.icon className="h-4 w-4" />,
            shortcut: "G",
            onClick: () => {
              setSearchOpen(false);
              router.push(item.href);
            },
          }))}
          onSelectResult={(result) => {
            setSearchOpen(false);
            if (result.href) router.push(result.href);
          }}
        />
      </SidebarProvider>
      </TooltipProvider>
    </AuthGuard>
  );
}
