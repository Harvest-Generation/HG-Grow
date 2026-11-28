import Link from 'next/link'
import { ArrowRight, BookOpen, CalendarCheck, LineChart, Users } from 'lucide-react'
import { cn } from '@/lib/utils'

const steps = [
  { title: 'Enter your email', body: 'Use the email your church has on file, or any email if you are new.' },
  { title: 'Type the 6-digit code', body: 'We email you a one-time code. No password to create or remember.' },
  { title: 'Start learning', body: 'Pick up where you left off with your modules and upcoming sessions.' },
]

const learnerFeatures = [
  { icon: BookOpen, title: 'Discipleship modules', body: 'Read lesson notes and study materials at your own pace, on any device.' },
  { icon: CalendarCheck, title: 'Session check-in', body: 'Scan the QR code shown during class to record your attendance.' },
  { icon: LineChart, title: 'Track your progress', body: 'See which modules you have completed and what comes next.' },
]

const leaderFeatures = [
  'Manage curriculum and upload study notes',
  'Schedule sessions and check learners in',
  'Track attendance and module completion',
  'View analytics and support each learner',
]

// Pill buttons mirror harvestgen.org: solid charcoal primary, outlined secondary.
const pill = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40'
const pillSolid = cn(pill, 'bg-primary text-primary-foreground hover:bg-primary/85')
const pillOutline = cn(pill, 'border border-primary bg-background text-foreground hover:bg-secondary')
const eyebrow = 'text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground'
const navLink = 'hidden min-h-11 items-center rounded-full px-4 text-sm font-medium text-foreground hover:bg-secondary lg:inline-flex'

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 md:h-20 md:px-8">
          <Link href="/" className="flex min-h-11 items-center whitespace-nowrap text-[15px] font-bold uppercase tracking-[0.025em]">
            Harvest Generation
          </Link>
          <nav aria-label="Main" className="ml-auto flex items-center gap-1 md:gap-2">
            <a href="#how-it-works" className={navLink}>How it works</a>
            <a href="#features" className={navLink}>Features</a>
            <Link href="/login" className={cn(pill, 'px-4 hover:bg-secondary')}>Sign in</Link>
            <Link href="/register" className={cn(pillSolid, 'hidden sm:inline-flex')}>Get started</Link>
          </nav>
        </div>
      </header>

      <main id="main" className="flex-1">
        <section aria-labelledby="hero-title" className="px-4 pb-20 pt-16 md:pb-28 md:pt-24">
          <div className="mx-auto max-w-4xl text-center">
            <p className={eyebrow}>Harvest Generation Church · Discipleship Platform</p>
            <h1 id="hero-title" className="mt-5 text-[clamp(2.75rem,7vw,5.5rem)] font-semibold leading-[0.96] tracking-[-0.05em]">
              Discipled to <span className="text-brand">make disciples</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground md:text-xl">
              A discipleship platform for Harvest Generation Church. Manage modules, track progress, and support learners.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/login" className={cn(pillSolid, 'w-full sm:w-auto')}>
                Start learning
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              <a href="#how-it-works" className={cn(pillOutline, 'w-full sm:w-auto')}>How it works</a>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              New or returning, just use your email. No password needed.
            </p>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 px-4 pb-16 md:pb-24">
          <div className="mx-auto max-w-6xl">
            <p className={eyebrow}>How it works</p>
            <h2 id="how-title" className="mt-2 text-3xl tracking-[-0.05em] md:text-[2.5rem] md:leading-none">Sign in in three steps</h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-3">
              {steps.map((step, i) => (
                <li key={step.title} className="rounded-2xl bg-card p-6 md:p-8">
                  <span aria-hidden="true" className="font-heading text-5xl font-semibold tracking-[-0.05em] text-brand">
                    0{i + 1}
                  </span>
                  <h3 className="mt-4 text-2xl tracking-[-0.045em]">
                    <span className="sr-only">Step {i + 1}: </span>{step.title}
                  </h3>
                  <p className="mt-2 text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="scroll-mt-20 bg-secondary px-4 py-16 md:py-24">
          <div className="mx-auto max-w-6xl">
            <p className={eyebrow}>Features</p>
            <h2 id="features-title" className="mt-2 max-w-2xl text-3xl tracking-[-0.05em] md:text-[2.5rem] md:leading-none">
              Everything for your discipleship journey
            </h2>

            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2 lg:grid-cols-1">
                <h3 className="sr-only">For learners</h3>
                <ul className="contents">
                  {learnerFeatures.map(f => (
                    <li key={f.title} className="flex gap-4 rounded-2xl bg-card p-6 sm:flex-col lg:flex-row lg:items-center">
                      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground">
                        <f.icon className="size-5" />
                      </span>
                      <div>
                        <p className="font-heading text-xl font-semibold tracking-[-0.04em]">{f.title}</p>
                        <p className="mt-1 text-muted-foreground">{f.body}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col rounded-2xl bg-primary p-6 text-primary-foreground md:p-8">
                <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-primary-foreground/15">
                  <Users className="size-5" />
                </span>
                <h3 className="mt-4 text-2xl tracking-[-0.045em] text-primary-foreground">For class leaders and admins</h3>
                <ul className="mt-4 space-y-3">
                  {leaderFeatures.map(item => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                      <span className="text-primary-foreground/90">{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-sm text-primary-foreground/80">Leaders sign in the same way. Your tools appear automatically based on your role.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Text on the terracotta band stays large (≥24px, or ≥18.66px bold) to meet WCAG contrast for large text. */}
        <section aria-labelledby="cta-title" className="bg-brand px-4 py-16 text-brand-foreground md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="cta-title" className="text-[clamp(2.5rem,6vw,4rem)] leading-none tracking-[-0.05em] text-brand-foreground">Ready to grow?</h2>
            <p className="mt-4 text-xl font-semibold">Sign in with your email to continue your discipleship journey.</p>
            <Link href="/login" className={cn(pill, 'mt-8 w-full bg-background text-foreground hover:bg-secondary sm:w-auto')}>
              Start learning
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-primary px-4 py-10 text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 md:flex-row">
          <span className="text-[15px] font-bold uppercase tracking-[0.025em]">Harvest Generation</span>
          <p className="text-sm text-primary-foreground/80">
            © {new Date().getFullYear()} Harvest Generation. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  )
}
