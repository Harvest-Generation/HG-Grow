import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 md:p-8 relative overflow-hidden font-sans text-slate-900 selection:bg-blue-100">
      <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-blue-500 via-cyan-500 to-emerald-500" />
      
      {/* Back to Home Button */}
      <div className="absolute top-8 left-8 z-20">
        <Link 
          href="/" 
          className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Home
        </Link>
      </div>

      <main className="w-full max-w-md relative z-10">
        <div className="mb-8 text-center flex flex-col items-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">Harvest Generation</h1>
          <p className="text-slate-500 mt-2 font-medium">Portal Login</p>
        </div>
        {children}
      </main>
    </div>
  )
}
