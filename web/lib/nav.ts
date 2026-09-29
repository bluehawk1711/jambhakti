import {
  Bell,
  Disc3,
  Image,
  LayoutDashboard,
  LayoutGrid,
  ListMusic,
  MessageSquare,
  Mic,
  Music,
  Plus,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Group label used by the command palette. */
  group: string;
}

/** Full admin navigation — sidebar, navbar, palette and bloom menu all read this. */
export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, group: "Overview" },
  { label: "Songs", href: "/songs", icon: Music, group: "Content" },
  { label: "Categories", href: "/categories", icon: LayoutGrid, group: "Content" },
  { label: "Artists", href: "/artists", icon: Mic, group: "Content" },
  { label: "Albums", href: "/albums", icon: Disc3, group: "Content" },
  { label: "Playlists", href: "/playlists", icon: ListMusic, group: "Content" },
  { label: "Banners", href: "/banners", icon: Image, group: "Content" },
  { label: "Users", href: "/users", icon: Users, group: "Community" },
  { label: "Community", href: "/community", icon: MessageSquare, group: "Community" },
  { label: "Push", href: "/push", icon: Bell, group: "System" },
  { label: "Settings", href: "/settings", icon: Settings, group: "System" },
];

/** Quick-create targets for the BloomMenu. */
export const CREATE_ITEMS: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Song", href: "/songs/new", icon: Music },
  { label: "Category", href: "/categories?new=1", icon: LayoutGrid },
  { label: "Artist", href: "/artists?new=1", icon: Mic },
  { label: "Album", href: "/albums?new=1", icon: Disc3 },
  { label: "Playlist", href: "/playlists?new=1", icon: ListMusic },
  { label: "Banner", href: "/banners?new=1", icon: Image },
];

export const CREATE_TRIGGER = { label: "Create", icon: Plus };
