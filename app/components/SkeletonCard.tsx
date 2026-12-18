import { Skeleton } from "~/components/ui/skeleton"

export function SkeletonCard() {
  return (
    <div className="min-h-screen bg-zinc-950 font-sans">
      {/* Navbar skeleton */}
      <nav className="fixed top-0 left-0 right-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-24 bg-zinc-800" />
              <Skeleton className="h-4 w-10 rounded-full bg-zinc-800" />
            </div>
            <div className="hidden md:flex items-center gap-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-3 w-16 bg-zinc-800" />
              ))}
            </div>
            <div className="hidden md:flex items-center gap-3">
              <Skeleton className="h-9 w-20 rounded-md bg-zinc-800" />
              <Skeleton className="h-9 w-28 rounded-md bg-zinc-700" />
            </div>
            <div className="md:hidden">
              <Skeleton className="h-6 w-6 bg-zinc-800" />
            </div>
          </div>
        </div>
      </nav>

      {/* Hero skeleton */}
      <div className="relative min-h-screen flex items-center pt-20 overflow-hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="text-center space-y-6">
            <Skeleton className="h-12 sm:h-14 lg:h-16 w-3/4 mx-auto bg-zinc-800" />
            <Skeleton className="h-12 sm:h-14 lg:h-16 w-1/2 mx-auto bg-zinc-800" />
            <div className="pt-4 space-y-3">
              <Skeleton className="h-5 w-full max-w-2xl mx-auto bg-zinc-800/50" />
              <Skeleton className="h-5 w-3/4 max-w-xl mx-auto bg-zinc-800/50" />
            </div>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Skeleton className="h-14 w-56 rounded-lg bg-zinc-700" />
              <Skeleton className="h-14 w-44 rounded-lg bg-zinc-800" />
            </div>
            <div className="flex flex-wrap items-center gap-4 justify-center pt-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <Skeleton className="h-3.5 w-3.5 rounded-full bg-zinc-800" />
                  <Skeleton className="h-3 w-20 bg-zinc-800" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
