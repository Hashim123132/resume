import { Skeleton } from "~/components/ui/skeleton"

export default function ResumeSkeleton() {
  return (
    <main className="bg-white text-gray-800 dark:bg-black dark:text-gray-200 !pt-0 transition-colors duration-500">
      <nav className="flex flex-row justify-between items-center p-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-4 w-32" />
        </div>
      </nav>

      <div className="flex flex-row w-full max-lg:flex-col-reverse">
        <section className="bg-cover h-[100vh] sticky top-0 items-center justify-center bg-grid-pattern w-1/2 max-lg:w-full">
          <div className="m-4 h-[90%] max-2xl:h-fit rounded-2xl border border-gray-200 dark:border-white/10 p-2">
            <Skeleton className="w-full h-full rounded-xl" />
          </div>
        </section>

        <section className="feedback-section w-1/2 max-lg:w-full p-8">
          <Skeleton className="h-8 w-48 mb-8" />

          <div className="space-y-6">
            <div className="rounded-2xl border border-gray-200 dark:border-white/10 p-6 space-y-4">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>

            <div className="rounded-2xl border border-gray-200 dark:border-white/10 p-6 space-y-4">
              <Skeleton className="h-6 w-1/2" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            </div>

            <div className="rounded-2xl border border-gray-200 dark:border-white/10 p-6 space-y-4">
              <Skeleton className="h-6 w-2/3" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}
