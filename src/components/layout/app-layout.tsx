'use client'

import React, { useTransition, useMemo } from 'react'
import Link from 'next/link'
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
  Sparkles,
  ChevronRight,
  User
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
import { UserRole } from '@/types'

interface AppLayoutProps {
  children: React.ReactNode
  user: {
    email: string
    role: UserRole
    full_name: string | null
  }
}

const NAV_ITEMS = {
  admin: [
    { name: 'Summary', href: '/admin', icon: LayoutDashboard },
    { name: 'Curriculum', href: '/admin/modules', icon: BookOpen },
    { name: 'Members', href: '/admin/users', icon: Users },
    { name: 'Analytics', href: '/admin/analytics', icon: Sparkles },
    { name: 'Updates', href: '/admin/whatsapp', icon: Bell },
  ],
  teacher: [
    { name: 'Summary', href: '/teacher', icon: LayoutDashboard },
    { name: 'Assigned', href: '/teacher/learners', icon: Users },
  ],
  learner: [
    { name: 'Today', href: '/learner', icon: LayoutDashboard },
    { name: 'Modules', href: '/learner/modules', icon: BookOpen },
    { name: 'Progress', href: '/learner/progress', icon: Sparkles },
  ],
}

export function AppLayout({ children, user }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  
  const items = useMemo(() => NAV_ITEMS[user.role] || [], [user.role])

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

  const SidebarContent = React.memo(() => (
    <div className="flex flex-col h-full bg-white border-r border-slate-100/80 relative z-20">
      <div className="px-10 py-12">
        <Link href={`/${user.role}`} className="flex flex-col gap-1 group transition-opacity hover:opacity-80">
          <h1 className="text-2xl font-serif italic tracking-tighter text-primary leading-none">
            Shepherd
          </h1>
          <p className="text-[9px] text-muted-foreground font-medium uppercase tracking-[0.3em]">
            Harvest Generation
          </p>
        </Link>
      </div>
      
      <ScrollArea className="flex-1 px-6">
        <nav className="space-y-1" aria-label="Sidebar Navigation">
          {items.map((item) => {
            const isActive = pathname === item.href || (item.href !== `/${user.role}` && pathname.startsWith(item.href))
            return (
              <Link
                key={item.name}
                href={item.href}
                prefetch={true}
                className={cn(
                  "flex items-center justify-between px-4 py-3 text-[13px] transition-all duration-200 group",
                  isActive 
                    ? "text-primary font-medium bg-secondary shadow-minimal" 
                    : "text-muted-foreground hover:text-primary hover:bg-slate-50"
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="flex items-center gap-3">
                  <item.icon className={cn("w-4 h-4 transition-colors", isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary")} strokeWidth={isActive ? 1.5 : 1.25} aria-hidden="true" />
                  <span className="tracking-tight">{item.name}</span>
                </div>
                {isActive && <div className="w-1 h-1 rounded-full bg-primary animate-in zoom-in duration-300" />}
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="p-8 mt-auto border-t border-slate-50 space-y-6">
        <div className="flex items-center gap-3 px-2 group">
          <div className="w-8 h-8 rounded-none bg-slate-50 flex items-center justify-center text-primary text-[10px] font-medium border border-slate-100 transition-colors group-hover:border-primary/20">
            {user.full_name?.[0] || user.email[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-primary truncate tracking-tight">{user.full_name || 'System User'}</p>
            <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-medium truncate">{user.role}</p>
          </div>
        </div>
        <button 
          onClick={handleSignOut}
          disabled={isPending}
          className="w-full text-left px-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground hover:text-red-500 transition-all flex items-center gap-2 disabled:opacity-50"
        >
          <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
          {isPending ? 'Exit...' : 'Logout'}
        </button>
      </div>
    </div>
  ))

  return (
    <div className="flex min-h-screen bg-background text-foreground font-sans selection:bg-primary/5">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-72 fixed inset-y-0 z-20 h-screen">
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <main className={cn(
        "flex-1 relative z-10 min-h-screen flex flex-col transition-all duration-300",
        "lg:pl-72"
      )}>
        {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between h-16 px-6 border-b border-slate-100 sticky top-0 bg-white/95 backdrop-blur-md z-30">
          <h1 className="text-xl font-serif italic tracking-tighter">Shepherd</h1>
          <Sheet>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="text-primary border-none shadow-none" aria-label="Open menu">
                  <Menu className="w-6 h-6" />
                </Button>
              }
            />
            <SheetContent side="left" className="p-0 w-72 bg-white border-r border-slate-100">
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </header>

        {/* Minimalist Header */}
        <header className="hidden lg:flex items-center justify-end h-16 px-12 sticky top-0 z-10 bg-background/50 backdrop-blur-sm border-b border-slate-50/50">
          <div className="flex items-center gap-8">
            <div className="h-4 w-px bg-slate-100" />
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary transition-colors" aria-label="Notifications">
              <Bell className="w-4 h-4" strokeWidth={1.25} />
            </Button>
          </div>
        </header>

        {/* Page Container with Entrance Animation */}
        <div key={pathname} className="p-8 md:p-16 lg:p-24 max-w-5xl mx-auto w-full flex-1 animate-in fade-in slide-in-from-bottom-2 duration-700 ease-out fill-mode-forwards">
          {children}
        </div>
      </main>
    </div>
  )
}
