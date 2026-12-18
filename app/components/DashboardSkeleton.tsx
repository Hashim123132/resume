"use client";

import { Skeleton } from "~/components/ui/skeleton"
import { useTheme } from "next-themes";

export default function DashboardSkeleton() {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const isDark = currentTheme === "dark";

  return (
    <div className={`flex h-screen overflow-hidden font-sans ${isDark ? "bg-black" : "bg-gray-50"}`}>
      <div className={`hidden lg:flex lg:w-72 lg:flex-col p-8 gap-4 border-r ${isDark ? "border-white/5" : "border-gray-200"}`}>
        <div className="flex items-center gap-2 mb-6">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-5 w-20" />
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>

      <div className={`flex-1 flex flex-col ${isDark ? "bg-black" : "bg-gray-50"}`}>
        <div className="flex items-center justify-end p-4 gap-3">
          <Skeleton className="h-8 w-24 rounded-md" />
          <Skeleton className="h-8 w-20 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>

        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="max-w-7xl mx-auto text-center mb-16">
            <Skeleton className="h-10 w-96 mx-auto mb-4" />
            <Skeleton className="h-5 w-64 mx-auto" />
          </div>

          <div className="max-w-7xl mx-auto space-y-6">
            <Skeleton className="h-6 w-48" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className={`rounded-2xl p-6 space-y-4 border ${isDark ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-12 w-12 rounded-xl" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <div className="flex gap-2">
                    <Skeleton className="h-8 w-20 rounded-md" />
                    <Skeleton className="h-8 w-20 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
