import { Skeleton } from "~/components/ui/skeleton"

export default function SettingsSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden font-sans bg-black">
      <div className="hidden lg:flex lg:w-72 lg:flex-col p-8 gap-4 border-r border-white/5">
        <div className="flex items-center gap-2 mb-6">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-20" />
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>

      <div className="flex-1 flex flex-col bg-black">
        <div className="flex items-center justify-end p-4 px-6 gap-3">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-20 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>

        <main className="flex-grow relative overflow-y-auto">
          <div className="px-4 lg:px-8 relative z-10 w-full max-w-4xl mx-auto mt-8">
            <div className="space-y-8">
              <section className="space-y-4">
                <Skeleton className="h-4 w-40" />
                <div className="border border-white/10 bg-[#141517] rounded-2xl p-6 space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                  </div>
                  <Skeleton className="h-10 w-40 rounded-xl" />
                </div>
              </section>

              <section className="space-y-4">
                <Skeleton className="h-4 w-28" />
                <div className="border border-white/10 bg-[#141517] rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-14 w-14 rounded-2xl" />
                    <div className="space-y-2">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-4 w-48" />
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <Skeleton className="h-4 w-20" />
                <div className="border border-white/10 bg-[#141517] rounded-2xl p-6 space-y-4">
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                  <Skeleton className="h-10 w-32 rounded-xl" />
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
