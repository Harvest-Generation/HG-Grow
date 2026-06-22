import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, BookOpen, BarChart3, Users, FileText, CheckCircle2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CursorGlowEffect } from '@/components/shared/CursorGlowEffect'

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100">
      
      {/* Navigation */}
      <header className="px-6 md:px-12 h-24 flex items-center sticky top-0 bg-white/80 backdrop-blur-3xl z-50 transition-all duration-300 border-b border-transparent hover:border-slate-100">
        <Link className="flex items-center gap-3 group" href="#">
          <div className="relative group-hover:scale-105 transition-transform duration-500 ease-out">
            <Image src="/hg-logo.png" alt="Harvest Generation" width={32} height={32} className="object-cover rounded-xl" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900">
            Harvest Generation
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-8">
          <Link className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors hidden md:block tracking-wide" href="#features">
            Features
          </Link>
          <Link className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors hidden md:block tracking-wide" href="#how-it-works">
            How it Works
          </Link>
          <Link className="text-sm font-semibold text-slate-900 hover:text-slate-600 transition-colors hidden md:block tracking-wide" href="/login">
            Sign In
          </Link>
          <Link href="/register" className={cn(buttonVariants({ variant: "default" }), "text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-full px-6 h-10 shadow-sm transition-transform hover:scale-105 duration-300 ease-out")}>
            Get Started
          </Link>
        </nav>
      </header>

      <main className="flex-1 relative">
        {/* Hero Section */}
        <section className="w-full pt-32 pb-40 md:pt-48 md:pb-56 relative overflow-hidden flex items-center justify-center bg-transparent">
          <CursorGlowEffect />
          
          <div className="container px-6 mx-auto relative z-10 text-center">
            <div className="max-w-5xl mx-auto space-y-10">
              <h1 className="text-6xl md:text-8xl lg:text-[100px] font-extrabold tracking-tighter leading-[0.95] text-slate-900 animate-fade-in-up opacity-0">
                Grow in <span className="text-transparent bg-clip-text bg-gradient-to-br from-slate-900 via-indigo-800 to-slate-900">the Word.</span>
              </h1>
              
              <p className="max-w-2xl mx-auto text-xl md:text-2xl text-slate-500 font-medium tracking-tight leading-relaxed animate-fade-in-up opacity-0 delay-100">
                A discipleship platform for Harvest Generation Church. Manage modules, track progress, and support learners.
              </p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-10 animate-fade-in-up opacity-0 delay-200">
                <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "h-14 px-10 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-base font-semibold group transition-all duration-300 ease-out hover:scale-105 hover:shadow-xl hover:shadow-slate-900/20")}>
                  Start Learning
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link href="#how-it-works" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-14 px-10 rounded-full border-slate-200 text-slate-900 hover:bg-slate-50 text-base font-semibold transition-all duration-300 ease-out")}>
                  Learn More
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="w-full py-32 bg-slate-50">
          <div className="container px-6 mx-auto">
            <div className="text-center mb-24 max-w-3xl mx-auto animate-fade-in-up opacity-0 delay-100">
              <h2 className="text-4xl md:text-6xl font-bold tracking-tighter text-slate-900 mb-6">Equip the Church.</h2>
              <p className="text-slate-500 text-xl font-medium tracking-tight">A simple environment for spiritual growth and learning.</p>
            </div>
            
            <div className="grid gap-6 md:grid-cols-2 max-w-5xl mx-auto">
              <div className="animate-fade-in-up opacity-0 delay-200 h-full">
                <FeatureCard 
                  icon={<FileText className="h-8 w-8" />}
                  title="Study Notes"
                  desc="Download PDF study materials for your enrolled modules."
                />
              </div>
              <div className="animate-fade-in-up opacity-0 delay-300 h-full">
                <FeatureCard 
                  icon={<BarChart3 className="h-8 w-8" />}
                  title="Track Progress"
                  desc="Track your completed modules and progression."
                />
              </div>
            </div>
          </div>
        </section>

        {/* How it Works Section */}
        <section id="how-it-works" className="w-full py-40 bg-white">
          <div className="container px-6 mx-auto max-w-7xl">
            <div className="flex flex-col lg:flex-row gap-24 items-center">
              <div className="flex-1 space-y-12">
                <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-slate-900 leading-[1.1]">A clear path forward.</h2>
                <div className="space-y-10">
                  <div className="flex gap-6 group">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-12 w-12 rounded-full bg-slate-100 text-slate-900 font-bold text-lg group-hover:bg-slate-900 group-hover:text-white transition-colors duration-500">1</div>
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-3 tracking-tight">Passwordless Login</h3>
                      <p className="text-slate-500 text-lg leading-relaxed font-medium">Enter your email to receive a secure One-Time Password (OTP). No passwords to remember.</p>
                    </div>
                  </div>
                  <div className="flex gap-6 group">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-12 w-12 rounded-full bg-slate-100 text-slate-900 font-bold text-lg group-hover:bg-slate-900 group-hover:text-white transition-colors duration-500">2</div>
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-3 tracking-tight">Enrol</h3>
                      <p className="text-slate-500 text-lg leading-relaxed font-medium">Browse available modules and enrol in the topics you want to explore.</p>
                    </div>
                  </div>
                  <div className="flex gap-6 group">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-12 w-12 rounded-full bg-slate-100 text-slate-900 font-bold text-lg group-hover:bg-slate-900 group-hover:text-white transition-colors duration-500">3</div>
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900 mb-3 tracking-tight">Learn</h3>
                      <p className="text-slate-500 text-lg leading-relaxed font-medium">Download study notes, complete your modules, and grow in your faith.</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 w-full relative animate-fade-in-up opacity-0 delay-500">
                <div className="animate-float aspect-square md:aspect-[4/3] rounded-[40px] bg-slate-50 border border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden p-8 flex flex-col transition-transform duration-700 hover:scale-[1.02]">
                  {/* Minimalist Mockup UI */}
                  <div className="flex flex-col h-full space-y-6">
                    <div className="flex justify-between items-center pb-6 border-b border-slate-200">
                      <div className="h-8 w-40 bg-slate-200/60 rounded-full"></div>
                      <div className="h-12 w-12 bg-slate-200/60 rounded-full"></div>
                    </div>
                    <div className="space-y-4 flex-1">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center justify-between p-5 bg-white rounded-2xl shadow-sm border border-slate-100">
                          <div className="flex items-center gap-5">
                            <div className="h-12 w-12 bg-slate-100 rounded-xl"></div>
                            <div className="space-y-3">
                              <div className="h-4 w-32 bg-slate-200 rounded-full"></div>
                              <div className="h-3 w-20 bg-slate-100 rounded-full"></div>
                            </div>
                          </div>
                          <CheckCircle2 className="h-6 w-6 text-slate-900" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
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

function FeatureCard({ title, desc, icon }: { title: string, desc: string, icon: React.ReactNode }) {
  return (
    <div className="p-10 rounded-[32px] bg-white border border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50 hover:-translate-y-2 transition-all duration-500 group flex flex-col h-full">
      <div className="h-16 w-16 rounded-2xl bg-slate-50 text-slate-900 flex items-center justify-center mb-8 group-hover:bg-slate-900 group-hover:text-white transition-colors duration-500">
        <div className="group-hover:scale-110 transition-all duration-500">
          {icon}
        </div>
      </div>
      <h3 className="text-2xl font-bold tracking-tight text-slate-900 mb-4">{title}</h3>
      <p className="text-slate-500 font-medium leading-relaxed text-lg">{desc}</p>
    </div>
  )
}

