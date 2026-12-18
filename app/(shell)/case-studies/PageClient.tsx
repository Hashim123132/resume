"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ChevronRight, Calendar, Briefcase } from "lucide-react";
import { useTheme } from "next-themes";
import BottomBar from "~/components/BottomBar";
import { caseStudies } from "~/data/caseStudies";

export default function CaseStudiesIndex() {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const [searchQuery, setSearchQuery] = useState("");


  const filtered = caseStudies.filter(
    (cs) =>
      cs.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cs.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cs.industry.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cs.projectType.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
              <div className="text-center mb-12">
                <h1
                  className={`text-4xl md:text-5xl font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                >
                  Case Studies
                </h1>
                <p
                  className={`text-lg max-w-2xl mx-auto ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
                >
                  Deep dives into how RezLens is built — architecture decisions,
                  migration stories, and technical breakdowns.
                </p>
              </div>

              <div className="relative max-w-xl mx-auto mb-12">
                <Search
                  className={`absolute left-4 top-1/2 -translate-y-1/2 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`}
                  size={20}
                />
                <input
                  type="text"
                  placeholder="Search case studies..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full pl-12 pr-4 py-4 rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${currentTheme === "dark" ? "bg-zinc-900 border-zinc-800 text-white placeholder-slate-500" : "bg-white border-gray-200 text-gray-900 placeholder-gray-400"}`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filtered.map((cs) => (
                  <Link
                    key={cs.slug}
                    href={`/case-studies/${cs.slug}`}
                    className={`rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 ${currentTheme === "dark" ? "bg-zinc-900 border border-zinc-800 hover:border-indigo-500/30" : "bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-lg"}`}
                  >
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={cs.coverImage}
                        alt={cs.title}
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                      <div className="absolute top-4 left-4 flex gap-2">
                        <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/90 text-white">
                          {cs.projectType}
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/90 text-white">
                          {cs.status}
                        </span>
                      </div>
                    </div>

                    <div className="p-6">
                      <div
                        className={`flex items-center gap-3 text-xs mb-3 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}
                      >
                        <span className="flex items-center gap-1">
                          <Briefcase size={12} />
                          {cs.industry}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar size={12} />
                          {cs.timeline}
                        </span>
                      </div>

                      <h2
                        className={`text-xl font-bold mb-3 line-clamp-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                      >
                        {cs.title}
                      </h2>

                      <p
                        className={`text-sm mb-4 line-clamp-3 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
                      >
                        {cs.excerpt}
                      </p>

                      <div className="flex items-center">
                        <span
                          className={`flex items-center gap-2 text-sm font-medium ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"}`}
                        >
                          Read Case Study
                          <ChevronRight size={16} />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {filtered.length === 0 && (
                <div className="text-center py-16">
                  <Search
                    className={`mx-auto mb-4 ${currentTheme === "dark" ? "text-slate-600" : "text-gray-400"}`}
                    size={48}
                  />
                  <p
                    className={`text-lg ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
                  >
                    No case studies found matching &ldquo;{searchQuery}&rdquo;
                  </p>
                </div>
              )}
            </div>
        <div
          className={`py-8 px-4 text-center border-t ${currentTheme === "dark" ? "border-zinc-800 bg-black" : "border-gray-200 bg-gray-50"}`}
        >
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Have questions or suggestions? Email us at{" "}
            <a
              href="mailto:contact@rezlens.app"
              className="text-indigo-400 hover:text-indigo-300 underline"
            >
              contact@rezlens.app
            </a>
          </p>
        </div>
        <BottomBar />
    </>
  );
}
