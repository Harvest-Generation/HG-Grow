import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 font-sans selection:bg-primary/20">
      
      {/* Navigation */}
      <header className="px-4 md:px-12 h-16 md:h-24 flex items-center gap-4 sticky top-0 bg-white/95 backdrop-blur-sm z-50 transition-colors border-b border-border">
        <Link className="flex items-center gap-3 group" href="#">
          <div className="relative">
            <Image src="/hg-logo.png" alt="Harvest Generation" width={32} height={32} className="object-cover rounded-xl" />
          </div>
          <span className="whitespace-nowrap font-bold text-lg md:text-xl tracking-tight text-slate-900">
            Harvest Generation
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-4 md:gap-8">
          <Link className="text-sm font-semibold text-slate-900 hover:text-slate-600 transition-colors hidden md:block tracking-wide" href="/login">
            Sign In
          </Link>
          <Link href="/register" className={cn(buttonVariants({ variant: "default" }), "text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 rounded-lg px-5 md:px-6 h-11 transition-colors")}>
            Get Started
          </Link>
        </nav>
      </header>

      <main className="relative flex flex-1">
        {/* Hero Section */}
        <section className="landing-hero relative flex w-full items-center justify-center overflow-hidden px-2 py-20 md:py-32">
          
          <div className="container px-6 mx-auto relative z-10 text-center">
            <div className="max-w-5xl mx-auto space-y-6">
              <h1 className="mx-auto max-w-5xl text-foreground">
                <span className="block text-[clamp(2.75rem,5vw,5rem)] font-semibold leading-[1.08] tracking-tight">Discipled to</span>{' '}
                <span className="landing-script mt-1 block text-[clamp(3rem,7vw,6.5rem)] leading-[1.1] text-primary">make disciples</span>
              </h1>
              
              <p className="max-w-2xl mx-auto text-lg md:text-xl text-muted-foreground font-medium leading-relaxed">
                A discipleship platform for Harvest Generation Church. Manage modules, track progress, and support learners.
              </p>
              
              <div className="flex items-center justify-center pt-2">
                <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "h-11 px-8 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-base font-semibold group transition-colors")}>
                  Start Learning
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

      </main>

      <footer className="w-full py-12 bg-white border-t border-slate-100">
        <div className="container px-6 mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-4">
             <Image src="/hg-logo.png" alt="Harvest Generation" width={32} height={32} className="object-cover rounded-xl grayscale" />
             <span className="font-bold tracking-tight text-slate-900">Harvest Generation</span>
          </div>
          <p className="text-sm font-medium tracking-wide text-slate-400">
            © {new Date().getFullYear()} Harvest Generation. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
