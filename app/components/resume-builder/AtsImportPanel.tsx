"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { AlertTriangle, ChevronDown, ChevronUp, Sparkles, Wand2 } from "lucide-react";
import { AutoImprovePanel } from "./AutoImprovePanel";
import type { ResumeState } from "~/templates/types";

export interface AtsImportData {
    resumeId: string;
    importedAt: string;
    sourcePath?: string | null;
    source?: "draft" | "pdf";
    templateId?: string | null;
    jobDescription?: string | null;
    overallScore?: number | null;
    sectionsFound?: {
        summary: boolean;
        experiences: number;
        education: number;
        skills: number;
        projects: number;
        certifications: number;
    };
    atsFeedback?: {
        overallScore?: number | null;
        ATS?: { score?: number; tips?: { tip: string; explanation?: string }[] };
        toneAndStyle?: { score?: number; tips?: { tip: string; explanation?: string }[] };
        content?: { score?: number; tips?: { tip: string; explanation?: string }[] };
        structure?: { score?: number; tips?: { tip: string; explanation?: string }[] };
        skills?: { score?: number; tips?: { tip: string; explanation?: string }[] };
    } | null;
}

const CATEGORY_LABELS: { key: "ATS" | "toneAndStyle" | "content" | "structure" | "skills"; label: string }[] = [
    { key: "ATS", label: "ATS" },
    { key: "toneAndStyle", label: "Tone & Style" },
    { key: "content", label: "Content" },
    { key: "structure", label: "Structure" },
    { key: "skills", label: "Skills" },
];

interface AtsImportPanelProps {
    atsImport: AtsImportData;
    resumeState?: ResumeState;
    setResumeState?: React.Dispatch<React.SetStateAction<ResumeState>>;
}

export function AtsImportPanel({ atsImport, resumeState, setResumeState }: AtsImportPanelProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";
    const [tipsOpen, setTipsOpen] = useState(true);
    const [autoImproveOpen, setAutoImproveOpen] = useState(false);

    const sections = atsImport.sectionsFound;
    const missingSections: string[] = [];
    if (sections) {
        if (!sections.summary) missingSections.push("Summary");
        if (sections.experiences === 0) missingSections.push("Experience");
        if (sections.education === 0) missingSections.push("Education");
        if (sections.skills === 0) missingSections.push("Skills");
        if (sections.projects === 0) missingSections.push("Projects");
        if (sections.certifications === 0) missingSections.push("Certifications");
    }

    const isDraftImport = atsImport.source === "draft";
    const feedback = atsImport.atsFeedback;
    const categories = feedback
        ? CATEGORY_LABELS.map(({ key, label }) => ({ key, label, data: feedback[key] })).filter(c => c.data && (c.data.tips?.length || c.data.score !== undefined))
        : [];

    return (
        <div className="mb-6 flex flex-col gap-4">
            {/* Import notice — always visible for the session */}
            <div className={`rounded-xl border p-4 ${isDark ? "border-amber-500/30 bg-amber-500/10" : "border-amber-300 bg-amber-50"}`}>
                <div className="flex items-start gap-3">
                    <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" />
                    <div className="text-sm">
                        <p className={`font-bold mb-1 ${isDark ? "text-amber-400" : "text-amber-800"}`}>
                            {isDraftImport ? "Opened your saved draft" : "Imported from your analyzed PDF"}
                        </p>
                        {isDraftImport ? (
                            <p className={isDark ? "text-slate-300" : "text-gray-700"}>
                                This is the exact draft that was analyzed{atsImport.templateId ? ` (${atsImport.templateId} template)` : ""} — all fields are preserved as saved.
                                Saving updates this draft. ATS suggestions below are read-only.
                            </p>
                        ) : (
                            <p className={isDark ? "text-slate-300" : "text-gray-700"}>
                                This content was extracted automatically — some fields may be missing or inaccurate.
                                Review everything before saving. Saving creates a <strong>new draft</strong>; your existing drafts are not changed.
                            </p>
                        )}
                        {!isDraftImport && missingSections.length > 0 && (
                            <p className={`mt-2 ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                                Not detected in the PDF: <strong>{missingSections.join(", ")}</strong> — you can add these manually.
                            </p>
                        )}
                        <p className={`mt-2 text-xs ${isDark ? "text-slate-500" : "text-gray-500"}`}>
                            Tip: save this draft before switching templates so your content is kept.
                        </p>
                    </div>
                </div>
            </div>

            {/* AI Auto-Improve action */}
            {resumeState && setResumeState && (
                <div className={`rounded-xl border p-4 ${isDark ? "border-indigo-500/30 bg-indigo-500/10" : "border-indigo-300 bg-indigo-50"}`}>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="text-sm min-w-0">
                            <p className={`font-bold mb-1 ${isDark ? "text-indigo-300" : "text-indigo-800"}`}>
                                AI Auto-Improve
                            </p>
                            <p className={isDark ? "text-slate-300" : "text-gray-700"}>
                                Prioritized fixes based on your ATS scores and feedback. You review every change; nothing is saved until you click Save Draft.
                            </p>
                        </div>
                        <button
                            onClick={() => setAutoImproveOpen(true)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 transition-all shrink-0"
                        >
                            <Wand2 size={16} />
                            AI Auto-Improve
                        </button>
                    </div>
                </div>
            )}

            {/* ATS suggestions — read-only, never auto-applied */}
            {feedback && (
                <div className={`rounded-xl border ${isDark ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                    <button
                        type="button"
                        onClick={() => setTipsOpen(prev => !prev)}
                        className={`flex w-full items-center justify-between gap-2 p-4 text-left ${isDark ? "hover:bg-white/5" : "hover:bg-gray-50"}`}
                    >
                        <span className="flex items-center gap-2 text-sm font-bold">
                            <Sparkles size={16} className="text-indigo-500" />
                            ATS Analysis Suggestions
                            {typeof feedback.overallScore === "number" && (
                                <span className={`ml-1 text-xs font-semibold px-2 py-0.5 rounded-full ${isDark ? "bg-white/10 text-slate-300" : "bg-gray-100 text-gray-600"}`}>
                                    Score {feedback.overallScore}/100
                                </span>
                            )}
                        </span>
                        {tipsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>

                    {tipsOpen && (
                        <div className="px-4 pb-4 flex flex-col gap-4">
                            <p className={`text-xs ${isDark ? "text-slate-500" : "text-gray-500"}`}>
                                These suggestions come from your ATS analysis. They are read-only — apply them manually in the editor below. Nothing is rewritten automatically.
                            </p>
                            {categories.length === 0 ? (
                                <p className={`text-sm ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                                    No detailed suggestions were stored with this analysis.
                                </p>
                            ) : (
                                categories.map(({ key, label, data }) => (
                                    <div key={key}>
                                        <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? "text-slate-300" : "text-gray-700"}`}>
                                            {label}
                                            {typeof data?.score === "number" && (
                                                <span className="ml-2 normal-case font-semibold opacity-70">{data.score}/100</span>
                                            )}
                                        </p>
                                        <ul className="flex flex-col gap-2">
                                            {(data?.tips ?? []).map((tip, idx) => (
                                                <li key={idx} className={`rounded-lg px-3 py-2 text-sm ${isDark ? "bg-white/5 text-slate-300" : "bg-gray-50 text-gray-700"}`}>
                                                    <span className="font-semibold">{tip.tip}</span>
                                                    {tip.explanation && (
                                                        <span className={isDark ? "text-slate-400" : "text-gray-600"}> — {tip.explanation}</span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}

            {resumeState && setResumeState && (
                <AutoImprovePanel
                    isOpen={autoImproveOpen}
                    onClose={() => setAutoImproveOpen(false)}
                    resumeState={resumeState}
                    setResumeState={setResumeState}
                    atsImport={atsImport}
                />
            )}
        </div>
    );
}
