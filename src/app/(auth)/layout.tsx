import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white px-4 pb-8 pt-20 md:p-8 relative overflow-x-hidden font-sans text-slate-900 selection:bg-slate-200">
      
      {/* Back to Home Button */}
      <div className="absolute top-4 left-4 md:top-8 md:left-8 z-20">
        <Link 
          href="/" 
          className="flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-500 hover:text-slate-900 transition-colors group bg-slate-50 hover:bg-slate-100 px-4 h-11 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          Home
        </Link>
      </div>

      <main className="m-auto w-full max-w-md relative z-10">
        <div className="mb-8 md:mb-12 text-center flex flex-col items-center">
          <h1 className="text-3xl md:text-4xl font-semibold tracking-tighter text-slate-900">Harvest Generation</h1>
          <p className="text-slate-500 mt-2 font-medium tracking-tight">Access Portal</p>
        </div>
        {children}
      </main>
    </div>
  )
}
