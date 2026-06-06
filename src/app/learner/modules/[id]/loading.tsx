import { Skeleton } from "@/components/ui/skeleton"

export default function ModuleLoading() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 animate-in fade-in duration-500">
      <div className="mb-8 space-y-4">
        <Skeleton className="h-10 w-96" />
        <Skeleton className="h-6 w-full" />
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-20" />
        </div>
      </div>

      <div className="bg-white rounded-none border border-slate-200 p-6">
        <Skeleton className="h-[70vh] w-full" />
      </div>
    </div>
  )
}
