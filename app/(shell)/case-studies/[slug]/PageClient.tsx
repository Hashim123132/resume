"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  Briefcase,
  User,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Zap, Sparkles, Wand2, Braces, Cpu } from "lucide-react";
import {
  SiNextdotjs,
  SiTypescript,
  SiTailwindcss,
  SiSupabase,
  SiNetlify,
  SiPostgresql,
  SiDeno,
} from "react-icons/si";
import BottomBar from "~/components/BottomBar";
import { caseStudies, getCaseStudyBySlug, type CaseStudy } from "~/data/caseStudies";

const TECH_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  "Next.js 16": SiNextdotjs,
  "TypeScript": SiTypescript,
  "Tailwind CSS v4": SiTailwindcss,
  "Supabase": SiSupabase,
  "Groq AI": Zap,
  "Google Gemini": Sparkles,
  "Netlify": SiNetlify,
  "GSAP": Wand2,
  "Radix UI": Braces,
  "PostgreSQL": SiPostgresql,
  "Deno": SiDeno,
};

function TechIcon({ name, size = 14 }: { name: string; size?: number }) {
  const Icon = TECH_ICONS[name] ?? Cpu;
  return <Icon size={size} className="shrink-0" />;
}

function ArchitectureDiagram({
  data,
  currentTheme,
}: {
  data: Record<string, any>;
  currentTheme: string;
}) {
  const nodes = data?.nodes ?? [];
  return (
    <div
      className={`rounded-xl p-6 ${currentTheme === "dark" ? "bg-zinc-800/50 border border-zinc-700" : "bg-gray-100 border border-gray-200"}`}
    >
      <div className="flex flex-col items-center gap-3">
        {nodes.map((node: string, i: number) => (
          <div key={i} className="flex flex-col items-center">
            <div
              className={`px-4 py-2 rounded-lg text-sm font-medium ${currentTheme === "dark" ? "bg-zinc-700 text-slate-200" : "bg-white text-gray-800 shadow-sm"}`}
            >
              {node}
            </div>
            {i < nodes.length - 1 && (
              <div
                className={`w-px h-6 ${currentTheme === "dark" ? "bg-zinc-600" : "bg-gray-300"}`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TimelineSection({
  data,
  currentTheme,
}: {
  data: Record<string, any>;
  currentTheme: string;
}) {
  const phases = data?.phases ?? [];
  return (
    <div className="space-y-6">
      {phases.map((phase: any, i: number) => (
        <div key={i} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${currentTheme === "dark" ? "bg-indigo-500/20 text-indigo-400" : "bg-indigo-100 text-indigo-700"}`}
            >
              {i + 1}
            </div>
            {i < phases.length - 1 && (
              <div
                className={`w-px flex-1 ${currentTheme === "dark" ? "bg-zinc-700" : "bg-gray-200"}`}
              />
            )}
          </div>
          <div className="pb-6">
            <h4
              className={`font-semibold mb-1 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
            >
              {phase.name}
            </h4>
            <p
              className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
            >
              {phase.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function TechStackSection({
  data,
  currentTheme,
}: {
  data: Record<string, any>;
  currentTheme: string;
}) {
  const technologies = data?.technologies ?? [];
  return (
    <div className="space-y-4">
      {technologies.map((tech: any, i: number) => (
        <div
          key={i}
          className={`rounded-lg p-4 ${currentTheme === "dark" ? "bg-zinc-800/50" : "bg-gray-50"}`}
        >
          <span
            className={`font-semibold text-sm flex items-center gap-2 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-700"}`}
          >
            <TechIcon name={tech.name} />
            {tech.name}
          </span>
          <p
            className={`text-sm mt-1 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
          >
            {tech.why}
          </p>
        </div>
      ))}
    </div>
  );
}

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 mt-1 justify-center">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
      <span className="text-[10px] font-semibold text-emerald-500">Live</span>
    </span>
  );
}

function MetricsSection({
  data,
  currentTheme,
}: {
  data: Record<string, any>;
  currentTheme: string;
}) {
  const metrics = data?.metrics ?? [];
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
      {metrics.map((m: any, i: number) => (
        <div
          key={i}
          className={`rounded-xl p-4 text-center ${currentTheme === "dark" ? "bg-zinc-800/50 border border-zinc-700" : "bg-white border border-gray-200"}`}
        >
          <div
            className={`text-2xl font-bold ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-700"}`}
          >
            {m.value}
          </div>
          {m.live && <LiveBadge />}
          <div
            className={`text-xs mt-1 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}
          >
            {m.label}
          </div>
        </div>
      ))}
    </div>
  );
}

function DefaultSection({
  content,
  currentTheme,
}: {
  content: string;
  currentTheme: string;
}) {
  return (
    <p
      className={`leading-relaxed ${currentTheme === "dark" ? "text-slate-300" : "text-gray-700"}`}
    >
      {content}
    </p>
  );
}

function SectionRenderer({
  section,
  currentTheme,
}: {
  section: CaseStudy["sections"][0];
  currentTheme: string;
}) {
  const renderContent = () => {
    switch (section.type) {
      case "architecture-diagram":
        return (
          <ArchitectureDiagram data={section.data ?? {}} currentTheme={currentTheme} />
        );
      case "timeline":
        return (
          <TimelineSection data={section.data ?? {}} currentTheme={currentTheme} />
        );
      case "tech-stack":
        return (
          <TechStackSection data={section.data ?? {}} currentTheme={currentTheme} />
        );
      case "metrics":
        return (
          <MetricsSection data={section.data ?? {}} currentTheme={currentTheme} />
        );
      default:
        return <DefaultSection content={section.content} currentTheme={currentTheme} />;
    }
  };

  return (
    <section className="mb-10">
      <h2
        className={`text-xl font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
      >
        {section.title}
      </h2>
      {renderContent()}
    </section>
  );
}

export default function CaseStudyDetail() {
  const params = useParams();
  const slug = params.slug as string;
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const cs = slug ? getCaseStudyBySlug(slug) : undefined;

  const [stats, setStats] = useState<{
    users?: number;
    analyses?: number;
    avgDurationMs?: number | null;
  } | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/.netlify/functions/stats")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data && typeof data.users === "number") {
          setStats(data);
        } else {
          setStatsError(true);
        }
      })
      .catch(() => {
        if (!cancelled) setStatsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);


  const effectiveSections = cs
    ? cs.sections.map((section) => {
        if (section.type !== "metrics") return section;
        const metrics = (section.data?.metrics ?? []) as {
          label: string;
          value: string;
        }[];
        const dynamic: Record<string, string> = {};
        if (stats) {
          dynamic["Users"] =
            typeof stats.users === "number"
              ? `${stats.users}+`
              : "Couldn't fetch — reload";
          dynamic["Analyses completed"] =
            typeof stats.analyses === "number"
              ? `${stats.analyses}+`
              : "Couldn't fetch — reload";
          dynamic["Avg. analysis time"] =
            typeof stats.avgDurationMs === "number" && stats.avgDurationMs > 0
              ? `${(stats.avgDurationMs / 1000).toFixed(1)}s`
              : "—";
        } else {
          const unavailable = statsError ? "Couldn't fetch — reload" : "…";
          dynamic["Users"] = unavailable;
          dynamic["Analyses completed"] = unavailable;
          dynamic["Avg. analysis time"] = unavailable;
        }

        return {
          ...section,
          data: {
            ...section.data,
            metrics: metrics.map((m) =>
              dynamic[m.label]
                ? { ...m, value: dynamic[m.label], live: !!stats }
                : m
            ),
          },
        };
      })
    : [];

  const liveUsersValue =
    stats && typeof stats.users === "number" ? `${stats.users}+ beta users` : null;
  const usersUnavailableValue =
    statsError ? "Couldn't fetch — reload" : "…";

  if (!cs) {
    return (
      <>
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
                <h1
                  className={`text-2xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                >
                  Case Study Not Found
                </h1>
                <Link
                  href="/case-studies"
                  className="text-indigo-500 hover:underline mt-4 inline-block"
                >
                  Back to Case Studies
                </Link>
              </div>
      </>
    );
  }

  return (
    <>
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
              <Link
                href="/case-studies"
                className={`flex items-center gap-2 mb-8 px-4 py-2 rounded-lg transition-colors ${currentTheme === "dark" ? "text-slate-400 hover:text-white hover:bg-white/5" : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"}`}
              >
                <ArrowLeft size={20} />
                Back to Case Studies
              </Link>

              <article
                className={`rounded-2xl overflow-hidden ${currentTheme === "dark" ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-gray-200"}`}
              >
                <img
                  src={cs.coverImage}
                  alt={cs.title}
                  className="w-full h-64 md:h-96 object-cover"
                />

                <div className="p-8 md:p-12">
                  <div className="flex items-center gap-4 mb-6 flex-wrap">
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-500">
                      {cs.projectType}
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500">
                      {cs.status}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-sm ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}
                    >
                      <Calendar size={14} />
                      {cs.timeline}
                    </span>
                    <span
                      className={`flex items-center gap-1 text-sm ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}
                    >
                      <Briefcase size={14} />
                      {cs.industry}
                    </span>
                  </div>

                  <h1
                    className={`text-3xl md:text-4xl font-bold mb-6 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                  >
                    {cs.title}
                  </h1>

                  <div
                    className={`flex items-center gap-2 mb-8 pb-8 border-b ${currentTheme === "dark" ? "border-zinc-800" : "border-gray-200"}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center ${currentTheme === "dark" ? "bg-zinc-800 text-indigo-400" : "bg-gray-100 text-indigo-600"}`}
                    >
                      <User size={20} />
                    </div>
                    <span
                      className={`font-medium ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                    >
                      {cs.role}
                    </span>
                  </div>

                  {/* Problem & Solution summary */}
                  <div className="mb-10 space-y-6">
                    <div
                      className={`rounded-xl p-6 ${currentTheme === "dark" ? "bg-red-500/5 border border-red-500/10" : "bg-red-50 border border-red-100"}`}
                    >
                      <div className="flex items-start gap-3">
                        <AlertCircle
                          size={20}
                          className="mt-0.5 text-red-400 shrink-0"
                        />
                        <div>
                          <h3
                            className={`font-semibold mb-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                          >
                            The Problem
                          </h3>
                          <p
                            className={`text-sm leading-relaxed ${currentTheme === "dark" ? "text-slate-300" : "text-gray-700"}`}
                          >
                            {cs.problem}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div
                      className={`rounded-xl p-6 ${currentTheme === "dark" ? "bg-emerald-500/5 border border-emerald-500/10" : "bg-emerald-50 border border-emerald-100"}`}
                    >
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          size={20}
                          className="mt-0.5 text-emerald-400 shrink-0"
                        />
                        <div>
                          <h3
                            className={`font-semibold mb-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                          >
                            The Solution
                          </h3>
                          <p
                            className={`text-sm leading-relaxed ${currentTheme === "dark" ? "text-slate-300" : "text-gray-700"}`}
                          >
                            {cs.solution}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Challenges */}
                  <div className="mb-10">
                    <h2
                      className={`text-xl font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                    >
                      Key Challenges
                    </h2>
                    <div className="space-y-4">
                      {cs.challenges.map((c, i) => (
                        <div
                          key={i}
                          className={`rounded-lg p-4 ${currentTheme === "dark" ? "bg-zinc-800/50" : "bg-gray-50"}`}
                        >
                          <h3
                            className={`font-semibold text-sm mb-1 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                          >
                            {c.title}
                          </h3>
                          <p
                            className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}
                          >
                            {c.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Tech Stack */}
                  <div className="mb-10">
                    <h2
                      className={`text-xl font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                    >
                      Tech Stack
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {cs.techStack.map((tech, i) => (
                        <span
                          key={i}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-2 ${currentTheme === "dark" ? "bg-zinc-800 text-slate-300 border border-zinc-700" : "bg-gray-100 text-gray-700 border border-gray-200"}`}
                        >
                          <TechIcon name={tech} />
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Results */}
                  <div className="mb-10">
                    <h2
                      className={`text-xl font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}
                    >
                      Results
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {cs.results.map((r, i) => {
                        const isLiveUsers = r.metric === "Users" && liveUsersValue !== null;
                        return (
                          <div
                            key={i}
                            className={`rounded-xl p-5 text-center ${currentTheme === "dark" ? "bg-zinc-800/50 border border-zinc-700" : "bg-white border border-gray-200"}`}
                          >
                            <div
                              className={`text-2xl font-bold ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-700"}`}
                            >
                              {isLiveUsers ? liveUsersValue : r.metric === "Users" ? usersUnavailableValue : r.value}
                            </div>
                            {isLiveUsers && <LiveBadge />}
                            <div
                              className={`text-xs mt-1 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}
                            >
                              {r.metric}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sections (flexible content) */}
                  <div
                    className={`pt-8 border-t ${currentTheme === "dark" ? "border-zinc-800" : "border-gray-200"}`}
                  >
                    {effectiveSections.map((section, i) => (
                      <SectionRenderer
                        key={i}
                        section={section}
                        currentTheme={currentTheme ?? "dark"}
                      />
                    ))}
                  </div>
                </div>
              </article>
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
