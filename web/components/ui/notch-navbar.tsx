"use client"
import { useState } from "react"
import Link from "next/link"
import { Menu, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { ThemeToggle } from "@/components/theme-toggle"
import LogoIcon from '@/assets/logo/logo-icon'
import { motion, AnimatePresence } from "framer-motion"

// Helper component for navigation links
const NavLink = ({ href, icon: Icon, label }: { href: string; icon: React.ComponentType<{ className?: string }>; label: string }) => (
  <Link 
    href={href} 
    className="group flex items-center gap-1.5 text-sm font-medium text-foreground/70 hover:text-foreground transition-colors whitespace-nowrap"
  >
    <Icon className="w-4 h-4 opacity-70 group-hover:opacity-100" />
    <span>{label}</span>
  </Link>
)

export interface NotchNavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

export function NotchNavbar({
  className,
  logo,
  leftItems,
  rightItems,
  mobileItems,
  start,
  actions,
  ...props
}: React.HTMLAttributes<HTMLElement> & {
  logo?: React.ReactNode
  /** Nav links rendered left of the notch (desktop only). */
  leftItems?: NotchNavItem[]
  /** Nav links rendered right of the notch (desktop only). */
  rightItems?: NotchNavItem[]
  /** Links shown in the mobile menu overlay. Defaults to left + right items. */
  mobileItems?: NotchNavItem[]
  /** Rendered in the left slot, before everything else (e.g. the sidebar collapse trigger). */
  start?: React.ReactNode
  /** Replaces the default Log in / Sign up cluster (desktop + mobile menu). */
  actions?: React.ReactNode
}) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const items = {
    left: leftItems ?? [],
    right: rightItems ?? [],
    mobile: mobileItems ?? [...(leftItems ?? []), ...(rightItems ?? [])],
  }

  return (
    <>
      <header className={cn("fixed top-0 inset-x-0 z-50 h-16 flex px-0", className)} {...props}>
        
        {/* Left Side Bar - Flexible width */}
        <div className="flex-1 h-10 bg-zinc-50 dark:bg-black z-20 relative min-w-0">
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <line x1="0" y1="39.5" x2="100%" y2="39.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
            <line x1="0" y1="36.5" x2="100%" y2="36.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
          </svg>
        </div>

        {/* Responsive Notch Container - 3 Slices */}
        <div className="flex h-16 relative z-10 shrink-0 -ml-px">
          
          {/* Left Slice (Corner) */}
          <div className="w-[50px] h-full relative shrink-0">
            {/* Glass Background */}
            <div className="absolute inset-0 bg-zinc-50 dark:bg-black" style={{ clipPath: "path('M0 0 H50 V64 C25 64 25 40 0 40 Z')" }} />
            {/* Outlines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 50 64">
              <path d="M0 39.5 C25 39.5 25 63.5 50 63.5" fill="none" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
              <path d="M0 36.5 C25 36.5 25 60.5 50 60.5" fill="none" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
            </svg>
          </div>

          {/* Center Slice (Flexible Content Area) */}
          <div className="flex-1 h-full relative min-w-0 -ml-px">
             {/* Background & Lines Layer */}
             <div className="absolute inset-0 bg-zinc-50 dark:bg-black">
                 <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                   <line x1="0" y1="63.5" x2="100%" y2="63.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
                   <line x1="0" y1="60.5" x2="100%" y2="60.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
                 </svg>
             </div>

             {/* Content Layer — three equal regions keep the logo optically centered */}
             <div className="relative flex h-full w-full items-end px-4 pb-2 md:px-8">
               
               {/* Left: start slot + desktop links + mobile menu button */}
               <div className="mb-1 flex min-w-0 flex-1 basis-0 items-center justify-start gap-4">
                 {start}
                 {items.left.length > 0 && (
                   <nav className="hidden md:flex shrink-0 gap-8">
                     {items.left.map(item => (
                       <NavLink key={item.label} {...item} />
                     ))}
                   </nav>
                 )}
                 {items.mobile.length > 0 && (
                   <button 
                     className="md:hidden p-1 text-foreground/70 hover:text-foreground transition-colors"
                     onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                     aria-label="Toggle menu"
                   >
                     {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                   </button>
                 )}
               </div>

              {/* Logo (Center) — `logo={null}` opts out entirely (admin keeps
                  its brand in the sidebar only). */}
              <div className="flex justify-center shrink-0 mx-2 md:mx-4 mt-1">
                {logo === null ? null : (logo ?? (
                  <Link href="/dashboard" className="flex items-center justify-center relative group">
                    <LogoIcon className="w-7 h-7 text-primary rotate-180 hover:scale-105 transition-transform relative z-10" />
                  </Link>
                ))}
              </div>

               {/* Right: desktop links + actions (visible at every size) */}
               <div className="mb-1 flex min-w-0 flex-1 basis-0 items-center justify-end gap-6">
                 {items.right.length > 0 && (
                   <nav className="hidden md:flex shrink-0 items-center gap-6">
                     {items.right.map(item => (
                       <NavLink key={item.label} {...item} />
                     ))}
                   </nav>
                 )}

                 <div className="flex shrink-0 items-center gap-2 md:gap-3 md:border-l md:border-foreground/10 md:pl-4">
                   {actions ?? (
                     <>
                       <ThemeToggle />
                       <Link href="/login" className="text-sm font-medium text-foreground/70 hover:text-foreground transition-colors whitespace-nowrap">
                         Log in
                       </Link>
                       <Link href="/signup" className="px-3 py-1.5 text-sm font-medium text-background bg-foreground rounded-2xl hover:bg-foreground/90 transition-colors shadow-sm shadow-foreground/10 whitespace-nowrap">
                         Sign up
                       </Link>
                     </>
                   )}
                 </div>
               </div>

             </div>
          </div>

          {/* Right Slice (Corner) */}
          <div className="w-[50px] h-full relative shrink-0 -ml-px">
            {/* Glass Background */}
            <div className="absolute inset-0 bg-zinc-50 dark:bg-black" style={{ clipPath: "path('M0 0 H50 V40 C25 40 25 64 0 64 Z')" }} />
            {/* Outlines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 50 64">
              <path d="M0 63.5 C25 63.5 25 39.5 50 39.5" fill="none" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
              <path d="M0 60.5 C25 60.5 25 36.5 50 36.5" fill="none" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
            </svg>
          </div>

        </div>

        {/* Right Side Bar - Flexible width */}
        <div className="flex-1 h-10 bg-zinc-50 dark:bg-black z-20 relative min-w-0 -ml-px">
          <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
            <line x1="0" y1="39.5" x2="100%" y2="39.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
            <line x1="0" y1="36.5" x2="100%" y2="36.5" stroke="currentColor" strokeOpacity={0.05} strokeWidth={0.5} className="text-foreground" />
          </svg>
        </div>

      </header>

      {/* Mobile Menu Overlay (nav links only — actions live in the header) */}
      <AnimatePresence>
        {isMobileMenuOpen && items.mobile.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 top-16 z-40 bg-zinc-50 dark:bg-black border-b border-foreground/5 p-4 md:hidden shadow-lg"
          >
             <nav className="flex flex-col gap-2">
               {items.mobile.map(item => (
                 <Link 
                   key={item.label} 
                   href={item.href}
                   className="flex items-center gap-3 p-3 rounded-lg hover:bg-foreground/5 transition-colors"
                   onClick={() => setIsMobileMenuOpen(false)}
                 >
                   <item.icon className="w-5 h-5 opacity-70" />
                   <span className="font-medium text-foreground/90">{item.label}</span>
                 </Link>
               ))}
             </nav>

          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
