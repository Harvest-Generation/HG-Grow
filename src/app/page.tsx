import Link from 'next/link'
import { ArrowRight, BookOpen, BarChart3, Users, FileText, CheckCircle2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100">
      
      {/* Navigation */}
      <header className="px-6 lg:px-12 h-20 flex items-center sticky top-0 bg-white/80 backdrop-blur-md z-50 border-b border-slate-200">
        <Link className="flex items-center gap-2 group" href="#">
          <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <BookOpen className="h-4 w-4 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900">
            Harvest Generation
          </span>
        </Link>
        <nav className="ml-auto flex items-center gap-8">
          <Link className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors hidden md:block" href="#features">
            Features
          </Link>
          <Link className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors hidden md:block" href="#how-it-works">
            How it Works
          </Link>
          <div className="hidden md:block w-px h-5 bg-slate-200"></div>
          <Link className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors hidden md:block" href="/login">
            Sign In
          </Link>
          <Link href="/register" className={cn(buttonVariants({ variant: "default" }), "text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg px-5 shadow-sm")}>
            Get Started
          </Link>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="w-full pt-24 pb-20 md:pt-32 md:pb-32 bg-slate-50 relative overflow-hidden">
          <div className="container px-6 mx-auto relative z-10">
            <div className="max-w-4xl mx-auto text-center space-y-8">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-50 border border-indigo-100 text-sm font-semibold text-indigo-700">
                <span className="flex h-2 w-2 rounded-full bg-indigo-600"></span>
                Now available in early access
              </div>
              
              <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-[1.1] text-slate-900">
                Manage study progression with <span className="text-indigo-600">absolute clarity.</span>
              </h1>
              
              <p className="max-w-2xl mx-auto text-lg md:text-xl text-slate-600 leading-relaxed">
                The all-in-one platform for educators and study groups to distribute modules, track learner accountability, and oversee cohort progress in real time.
              </p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
                <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "h-14 px-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-md text-base font-semibold group")}>
                  Start Managing for Free
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="w-full py-24 bg-white border-y border-slate-200">
          <div className="container px-6 mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 mb-4">Everything you need to run your cohorts</h2>
              <p className="text-slate-600 max-w-2xl mx-auto text-lg">Built from the ground up to replace messy spreadsheets and endless email threads.</p>
            </div>
            
            <div className="grid gap-8 md:grid-cols-3 max-w-6xl mx-auto">
              <FeatureCard 
                icon={<FileText className="h-6 w-6 text-indigo-600" />}
                title="Seamless Note Distribution"
                desc="Upload PDFs and instantly distribute secure, expiring links to specific cohorts or individual learners."
              />
              <FeatureCard 
                icon={<BarChart3 className="h-6 w-6 text-indigo-600" />}
                title="Progress Analytics"
                desc="Get a bird's-eye view of who has completed their modules, who is falling behind, and who needs help."
              />
              <FeatureCard 
                icon={<Users className="h-6 w-6 text-indigo-600" />}
                title="Teacher Assignments"
                desc="Delegate oversight by assigning specific teachers to learner groups for personalized accountability."
              />
            </div>
          </div>
        </section>

        {/* How it Works Section */}
        <section id="how-it-works" className="w-full py-24 bg-slate-50">
          <div className="container px-6 mx-auto max-w-5xl">
            <div className="flex flex-col md:flex-row gap-16 items-center">
              <div className="flex-1 space-y-8">
                <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900">A smarter workflow for structured learning</h2>
                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm">1</div>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Sign Up & Log In</h3>
                      <p className="text-slate-600">Create your account to join the Harvest Generation platform and access your dashboard.</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm">2</div>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Enrol in a Module</h3>
                      <p className="text-slate-600">Browse available Bible study modules and enrol in the topics you want to explore.</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-shrink-0 mt-1">
                      <div className="flex items-center justify-center h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-sm">3</div>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Request Notes & Track Progress</h3>
                      <p className="text-slate-600">Receive your PDF study notes, complete your assignments, and track your spiritual growth.</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex-1 w-full relative">
                <div className="aspect-[4/3] rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden p-6">
                  {/* Mockup UI */}
                  <div className="flex flex-col h-full space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                      <div className="h-6 w-32 bg-slate-100 rounded-md"></div>
                      <div className="h-8 w-8 bg-slate-100 rounded-full"></div>
                    </div>
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 bg-slate-100 rounded-md"></div>
                            <div className="space-y-2">
                              <div className="h-3 w-24 bg-slate-200 rounded-sm"></div>
                              <div className="h-2 w-16 bg-slate-100 rounded-sm"></div>
                            </div>
                          </div>
                          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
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

      <footer className="w-full py-10 border-t border-slate-200 bg-white">
        <div className="container px-6 mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
             <BookOpen className="h-5 w-5 text-indigo-600" />
             <span className="font-semibold text-slate-900">Harvest Generation</span>
          </div>
          <p className="text-sm text-slate-500">
            © {new Date().getFullYear()} Harvest Generation. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}

function FeatureCard({ title, desc, icon }: { title: string, desc: string, icon: React.ReactNode }) {
  return (
    <div className="p-8 rounded-2xl bg-slate-50 border border-slate-100">
      <div className="h-12 w-12 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center mb-6">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-slate-900 mb-3">{title}</h3>
      <p className="text-slate-600 leading-relaxed">{desc}</p>
    </div>
  )
}
