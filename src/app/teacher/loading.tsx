import { Skeleton } from "@/components/ui/skeleton"

export default function TeacherLoading() {
  return (
    <div className="space-y-32 max-w-6xl mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-xl">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-6 w-96" />
        </div>
      </div>

      <div className="grid gap-px bg-slate-100 border border-slate-100 md:grid-cols-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white p-12 space-y-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-12 w-20" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>

      <div className="space-y-12">
        <Skeleton className="h-10 w-48" />
        <div className="bg-white border border-slate-100 shadow-premium">
           <Skeleton className="h-[400px] w-full" />
        </div>
      </div>
    </div>
  )
}
