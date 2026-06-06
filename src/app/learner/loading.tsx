import { Skeleton } from "@/components/ui/skeleton"

export default function LearnerLoading() {
  return (
    <div className="space-y-32 max-w-5xl mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-12 border-b border-slate-100 pb-12">
        <div className="space-y-4 max-w-xl">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-6 w-96" />
        </div>
        <Skeleton className="h-24 w-64" />
      </div>

      <div className="grid gap-16 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
           <Skeleton className="h-96 w-full" />
        </div>
        <div className="lg:col-span-4 space-y-12 lg:pt-8">
           <div className="space-y-10 border-l border-slate-100 pl-10">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
           </div>
        </div>
      </div>

      <div className="space-y-16">
        <Skeleton className="h-12 w-64" />
        <div className="grid gap-px bg-slate-100 border border-slate-100 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-80 w-full bg-white" />
          ))}
        </div>
      </div>
    </div>
  )
}
