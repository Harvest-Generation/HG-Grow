import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background px-4 pb-8 pt-20 md:p-8 relative overflow-x-hidden font-sans text-foreground">

      <div className="absolute top-4 left-4 md:top-8 md:left-8 z-20">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-foreground transition-colors bg-card border border-border hover:bg-secondary px-4 h-11 rounded-full"
        >
          <ArrowLeft aria-hidden="true" className="w-4 h-4" />
          Back to home
        </Link>
      </div>

      <main className="m-auto w-full max-w-md relative z-10">
        <div className="mb-8 text-center flex flex-col items-center">
          <h1 className="text-3xl md:text-4xl font-semibold tracking-[-0.05em]">Harvest Generation</h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Access Portal</p>
        </div>
        {children}
      </main>
    </div>
  )
}
