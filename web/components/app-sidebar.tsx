"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import { BrandLogo } from "@/components/admin/brand-logo"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import { NAV_ITEMS } from "@/lib/nav"
import { useLogout } from "@/lib/queries"
import { useAuthStore } from "@/lib/store/useAuthStore"
import { cn } from "@/lib/utils"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter()
  const admin = useAuthStore((s) => s.admin)
  const signOut = useAuthStore((s) => s.signOut)
  const logoutMutation = useLogout()
  const { state, isMobile } = useSidebar()

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      // Logout revokes the token and clears the HttpOnly cookie server-side;
      // this only drops the cached profile.
      onSettled: () => {
        signOut()
        router.replace("/login")
      },
    })
  }

  const user = {
    name: admin?.username ?? "Admin",
    email: admin?.email ?? "",
    avatar: "",
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        {/* Collapse lives inside the sidebar: row when expanded, stacked
            under the logo when collapsed to icon width. */}
        <div
          className={cn(
            "flex items-center gap-1",
            state === "collapsed" && !isMobile && "flex-col"
          )}
        >
          <SidebarMenu className="min-w-0 flex-1">
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Jambh Bhakti Admin"
                className="data-[slot=sidebar-menu-button]:p-1.5!"
                render={<Link href="/dashboard" />}
              >
                <BrandLogo
                  imgClassName="size-5! object-contain"
                  fallbackClassName="size-5! text-primary"
                />
                <span className="text-base font-semibold">Jambh Bhakti</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
          <SidebarTrigger className="size-10 shrink-0 text-sidebar-foreground/70 hover:text-sidebar-foreground [&>svg]:size-5" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={NAV_ITEMS.map((item) => ({
            title: item.label,
            url: item.href,
            icon: <item.icon className="size-4" />,
          }))}
          onCreate={() => router.push("/songs/new")}
          onInbox={() => router.push("/community")}
        />
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} onLogout={handleLogout} />
      </SidebarFooter>
    </Sidebar>
  )
}
