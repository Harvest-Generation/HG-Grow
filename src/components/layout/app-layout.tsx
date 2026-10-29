'use client'

import { roleHome, ROLE_LABELS } from '@/lib/auth/roles'

import React, { useTransition, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { signOut } from '@/lib/actions/auth.actions'
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Settings,
  LogOut,
  Menu,
  Bell,
  ChartNoAxesCombined,
  BarChart3,
  BookMarked,
  TrendingUp,
  Calendar,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle
} from '@/components/ui/sheet'
import type { UserRole } from '@/lib/types/app.types'
import type { AdminPermission } from '@/lib/auth/roles'
import { buildNavigation, type NavKey } from '@/lib/navigation'

interface AppLayoutProps {
  children: React.ReactNode
  user: {
    email: string
    role: UserRole
    full_name: string | null
    avatar_url?: string | null
  }
  /** Granted permissions, used only to decide which navigation items to show. */
  permissions?: AdminPermission[]
}

const NAV_ICONS: Record<NavKey, LucideIcon> = {
  dashboard: LayoutDashboard, curriculum: BookOpen, sessions: Calendar, tracking: BarChart3,
  analytics: ChartNoAxesCombined, members: Users, permissions: ShieldCheck, settings: Settings,
  learning: BookMarked, 'my-curriculum': BookOpen, progress: TrendingUp,
}

export function AppLayout({ children, user, permissions = [] }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false)

  // Close mobile menu when pathname changes
  React.useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [pathname])
  
  const items = useMemo(
    () => buildNavigation(user.role, permissions).map(item => ({ ...item, icon: NAV_ICONS[item.key] })),
    [user.role, permissions]
  )

  function handleSignOut() {
    startTransition(async () => {
      const result = await signOut()
      if (!result.success) {
        toast.error(result.error)
        return
      }
      router.push('/login')
    })
  }

  const renderSidebar = () => (
    <div className="flex flex-col h-full bg-card border-r border-border relative z-20">
      <div className="px-6 py-8">
        <Link href={roleHome(user.role)} className="flex items-center gap-3 group transition-opacity hover:opacity-90">
          <div className="relative">
            <Image src="/hg-logo.png" alt="Harvest Generation" width={40} height={40} className="object-cover rounded-lg" />
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-800 leading-none">
              Harvest Generation
            </h1>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              Learning Platform
            </p>
          </div>
        </Link>
      </div>
      
      <ScrollArea className="flex-1 px-4">
        <nav className="space-y-1" aria-label="Sidebar Navigation">
          {items.map((item) => {
            const isRootPath = ['/admin', '/learner'].includes(item.href)
            const isActive = pathname === item.href || (!isRootPath && pathname.startsWith(item.href + '/'))
            return (
              <Link
                key={item.name}
                href={item.href}
                prefetch={true}
                className={cn(
                  "flex min-h-11 items-center justify-between px-4 py-2 rounded-lg text-sm transition-colors duration-150 group",
                  isActive 
                    ? "text-primary font-semibold bg-primary/10"
                    : "text-muted-foreground hover:text-primary hover:bg-muted"
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="flex items-center gap-3">
                  <item.icon className={cn("w-4 h-4 transition-colors", isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary")} strokeWidth={isActive ? 1.5 : 1.25} aria-hidden="true" />
                  <span className="tracking-tight">{item.name}</span>
                </div>
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="p-6 mt-auto border-t border-border space-y-4">
        <div className="flex items-center gap-3 px-2 group">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-bold transition-colors group-hover:bg-primary/15 overflow-hidden relative">
            {user.avatar_url ? (
              <Image 
                src={user.avatar_url} 
                alt={user.full_name || 'Profile picture'} 
                fill 
                className="object-cover"
                unoptimized
              />
            ) : (
              <span className="relative z-10">{user.full_name?.[0] || user.email[0].toUpperCase()}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-primary truncate tracking-tight">{user.full_name || 'System User'}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium truncate">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <button 
          onClick={handleSignOut}
          disabled={isPending}
          className="w-full min-h-11 text-left px-2 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          {isPending ? 'Exit...' : 'Logout'}
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground font-sans selection:bg-primary/5 overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 fixed inset-y-0 z-20 h-screen">
        {renderSidebar()}
      </aside>

      {/* Main Content */}
      <main className={cn(
        "flex-1 relative z-10 min-h-screen flex flex-col w-full overflow-x-hidden",
        "lg:pl-72"
      )}>
        {/* Mobile Header: menu, brand, account */}
        <header className="lg:hidden flex items-center gap-3 h-16 px-4 md:px-6 border-b border-border sticky top-0 bg-background z-30">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger className="touch-target-44 inline-flex items-center justify-center p-2 -ml-2 text-primary hover:bg-muted rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50" aria-label="Open navigation menu">
              <Menu className="w-6 h-6" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-72 bg-popover [&>div]:border-r-0">
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
              {renderSidebar()}
            </SheetContent>
          </Sheet>
          <Link href={roleHome(user.role)} className="flex items-center gap-2 group min-w-0">
            <Image src="/hg-logo.png" alt="" width={28} height={28} className="object-cover rounded-lg shrink-0" />
            <span className="text-lg font-semibold tracking-tight group-hover:text-primary transition-colors text-foreground truncate">Harvest Generation</span>
          </Link>
          <Link
            href={user.role === 'super_admin' ? '/admin/settings' : '/learner/settings'}
            className="touch-target-44 ml-auto w-9 h-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-bold overflow-hidden relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            aria-label={`Account settings for ${user.full_name || user.email}`}
          >
            {user.avatar_url
              ? <Image src={user.avatar_url} alt="" fill className="object-cover" unoptimized />
              : <span aria-hidden="true">{user.full_name?.[0] || user.email[0].toUpperCase()}</span>}
          </Link>
        </header>

        {/* Minimalist Header */}
        <header className="hidden lg:flex items-center justify-end h-16 px-8 sticky top-0 z-10 bg-background border-b border-border">
          <div className="flex items-center gap-4">
            <div className="h-4 w-px bg-border" />
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary transition-colors" aria-label="Notifications">
              <Bell className="w-4 h-4" strokeWidth={1.25} />
            </Button>
          </div>
        </header>

        {/* Page Container with Entrance Animation */}
        <div key={pathname} className="p-4 py-6 md:p-6 lg:p-8 max-w-7xl mx-auto w-full flex-1 overflow-x-hidden">
          {children}
        </div>
      </main>
    </div>
  )
}
