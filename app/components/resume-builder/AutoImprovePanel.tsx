"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
    Sparkles,
    X,
    Check,
    RotateCcw,
    Loader2,
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    FileText,
} from "lucide-react";
import { showError, showSuccess, showInfo } from "~/lib/toast";
import { useUserUsage } from "~/hooks/useUserUsage";
import { supabase } from "~/lib/supabaseClient";
import type { ResumeState } from "~/templates/types";
import type { AtsImportData } from "./AtsImportPanel";
import {
    ClarificationFlow,
    normalizeClarificationQuestions,
    type ClarificationQuestion,
    type ClarificationSubmission,
} from "./ClarificationFlow";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

// Matches MAX_JOB_DESC in the backend validation helpers.
const MAX_JOB_DESCRIPTION_LENGTH = 6000;

type Scope = "critical" | "recommended" | "full";
type Phase =
    | "setup"
    | "generatingQuestions"
    | "questions"
    | "loading"
    | "review"
    | "applied";

interface AiIssue {
    id: string;
    severity: "critical" | "important" | "optional";
    section: string;
    path: string;
    problem: string;
    whyItMatters: string;
    proposedValue: any;
    selected: boolean;
}

interface ReviewedNoChange {
    section: string;
    note: string;
}

interface UnresolvedIssue {
    section: string;
    problem: string;
    reason: string;
}

interface ApplyReport {
    applied: { severity: AiIssue["severity"]; section: string; path: string; problem: string }[];
    reviewedNoChange: ReviewedNoChange[];
    unresolved: UnresolvedIssue[];
}

const SCOPE_OPTIONS: { value: Scope; label: string; description: string }[] = [
    { value: "critical", label: "Critical Only", description: "Fix red issues first" },
    { value: "recommended", label: "Recommended", description: "Critical + important (default)" },
    { value: "full", label: "Full Optimization", description: "Critical + important + polish" },
];

const SECTION_LABELS: Record<string, string> = {
    summary: "Professional Summary",
    experience: "Experience",
    education: "Education",
    projects: "Projects",
    skills: "Skills",
};

const SEVERITY_META: Record<AiIssue["severity"], { label: string; chip: string; border: string }> = {
    critical: {
        label: "Critical",
        chip: "bg-red-500/15 text-red-500 border-red-500/30",
        border: "border-red-500/30",
    },
    important: {
        label: "Important",
        chip: "bg-amber-500/15 text-amber-500 border-amber-500/30",
        border: "border-amber-500/30",
    },
    optional: {
        label: "Optional polish",
        chip: "bg-sky-500/15 text-sky-500 border-sky-500/30",
        border: "border-sky-500/30",
    },
};

const SCOPE_SELECT: Record<Scope, Set<AiIssue["severity"]>> = {
    critical: new Set(["critical"]),
    recommended: new Set(["critical", "important"]),
    full: new Set(["critical", "important", "optional"]),
};

const CLIENT_PATH_RE =
    /^(summary|skills|experiences\[\d+\]\.description|projects\[\d+\]\.description|education\[\d+\]\.description|experiences\[\d+\]\.(startDate|endDate)|education\[\d+\]\.(startDate|endDate))$/;

const AI_DISCLAIMER = "AI can make mistakes. Review all generated content carefully before using it.";

function getCurrentValue(state: ResumeState, path: string): any {
    if (path === "summary") return state.summary;
    if (path === "skills") return state.skills;
    const m = path.match(/^(experiences|projects|education)\[(\d+)\]\.(\w+)$/);
    if (!m) return undefined;
    const list = (state as any)[m[1]];
    const idx = parseInt(m[2], 10);
    if (!Array.isArray(list) || idx < 0 || idx >= list.length) return undefined;
    return list[idx]?.[m[3]];
}

function applyPathToState(state: ResumeState, path: string, value: any): ResumeState {
    if (path === "summary") return { ...state, summary: value };
    if (path === "skills") return { ...state, skills: value };
    const m = path.match(/^(experiences|projects|education)\[(\d+)\]\.(\w+)$/);
    if (!m) return state;
    const listName = m[1];
    const idx = parseInt(m[2], 10);
    const field = m[3];
    const list = [...(((state as any)[listName] as any[]) || [])];
    if (idx < 0 || idx >= list.length) return state;
    list[idx] = { ...list[idx], [field]: value };
    return { ...state, [listName]: list } as ResumeState;
}

function displayValue(value: any): string {
    if (typeof value === "string") return value;
    if (value == null) return "";
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

function clientValidateIssues(raw: any): AiIssue[] {
    if (!Array.isArray(raw)) return [];
    const out: AiIssue[] = [];
    for (const item of raw) {
        if (out.length >= 12) break;
        if (!item || typeof item !== "object") continue;
        const severity = String(item.severity || "").toLowerCase();
        if (severity !== "critical" && severity !== "important" && severity !== "optional") continue;
        const section = String(item.section || "").toLowerCase();
        if (!SECTION_LABELS[section]) continue;
        const path = typeof item.path === "string" ? item.path.trim() : "";
        if (!path || !CLIENT_PATH_RE.test(path)) continue;
        if (typeof item.proposedValue !== "string" && !Array.isArray(item.proposedValue) && (typeof item.proposedValue !== "object" || item.proposedValue === null)) continue;
        const problem = typeof item.problem === "string" ? item.problem.trim() : "";
        if (!problem) continue;
        out.push({
            id: typeof item.id === "string" && item.id ? item.id : `issue-${out.length + 1}`,
            severity,
            section,
            path,
            problem,
            whyItMatters: typeof item.whyItMatters === "string" ? item.whyItMatters.trim() : "",
            proposedValue: item.proposedValue,
            selected: false,
        });
    }
    return out;
}

interface AutoImprovePanelProps {
    isOpen: boolean;
    onClose: () => void;
    resumeState: ResumeState;
    setResumeState: React.Dispatch<React.SetStateAction<ResumeState>>;
    atsImport?: AtsImportData | null;
}

export function AutoImprovePanel({
    isOpen,
    onClose,
    resumeState,
    setResumeState,
    atsImport = null,
}: AutoImprovePanelProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";

    const { usage, refetch: refetchUsage } = useUserUsage();

    const [scope, setScope] = useState<Scope>("recommended");
    const [phase, setPhase] = useState<Phase>("setup");
    const [issues, setIssues] = useState<AiIssue[]>([]);
    const [reviewedNoChange, setReviewedNoChange] = useState<ReviewedNoChange[]>([]);
    const [unresolved, setUnresolved] = useState<UnresolvedIssue[]>([]);
    const [report, setReport] = useState<ApplyReport | null>(null);
    const [snapshot, setSnapshot] = useState<ResumeState | null>(null);
    const [expanded, setExpanded] = useState<Record<string, boolean>>({});
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Frontend-only clarification state. Never persisted to storage or the database.
    const [clarificationQuestions, setClarificationQuestions] = useState<ClarificationQuestion[]>([]);
    const [clarification, setClarification] = useState<ClarificationSubmission | null>(null);
    const [clarificationError, setClarificationError] = useState<string | null>(null);
    const [clarificationSubmitting, setClarificationSubmitting] = useState(false);

    // Direct-flow Job Description input. Kept in React memory only and never
    // persisted to localStorage, sessionStorage or the database.
    const [manualJobDescription, setManualJobDescription] = useState("");

    // In-flight guards prevent rapid repeat clicks from sending duplicate AI
    // requests while React state updates are still pending.
    const analysisInFlightRef = useRef(false);
    const questionsInFlightRef = useRef(false);

    useEffect(() => {
        if (isOpen) refetchUsage();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    const hasIssues = issues.length > 0;
    const selectedCount = useMemo(() => issues.filter(i => i.selected).length, [issues]);
    const noCredits = !!usage && !usage.hasApiKey && usage.credits.remaining <= 0;
    const isDirectAutoImprove = !atsImport;
    const analyzerJobDescription =
        typeof atsImport?.jobDescription === "string" ? atsImport.jobDescription.trim() : "";
    const manualJobDescriptionTrimmed = isDirectAutoImprove ? manualJobDescription.trim() : "";
    const jobDescription = isDirectAutoImprove
        ? manualJobDescriptionTrimmed
        : analyzerJobDescription;
    // Analyzer requests keep sending the stored value as before; direct requests
    // only send real user input (never placeholder text) and omit it when blank.
    const jobDescriptionPayload = isDirectAutoImprove
        ? manualJobDescriptionTrimmed || null
        : atsImport?.jobDescription ?? null;
    const hasJobDescription = jobDescription.length > 0;
    const hasAtsContext = !!(
        atsImport?.atsFeedback ||
        typeof atsImport?.overallScore === "number"
    );
    const isBusy =
        phase === "loading" || phase === "generatingQuestions" || clarificationSubmitting;

    const getAuthToken = async (): Promise<string> => {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (!token) throw new Error("Please sign in to use AI Auto-Improve.");
        return token;
    };

    const runAnalysis = async (clarificationOverride?: ClarificationSubmission | null) => {
        if (analysisInFlightRef.current || phase === "loading" || phase === "generatingQuestions") {
            return;
        }
        analysisInFlightRef.current = true;

        const activeClarification =
            clarificationOverride !== undefined ? clarificationOverride : clarification;
        const activeQuestions = activeClarification ? clarificationQuestions : [];

        setErrorMessage(null);
        setClarificationError(null);
        setReport(null);
        setPhase("loading");

        try {
            const token = await getAuthToken();

            const res = await fetch(`${API_URL}/.netlify/functions/autoImproveResume`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    resume: resumeState,
                    atsFeedback: atsImport?.atsFeedback ?? null,
                    overallScore: atsImport?.overallScore ?? null,
                    sectionScores: atsImport?.atsFeedback
                        ? {
                              ATS: atsImport.atsFeedback.ATS?.score,
                              toneAndStyle: atsImport.atsFeedback.toneAndStyle?.score,
                              content: atsImport.atsFeedback.content?.score,
                              structure: atsImport.atsFeedback.structure?.score,
                              skills: atsImport.atsFeedback.skills?.score,
                          }
                        : null,
                    jobDescription: jobDescriptionPayload,
                    scope,
                    // Only send clarification fields when the user actually
                    // completed the clarification step. Requests without
                    // clarification stay byte-for-byte compatible.
                    ...(activeClarification
                        ? {
                              clarification: activeClarification,
                              clarificationQuestions: activeQuestions,
                          }
                        : {}),
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || data.error || `Server error ${res.status}`);
            }

            const validated = clientValidateIssues(data.issues);
            const allowed = SCOPE_SELECT[scope];
            const withSelection = validated.map(i => ({ ...i, selected: allowed.has(i.severity) }));

            setIssues(withSelection);
            setReviewedNoChange(Array.isArray(data.reviewedNoChange) ? data.reviewedNoChange : []);
            setUnresolved(Array.isArray(data.unresolved) ? data.unresolved : []);
            setExpanded({});
            setPhase("review");

            if (withSelection.length === 0) {
                showInfo("No matching improvement opportunities were found for this scope.");
            }
            refetchUsage();
        } catch (err: any) {
            // Keep clarification state intact so a retry reuses the answers.
            setPhase("setup");
            setErrorMessage(err.message || "AI Auto-Improve failed. Your resume was not changed.");
            showError(err.message || "AI Auto-Improve failed. Your resume was not changed.");
        } finally {
            analysisInFlightRef.current = false;
        }
    };

    const loadClarificationQuestions = async () => {
        if (isBusy || questionsInFlightRef.current) return;
        questionsInFlightRef.current = true;

        setErrorMessage(null);
        setClarificationError(null);
        setReport(null);

        try {
            setPhase("generatingQuestions");
            const token = await getAuthToken();

            const res = await fetch(`${API_URL}/.netlify/functions/generateClarificationQuestions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    resume: resumeState,
                    jobDescription: jobDescription || null,
                    additionalInformation: null,
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) {
                throw new Error(data.message || data.error || `Server error ${res.status}`);
            }

            const questions = normalizeClarificationQuestions(data.questions);
            refetchUsage();

            if (questions.length === 0) {
                // Nothing to clarify (or an empty response) — continue without blocking.
                setClarificationQuestions([]);
                showInfo("No clarification needed — continuing with AI Auto-Improve.");
                await runAnalysis();
                return;
            }

            setClarificationQuestions(questions);
            setPhase("questions");
        } catch (err: any) {
            const message =
                err?.message || "Could not generate clarification questions. Please try again.";
            setPhase("setup");
            setClarificationError(message);
            showError(message);
        } finally {
            questionsInFlightRef.current = false;
        }
    };

    const startImproveFlow = () => {
        if (isBusy || analysisInFlightRef.current || questionsInFlightRef.current) return;
        setErrorMessage(null);
        setClarificationError(null);

        if (hasJobDescription && !clarification) {
            void loadClarificationQuestions();
        } else {
            void runAnalysis();
        }
    };

    const handleJobDescriptionChange = (value: string) => {
        const next = value.slice(0, MAX_JOB_DESCRIPTION_LENGTH);
        setManualJobDescription(next);
        // Clarification generated for an older Job Description no longer applies
        // once direct input changes; reset it in memory only.
        if (clarification || clarificationQuestions.length > 0 || clarificationError) {
            setClarification(null);
            setClarificationQuestions([]);
            setClarificationError(null);
        }
        if (errorMessage) setErrorMessage(null);
    };

    const handleClarificationComplete = (result: ClarificationSubmission) => {
        // Kept in component state only. The validated clarification object is
        // passed directly into final resume generation so a stale render can
        // never drop the answers.
        setClarification(result);
        setClarificationSubmitting(false);
        void runAnalysis(result);
    };

    const toggleIssue = (id: string) => {
        setIssues(prev => prev.map(i => (i.id === id ? { ...i, selected: !i.selected } : i)));
    };

    const selectAll = (selected: boolean) => {
        setIssues(prev => prev.map(i => ({ ...i, selected })));
    };

    const applySelected = () => {
        const accepted = issues.filter(i => i.selected);
        if (accepted.length === 0) {
            showError("Select at least one improvement to apply.");
            return;
        }

        // Snapshot the exact pre-apply state for Revert All.
        const preApply = JSON.parse(JSON.stringify(resumeState)) as ResumeState;

        // Validate every accepted issue against the CURRENT state before touching it.
        let next: ResumeState = preApply;
        const applied: ApplyReport["applied"] = [];
        for (const issue of accepted) {
            const current = getCurrentValue(next, issue.path);
            if (current === undefined) continue;
            next = applyPathToState(next, issue.path, issue.proposedValue);
            applied.push({
                severity: issue.severity,
                section: SECTION_LABELS[issue.section] || issue.section,
                path: issue.path,
                problem: issue.problem,
            });
        }

        if (applied.length === 0) {
            showError("None of the selected changes could be applied. Your resume was not changed.");
            return;
        }

        setSnapshot(preApply);
        setResumeState(next);
        setReport({
            applied,
            reviewedNoChange,
            unresolved,
        });
        setPhase("applied");
        showSuccess(`Applied ${applied.length} improvement${applied.length === 1 ? "" : "s"}. Review and save when ready.`);
    };

    const revertAll = () => {
        if (snapshot) {
            setResumeState(snapshot);
            showInfo("All AI changes reverted.");
        }
        setSnapshot(null);
        setReport(null);
        setIssues([]);
        setReviewedNoChange([]);
        setUnresolved([]);
        setPhase("setup");
    };

    const closePanel = () => {
        if (isBusy) return;
        onClose();
    };

    if (!isOpen) return null;

    const cardClass = isDark ? "bg-zinc-900 border-white/10" : "bg-white border-gray-200";
    const mutedText = isDark ? "text-slate-400" : "text-gray-600";

    return (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={closePanel} />
            <div
                className={`relative w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border shadow-2xl ${cardClass}`}
            >
                {/* Header */}
                <div className={`sticky top-0 z-10 flex items-center justify-between gap-3 p-4 border-b ${isDark ? "bg-zinc-900 border-white/10" : "bg-white border-gray-200"}`}>
                    <div className="flex items-center gap-2 min-w-0">
                        <Sparkles size={18} className="text-indigo-500 shrink-0" />
                        <h3 className={`font-bold truncate ${isDark ? "text-white" : "text-gray-900"}`}>
                            AI Auto-Improve
                        </h3>
                        {typeof atsImport?.overallScore === "number" && (
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${isDark ? "bg-white/10 text-slate-300" : "bg-gray-100 text-gray-600"}`}>
                                ATS {atsImport.overallScore}/100
                            </span>
                        )}
                    </div>
                    <button
                        onClick={closePanel}
                        disabled={isBusy}
                        className={`p-1 rounded-lg ${isDark ? "hover:bg-white/10 text-slate-400" : "hover:bg-gray-100 text-gray-500"} disabled:opacity-50 disabled:cursor-not-allowed`}
                        title="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="p-4 sm:p-5 flex flex-col gap-4">
                    {usage && (
                        <p className={`text-xs ${mutedText}`}>
                            {usage.hasApiKey
                                ? "Using your own API key — no RezLens credits consumed."
                                : `${usage.credits.remaining} of ${usage.credits.total} daily credits remaining. Each AI step uses 1 credit.`}
                        </p>
                    )}

                    {errorMessage && (
                        <div className={`rounded-xl border p-3 text-sm flex items-start gap-2 ${isDark ? "border-red-500/30 bg-red-500/10 text-red-400" : "border-red-300 bg-red-50 text-red-600"}`}>
                            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {/* SETUP / LOADING */}
                    {(phase === "setup" || phase === "loading") && (
                        <>
                            {clarificationError && (
                                <div
                                    role="alert"
                                    className={`rounded-xl border p-3 text-sm flex flex-col gap-3 ${isDark ? "border-red-500/30 bg-red-500/10 text-red-400" : "border-red-300 bg-red-50 text-red-600"}`}
                                >
                                    <div className="flex items-start gap-2">
                                        <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="font-semibold">
                                                We couldn&apos;t prepare your clarifying questions.
                                            </p>
                                            <p className="text-xs mt-0.5">{clarificationError}</p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => void loadClarificationQuestions()}
                                            disabled={isBusy}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <RotateCcw size={13} />
                                            Try again
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setClarificationError(null);
                                                void runAnalysis();
                                            }}
                                            disabled={isBusy}
                                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-white hover:bg-gray-100 text-gray-900 border border-gray-200"}`}
                                        >
                                            Continue without questions
                                        </button>
                                    </div>
                                </div>
                            )}

                            {isDirectAutoImprove && (
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="auto-improve-job-description"
                                            className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}
                                        >
                                            Job Description{" "}
                                            <span className="normal-case font-semibold">(optional)</span>
                                        </label>
                                        <span className={`text-[11px] shrink-0 ${mutedText}`}>
                                            {manualJobDescription.length}/{MAX_JOB_DESCRIPTION_LENGTH}
                                        </span>
                                    </div>
                                    <textarea
                                        id="auto-improve-job-description"
                                        value={manualJobDescription}
                                        onChange={event => handleJobDescriptionChange(event.target.value)}
                                        maxLength={MAX_JOB_DESCRIPTION_LENGTH}
                                        rows={5}
                                        disabled={isBusy}
                                        placeholder="Paste the target job description to tailor your resume improvements. Leave blank to improve your resume in general."
                                        className={`w-full rounded-xl border p-3 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed ${
                                            isDark
                                                ? "bg-black/30 border-white/15 text-white placeholder:text-slate-500"
                                                : "bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
                                        }`}
                                    />
                                    <p className={`text-xs ${mutedText}`}>
                                        Optional — when provided, we&apos;ll ask a few quick clarifying
                                        questions before generating tailored suggestions. Nothing is stored.
                                    </p>
                                </div>
                            )}

                            <div className="flex flex-col gap-2">
                                <p className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}>
                                    Improvement scope
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {SCOPE_OPTIONS.map(opt => (
                                        <button
                                            key={opt.value}
                                            onClick={() => setScope(opt.value)}
                                            disabled={isBusy}
                                            className={`text-left p-3 rounded-xl border transition-all ${scope === opt.value
                                                ? "border-indigo-500 bg-indigo-500/10"
                                                : isDark
                                                    ? "border-white/10 hover:border-white/20"
                                                    : "border-gray-200 hover:border-gray-300"
                                                }`}
                                        >
                                            <p className={`text-sm font-bold ${scope === opt.value ? "text-indigo-400" : isDark ? "text-white" : "text-gray-900"}`}>
                                                {opt.label}
                                            </p>
                                            <p className={`text-xs mt-0.5 ${mutedText}`}>{opt.description}</p>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {hasJobDescription && !clarification && (
                                <div className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${isDark ? "border-indigo-500/25 bg-indigo-500/5 text-slate-300" : "border-indigo-200 bg-indigo-50/70 text-gray-700"}`}>
                                    <FileText size={14} className="text-indigo-500 mt-0.5 shrink-0" />
                                    <span>
                                        A job description is attached. Before analyzing, we&apos;ll ask a few
                                        quick questions to tailor the improvements — you can skip any question
                                        or all of them.
                                    </span>
                                </div>
                            )}

                            {clarification && (
                                <div className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${isDark ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-300" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                                    <Check size={14} className="mt-0.5 shrink-0" />
                                    <span>
                                        Your clarification answers are saved and will be used in the next
                                        analysis. Nothing is stored outside this panel.
                                    </span>
                                </div>
                            )}

                            <p className={`text-xs ${mutedText}`}>
                                {hasAtsContext
                                    ? "The AI reviews your current resume against your stored ATS scores and feedback, then proposes only rewording, reorganization and details you explicitly confirm — nothing is invented and nothing is saved until you click Save Draft."
                                    : "The AI reviews your current resume and proposes only rewording, reorganization and details you explicitly confirm — nothing is invented and nothing is saved until you click Save Draft."}
                            </p>

                            <button
                                onClick={startImproveFlow}
                                disabled={phase === "loading" || noCredits}
                                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${phase === "loading" || noCredits
                                    ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                                    : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20"
                                    }`}
                            >
                                {phase === "loading" ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Analyzing resume…
                                    </>
                                ) : noCredits ? (
                                    "Daily credit limit reached"
                                ) : (
                                    <>
                                        <Sparkles size={16} />
                                        Analyze &amp; Propose Improvements
                                    </>
                                )}
                            </button>
                        </>
                    )}

                    {/* GENERATING CLARIFICATION QUESTIONS */}
                    {phase === "generatingQuestions" && (
                        <div className="flex flex-col items-center text-center gap-3 py-8 px-2">
                            <div className={`p-3 rounded-2xl ${isDark ? "bg-indigo-500/15" : "bg-indigo-100"}`}>
                                <Loader2 size={22} className="animate-spin text-indigo-500" />
                            </div>
                            <div>
                                <p className={`text-sm font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                                    Preparing a few tailored questions…
                                </p>
                                <p className={`text-xs mt-1 max-w-sm ${mutedText}`}>
                                    We&apos;re comparing your resume with the job description so the next
                                    questions are relevant and quick to answer.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* CLARIFICATION QUESTIONS */}
                    {phase === "questions" && clarificationQuestions.length > 0 && (
                        <ClarificationFlow
                            key={clarificationQuestions.map(q => q.id).join("|")}
                            questions={clarificationQuestions}
                            isDark={isDark}
                            onComplete={handleClarificationComplete}
                            onSubmittingChange={setClarificationSubmitting}
                        />
                    )}

                    {/* REVIEW */}
                    {phase === "review" && (
                        <>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <p className={`text-sm font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                                    {hasIssues
                                        ? `${issues.length} improvement${issues.length === 1 ? "" : "s"} proposed`
                                        : "No improvements proposed"}
                                </p>
                                {hasIssues && (
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => selectAll(true)}
                                            className={`text-xs font-semibold px-2 py-1 rounded-lg ${isDark ? "hover:bg-white/10 text-slate-300" : "hover:bg-gray-100 text-gray-600"}`}
                                        >
                                            Select all
                                        </button>
                                        <button
                                            onClick={() => selectAll(false)}
                                            className={`text-xs font-semibold px-2 py-1 rounded-lg ${isDark ? "hover:bg-white/10 text-slate-300" : "hover:bg-gray-100 text-gray-600"}`}
                                        >
                                            Clear
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${isDark ? "border-amber-500/25 bg-amber-500/5 text-amber-300" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                                <span>{AI_DISCLAIMER}</span>
                            </div>

                            {hasIssues ? (
                                <div className="flex flex-col gap-3">
                                    {issues.map(issue => {
                                        const meta = SEVERITY_META[issue.severity];
                                        const isOpen = !!expanded[issue.id];
                                        const before = getCurrentValue(resumeState, issue.path);
                                        return (
                                            <div key={issue.id} className={`rounded-xl border p-3 ${meta.border} ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                                                <label className="flex items-start gap-3 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={issue.selected}
                                                        onChange={() => toggleIssue(issue.id)}
                                                        className="mt-1 h-4 w-4 accent-indigo-600 shrink-0"
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${meta.chip}`}>
                                                                {meta.label}
                                                            </span>
                                                            <span className={`text-xs font-semibold ${mutedText}`}>
                                                                {SECTION_LABELS[issue.section] || issue.section}
                                                            </span>
                                                        </div>
                                                        <p className={`text-sm font-semibold mt-1 ${isDark ? "text-white" : "text-gray-900"}`}>
                                                            {issue.problem}
                                                        </p>
                                                        {issue.whyItMatters && (
                                                            <p className={`text-xs mt-1 ${mutedText}`}>{issue.whyItMatters}</p>
                                                        )}
                                                        <button
                                                            onClick={() => setExpanded(prev => ({ ...prev, [issue.id]: !isOpen }))}
                                                            className={`mt-2 text-xs font-semibold flex items-center gap-1 ${isDark ? "text-indigo-400" : "text-indigo-600"}`}
                                                        >
                                                            {isOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                                            {isOpen ? "Hide before / after" : "Show before / after"}
                                                        </button>
                                                        {isOpen && (
                                                            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                                <div>
                                                                    <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${mutedText}`}>Before</p>
                                                                    <pre className={`text-xs whitespace-pre-wrap break-words rounded-lg p-2 max-h-40 overflow-y-auto ${isDark ? "bg-black/40 text-slate-300" : "bg-white text-gray-700 border border-gray-200"}`}>
                                                                        {displayValue(before) || "(empty)"}
                                                                    </pre>
                                                                </div>
                                                                <div>
                                                                    <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${mutedText}`}>Proposed</p>
                                                                    <pre className={`text-xs whitespace-pre-wrap break-words rounded-lg p-2 max-h-40 overflow-y-auto ${isDark ? "bg-indigo-500/10 text-indigo-200" : "bg-indigo-50 text-indigo-900 border border-indigo-200"}`}>
                                                                        {displayValue(issue.proposedValue)}
                                                                    </pre>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </label>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className={`text-sm ${mutedText}`}>
                                    The AI did not find any reliable improvements for this resume.
                                </p>
                            )}

                            {(reviewedNoChange.length > 0 || unresolved.length > 0) && (
                                <div className={`rounded-xl border p-3 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-gray-200 bg-gray-50"}`}>
                                    {reviewedNoChange.length > 0 && (
                                        <div className="mb-2">
                                            <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${mutedText}`}>
                                                Reviewed — no changes needed
                                            </p>
                                            <ul className={`text-xs space-y-1 ${mutedText}`}>
                                                {reviewedNoChange.map((r, i) => (
                                                    <li key={i}>
                                                        <span className={`font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}>{r.section}:</span> {r.note}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                    {unresolved.length > 0 && (
                                        <div>
                                            <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${mutedText}`}>
                                                Unresolved — needs your input
                                            </p>
                                            <ul className={`text-xs space-y-1 ${mutedText}`}>
                                                {unresolved.map((u, i) => (
                                                    <li key={i}>
                                                        <span className={`font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}>{u.section}:</span> {u.problem} — {u.reason}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex gap-2">
                                <button
                                    onClick={() => setPhase("setup")}
                                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm ${isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"}`}
                                >
                                    Back
                                </button>
                                <button
                                    onClick={applySelected}
                                    disabled={selectedCount === 0}
                                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${selectedCount === 0
                                        ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                                        : "bg-indigo-600 hover:bg-indigo-700 text-white"
                                        }`}
                                >
                                    <Check size={16} />
                                    Apply {selectedCount} selected
                                </button>
                            </div>
                        </>
                    )}

                    {/* APPLIED / CHANGE REPORT */}
                    {phase === "applied" && report && (
                        <>
                            <div className={`rounded-xl border p-3 ${isDark ? "border-emerald-500/30 bg-emerald-500/10" : "border-emerald-300 bg-emerald-50"}`}>
                                <p className={`text-sm font-bold ${isDark ? "text-emerald-400" : "text-emerald-800"}`}>
                                    {report.applied.length} change{report.applied.length === 1 ? "" : "s"} applied to the editor
                                </p>
                                <p className={`text-xs mt-1 ${isDark ? "text-emerald-300" : "text-emerald-700"}`}>
                                    Nothing has been saved yet. Review the editor, then click Save Draft to keep these changes — or revert.
                                </p>
                            </div>

                            <div className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${isDark ? "border-amber-500/25 bg-amber-500/5 text-amber-300" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                                <span>{AI_DISCLAIMER}</span>
                            </div>

                            <div className="flex flex-col gap-2">
                                {report.applied.map((a, i) => (
                                    <div key={i} className={`rounded-xl border p-3 ${SEVERITY_META[a.severity].border} ${isDark ? "bg-white/[0.03]" : "bg-gray-50"}`}>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${SEVERITY_META[a.severity].chip}`}>
                                                {SEVERITY_META[a.severity].label}
                                            </span>
                                            <span className={`text-xs font-semibold ${mutedText}`}>{a.section}</span>
                                        </div>
                                        <p className={`text-sm mt-1 ${isDark ? "text-white" : "text-gray-900"}`}>{a.problem}</p>
                                    </div>
                                ))}
                            </div>

                            {(report.reviewedNoChange.length > 0 || report.unresolved.length > 0) && (
                                <div className={`rounded-xl border p-3 ${isDark ? "border-white/10 bg-white/[0.03]" : "border-gray-200 bg-gray-50"}`}>
                                    {report.reviewedNoChange.length > 0 && (
                                        <ul className={`text-xs space-y-1 mb-2 ${mutedText}`}>
                                            {report.reviewedNoChange.map((r, i) => (
                                                <li key={i}>
                                                    <span className={`font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}>{r.section}:</span> no changes needed — {r.note}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    {report.unresolved.length > 0 && (
                                        <ul className={`text-xs space-y-1 ${mutedText}`}>
                                            {report.unresolved.map((u, i) => (
                                                <li key={i}>
                                                    <span className={`font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}>{u.section}:</span> {u.problem} — {u.reason}
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            )}

                            <div className="flex gap-2">
                                <button
                                    onClick={revertAll}
                                    className={`flex-1 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"}`}
                                >
                                    <RotateCcw size={16} />
                                    Revert all AI changes
                                </button>
                                <button
                                    onClick={onClose}
                                    className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-700 text-white"
                                >
                                    Keep reviewing in editor
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
