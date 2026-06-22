import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { CursorGlowEffect } from '@/components/shared/CursorGlowEffect'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white p-4 md:p-8 relative overflow-hidden font-sans text-slate-900 selection:bg-slate-200">
      <CursorGlowEffect />
      
      {/* Back to Home Button */}
      <div className="absolute top-8 left-8 z-20">
        <Link 
          href="/" 
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-500 hover:text-slate-900 transition-colors group bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-full"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Home
        </Link>
      </div>

      <main className="w-full max-w-md relative z-10">
        <div className="mb-12 text-center flex flex-col items-center">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-slate-900">Harvest Generation</h1>
          <p className="text-slate-500 mt-2 font-medium tracking-tight">Access Portal</p>
        </div>
        {children}
      </main>
    </div>
  )
}
