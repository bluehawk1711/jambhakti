"use client"

import { useDeferredValue, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { SearchIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { AppSidebar } from "@/components/app-sidebar"
import { AuthGuard } from "@/components/auth-guard"
import { BottomPlayer } from "@/components/admin/bottom-player"
import {
  CommandPalette,
  type CommandItem,
} from "@/components/motion/command-palette"
import { BloomMenu } from "@/components/motion/bloom-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { SearchModal, type SearchResult } from "@/components/ui/search-modal"
import { TooltipIconButton } from "@/components/ui/tooltip-icon-button"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { CREATE_ITEMS, NAV_ITEMS } from "@/lib/nav"
import { useGlobalSearch, useLogout } from "@/lib/queries"
import { useAuthStore } from "@/lib/store/useAuthStore"

/**
 * Authenticated app chrome: plain top bar (search, quick-create, theme) +
 * icon sidebar + ⌘K palette + global search modal.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { setTheme, resolvedTheme } = useTheme()
  const signOut = useAuthStore((s) => s.signOut)
  const logoutMutation = useLogout()

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const deferredQuery = useDeferredValue(searchQuery)
  const search = useGlobalSearch(deferredQuery)

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        signOut()
        router.replace("/login")
      },
    })
  }

  const paletteItems = useMemo<CommandItem[]>(() => {
    const nav: CommandItem[] = NAV_ITEMS.map((item) => ({
      id: `nav-${item.href}`,
      label: item.label,
      group: "Navigate",
      icon: item.icon,
      keywords: [item.group],
      onSelect: () => router.push(item.href),
    }))
    const create: CommandItem[] = CREATE_ITEMS.map((item) => ({
      id: `create-${item.label}`,
      label: `New ${item.label}`,
      group: "Create",
      icon: item.icon,
      hint: "C",
      onSelect: () => router.push(item.href),
    }))
    const prefs: CommandItem[] = [
      {
        id: "toggle-theme",
        label: "Toggle dark mode",
        group: "Preferences",
        onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      {
        id: "logout",
        label: "Log out",
        group: "Preferences",
        onSelect: handleLogout,
      },
    ]
    return [...create, ...nav, ...prefs]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, resolvedTheme, logoutMutation, signOut])

  const searchResults = useMemo<SearchResult[]>(() => {
    const data = search.data
    if (!data) return []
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
    ]
  }, [search.data])

  const navActions = (
    <div className="flex items-center gap-3">
      <BloomMenu
        items={CREATE_ITEMS.map((c) => ({ label: c.label, icon: c.icon }))}
        onSelect={(label) => {
          const target = CREATE_ITEMS.find((c) => c.label === label)
          if (target) router.push(target.href)
        }}
        className="hidden sm:inline-flex"
      />
      <TooltipIconButton
        label="Search"
        variant="ghost"
        size="icon"
        className="size-9"
        onClick={() => setSearchOpen(true)}
      >
        <SearchIcon className="size-4" />
      </TooltipIconButton>
      <ThemeToggle />
    </div>
  )

  // Global tooltips (sidebar, nav) open in 150ms instead of Base UI's 600ms.
  return (
    <AuthGuard>
      <TooltipProvider delay={150}>
        {/* admin-scope: crisper card/border tokens for the management UI
            (see globals.css — same palette, denser contrast). Covers the
            sidebar + inset so both surfaces match. */}
        <SidebarProvider
          className="admin-scope"
          defaultOpen
          style={
            {
              "--sidebar-width": "calc(var(--spacing) * 72) ",
            } as React.CSSProperties
          }
        >
          <AppSidebar variant="inset" />
          <SidebarInset className="min-h-svh overflow-x-hidden bg-background">
            {/* Plain top bar — search, quick-create, theme. */}
            <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur lg:px-6">
              <SidebarTrigger className="md:hidden" />
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="hidden h-9 w-full max-w-sm items-center gap-2 rounded-md border border-border bg-muted/50 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted sm:flex"
                aria-label="Search songs, users, categories"
              >
                <SearchIcon className="size-4" />
                <span className="truncate">
                  Search songs, users, categories…
                </span>
                <kbd className="ml-auto rounded border border-border bg-background px-1.5 py-0.5 font-sans text-[0.65rem] text-muted-foreground">
                  ⌘K
                </kbd>
              </button>
              <TooltipIconButton
                label="Search"
                variant="ghost"
                size="icon"
                className="size-9 sm:hidden"
                onClick={() => setSearchOpen(true)}
              >
                <SearchIcon className="size-4" />
              </TooltipIconButton>
              <div className="ml-auto flex items-center gap-1.5">
                {navActions}
              </div>
            </header>
            <main className="flex flex-1 flex-col px-4 pt-6 pb-20 lg:px-6">
              {children}
            </main>
            <footer className="px-4 pb-28 text-center text-xs text-muted-foreground lg:px-6">
              Jambh Bhakti Admin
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
            tags={[{ label: "Content" }, { label: "Community" }]}
            quickActions={NAV_ITEMS.slice(0, 5).map((item) => ({
              label: `Go to ${item.label}`,
              icon: <item.icon className="h-4 w-4" />,
              shortcut: "G",
              onClick: () => {
                setSearchOpen(false)
                router.push(item.href)
              },
            }))}
            onSelectResult={(result) => {
              setSearchOpen(false)
              if (result.href) router.push(result.href)
            }}
          />
        </SidebarProvider>
      </TooltipProvider>
    </AuthGuard>
  )
}
