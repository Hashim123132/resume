"use client";

import { useTheme } from "next-themes";
import Link from "next/link";
import { Badge } from "~/components/ui/badge";
import BottomBar from "~/components/BottomBar";
import { ArrowLeft } from "lucide-react";

export default function WhatsNewPage() {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  return (
    <div
      className={`min-h-screen font-sans selection:bg-indigo-500/30 ${
        currentTheme === "dark"
          ? "bg-zinc-950 text-zinc-100"
          : "bg-white text-gray-900"
      }`}
    >
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-24">
        <Link
          href="/"
          className={`inline-flex items-center gap-1.5 text-sm mb-8 transition-colors ${
            currentTheme === "dark"
              ? "text-zinc-400 hover:text-white"
              : "text-gray-500 hover:text-gray-900"
          }`}
        >
          <ArrowLeft size={14} />
          Back to Home
        </Link>

        <div className="mb-10">
          <Badge
            variant="outline"
            className="border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 px-3 py-1 mb-4"
          >
            What&apos;s New?
          </Badge>
          <h1
            className={`text-3xl sm:text-4xl font-bold ${
              currentTheme === "dark" ? "text-white" : "text-gray-900"
            } mb-2`}
          >
            Product Updates
          </h1>
          <p
            className={`text-base ${
              currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"
            }`}
          >
            Stay up to date with the latest improvements and features in RezLens.
          </p>
        </div>

        <div
          className={`p-6 sm:p-8 rounded-2xl border ${
            currentTheme === "dark"
              ? "bg-zinc-900/50 border-zinc-800"
              : "bg-white border-gray-200 shadow-sm"
          }`}
        >
          <p
            className={`text-base ${
              currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"
            }`}
          >
            No updates yet. Check back soon for the latest RezLens features and improvements.
          </p>
        </div>
      </main>

      <BottomBar />
    </div>
  );
}
