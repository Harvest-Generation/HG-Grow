'use client'

import React, { useTransition } from 'react'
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
  Bell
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

const navItems = {
  admin: [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Modules', href: '/admin/modules', icon: BookOpen },
    { name: 'Users', href: '/admin/users', icon: Users },
    { name: 'Analytics', href: '/admin/analytics', icon: LayoutDashboard },
    { name: 'WhatsApp', href: '/admin/whatsapp', icon: Bell },
  ],
  teacher: [
    { name: 'Dashboard', href: '/teacher', icon: LayoutDashboard },
    { name: 'My Learners', href: '/teacher/learners', icon: Users },
  ],
  learner: [
    { name: 'Dashboard', href: '/learner', icon: LayoutDashboard },
    { name: 'My Study', href: '/learner/modules', icon: BookOpen },
    { name: 'Progress', href: '/learner/progress', icon: LayoutDashboard },
  ],
}

export function AppLayout({ children, user }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const items = navItems[user.role] || []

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

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-slate-50/50 border-r border-slate-200/60 relative z-20">
      <div className="p-6 pb-4">
        <h1 className="text-xl font-serif font-semibold tracking-tight text-slate-900">
          Bible Study
        </h1>
        <p className="text-[10px] text-slate-500 font-medium uppercase tracking-widest mt-1">
          {user.role} Portal
        </p>
      </div>
      
      <ScrollArea className="flex-1 px-4">
        <nav className="space-y-2" aria-label="Sidebar Navigation">
          {items.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-6 py-2 text-sm font-medium transition-all duration-200 outline-none",
                  isActive 
                    ? "text-slate-900 bg-slate-100/50 border-r-2 border-slate-900" 
                    : "text-slate-500 hover:text-slate-900"
                )}
                aria-current={isActive ? 'page' : undefined}
              >
                <item.icon className={cn("w-4 h-4", isActive ? "text-slate-900" : "text-slate-400")} strokeWidth={1.5} aria-hidden="true" />
                {item.name}
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="p-6 mt-auto border-t border-slate-200/60">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-full bg-slate-200/50 flex items-center justify-center text-slate-700 text-xs font-serif border border-slate-300/50">
            {user.full_name?.[0] || user.email[0].toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">{user.full_name || 'User'}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>
        <Button 
          variant="ghost" 
          onClick={handleSignOut}
          disabled={isPending}
          className="w-full justify-start text-slate-500 hover:text-slate-900 hover:bg-slate-100/50 h-8 px-2 rounded-sm text-sm"
        >
          <LogOut className="w-3.5 h-3.5 mr-2" strokeWidth={1.5} aria-hidden="true" />
          {isPending ? 'Signing out...' : 'Sign Out'}
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-white text-slate-900 selection:bg-slate-200 font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 z-20 h-screen overflow-y-auto">
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <main className={cn(
        "flex-1 relative z-10 min-h-screen flex flex-col",
        "lg:pl-64"
      )}>
        <header className="lg:hidden flex items-center justify-between h-14 px-4 border-b border-slate-200/60 sticky top-0 bg-white/90 backdrop-blur-sm z-30">
          <h1 className="text-base font-serif font-medium text-slate-900">Bible Study</h1>
          <Sheet>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="text-slate-500 hover:text-slate-900" aria-label="Open menu">
                  <Menu className="w-6 h-6" />
                </Button>
              }
            />
            <SheetContent side="left" className="p-0 w-64 bg-slate-50 border-r border-slate-200/60">
              <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </header>

        {/* Desktop Top Header */}
        <header className="hidden lg:flex items-center justify-end h-16 px-8 sticky top-0 z-10 bg-white/80 backdrop-blur-sm border-b border-slate-200/60">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-slate-400 hover:text-slate-900 rounded-full" aria-label="Notifications">
              <Bell className="w-4 h-4" strokeWidth={1.5} />
            </Button>
          </div>
        </header>

        <div className="p-4 md:p-10 max-w-5xl mx-auto w-full flex-1 animate-in fade-in duration-500">
          {children}
        </div>
      </main>
    </div>
  )
}
