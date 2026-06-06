export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 md:p-8 relative overflow-hidden font-sans text-slate-900 selection:bg-indigo-100">
      <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-indigo-500" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="mb-8 text-center flex flex-col items-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">Harvest Generation</h1>
          <p className="text-slate-500 mt-2 font-medium">Portal Login</p>
        </div>
        {children}
      </div>
    </div>
  )
}
