"use client";

import { useState } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Check,
    ChevronDown,
    ChevronUp,
    FileText,
    Lightbulb,
    Loader2,
    Pencil,
    Plus,
    SkipForward,
} from "lucide-react";
import { showError } from "~/lib/toast";
import { supabase } from "~/lib/supabaseClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export type ClarificationQuestionType = "single_select" | "multiple_select" | "text";
export type ClarificationSection = "summary" | "experience" | "education" | "projects" | "skills";

export interface ClarificationReference {
    section: ClarificationSection;
    index?: number;
    label?: string;
}

export interface ClarificationOption {
    id: string;
    label: string;
}

export interface ClarificationQuestion {
    id: string;
    question: string;
    whyRelevant: string;
    type: ClarificationQuestionType;
    options: ClarificationOption[];
    allowCustomAnswer: boolean;
    skippable: boolean;
    reference: ClarificationReference | null;
}

export interface ClarificationSubmission {
    answers: {
        questionId: string;
        selectedOptionIds: string[];
        customAnswer: string | null;
        skipped: boolean;
    }[];
    skippedQuestionIds: string[];
    unansweredQuestionIds: string[];
    additionalInformation: string | null;
}

const CLARIFICATION_SECTIONS: ClarificationSection[] = [
    "summary",
    "experience",
    "education",
    "projects",
    "skills",
];

const SECTION_LABELS: Record<ClarificationSection, string> = {
    summary: "Professional Summary",
    experience: "Experience",
    education: "Education",
    projects: "Projects",
    skills: "Skills",
};

const MAX_QUESTIONS = 6;
const MAX_CUSTOM_ANSWER = 1000;
const MAX_ADDITIONAL_INFO = 4000;

const OPTION_ID_RE = /^q[1-9]\d*-opt[1-9]\d*$/;
const QUESTION_ID_RE = /^q[1-9]\d*$/;

// Client-side guard mirroring the backend clarification response contract.
// Invalid items are dropped so a partial/empty response never blocks the user.
export function normalizeClarificationQuestions(raw: unknown): ClarificationQuestion[] {
    if (!Array.isArray(raw)) return [];
    const out: ClarificationQuestion[] = [];

    for (const item of raw) {
        if (out.length >= MAX_QUESTIONS) break;
        if (!item || typeof item !== "object") continue;
        const obj = item as Record<string, unknown>;

        const questionId = obj.id;
        if (typeof questionId !== "string" || !QUESTION_ID_RE.test(questionId)) continue;
        if (out.some(q => q.id === questionId)) continue;

        const questionText = obj.question;
        if (typeof questionText !== "string" || !questionText.trim()) continue;

        const whyRelevant = obj.whyRelevant;
        if (typeof whyRelevant !== "string") continue;

        const type = obj.type;
        if (type !== "single_select" && type !== "multiple_select" && type !== "text") {
            continue;
        }

        const allowCustomAnswer = obj.allowCustomAnswer;
        const skippable = obj.skippable;
        if (typeof allowCustomAnswer !== "boolean" || typeof skippable !== "boolean") {
            continue;
        }

        const rawOptions = obj.options;
        if (!Array.isArray(rawOptions)) continue;

        const options: ClarificationOption[] = [];
        let optionsValid = true;
        for (const rawOption of rawOptions) {
            if (!rawOption || typeof rawOption !== "object") {
                optionsValid = false;
                break;
            }
            const option = rawOption as Record<string, unknown>;
            const optionId = option.id;
            const optionLabel = option.label;
            if (
                typeof optionId !== "string" ||
                typeof optionLabel !== "string" ||
                !optionLabel.trim() ||
                !optionId.startsWith(`${questionId}-opt`) ||
                !OPTION_ID_RE.test(optionId)
            ) {
                optionsValid = false;
                break;
            }
            options.push({ id: optionId, label: optionLabel.trim() });
        }
        if (!optionsValid) continue;

        if (type === "text") {
            if (options.length !== 0 || !allowCustomAnswer) continue;
        } else if (options.length < 2 || options.length > 8) {
            continue;
        }

        let reference: ClarificationReference | null = null;
        const rawReference = obj.reference;
        if (rawReference !== null && rawReference !== undefined) {
            if (typeof rawReference !== "object") continue;
            const rawRef = rawReference as Record<string, unknown>;
            const rawSection = rawRef.section;
            if (
                typeof rawSection !== "string" ||
                !CLARIFICATION_SECTIONS.includes(rawSection as ClarificationSection)
            ) {
                continue;
            }
            const section = rawSection as ClarificationSection;
            reference = { section };
            const rawIndex = rawRef.index;
            if (
                typeof rawIndex === "number" &&
                Number.isInteger(rawIndex) &&
                rawIndex >= 0 &&
                section !== "summary" &&
                section !== "skills"
            ) {
                reference.index = rawIndex;
            }
            const rawLabel = rawRef.label;
            if (typeof rawLabel === "string" && rawLabel.trim()) {
                reference.label = rawLabel.trim().slice(0, 120);
            }
        }

        out.push({
            id: questionId,
            question: questionText.trim(),
            whyRelevant: whyRelevant.trim(),
            type,
            options,
            allowCustomAnswer,
            skippable,
            reference,
        });
    }

    return out;
}

function normalizeClarificationSubmission(raw: unknown): ClarificationSubmission | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.answers)) return null;
    if (!Array.isArray(obj.skippedQuestionIds)) return null;
    if (!Array.isArray(obj.unansweredQuestionIds)) return null;

    const answers: ClarificationSubmission["answers"] = [];
    for (const rawAnswer of obj.answers) {
        if (!rawAnswer || typeof rawAnswer !== "object") return null;
        const answer = rawAnswer as Record<string, unknown>;
        if (typeof answer.questionId !== "string") return null;
        const selectedOptionIds = Array.isArray(answer.selectedOptionIds)
            ? answer.selectedOptionIds.filter((id): id is string => typeof id === "string")
            : [];
        answers.push({
            questionId: answer.questionId,
            selectedOptionIds,
            customAnswer: typeof answer.customAnswer === "string" ? answer.customAnswer : null,
            skipped: answer.skipped === true,
        });
    }

    return {
        answers,
        skippedQuestionIds: obj.skippedQuestionIds.filter(
            (id): id is string => typeof id === "string"
        ),
        unansweredQuestionIds: obj.unansweredQuestionIds.filter(
            (id): id is string => typeof id === "string"
        ),
        additionalInformation:
            typeof obj.additionalInformation === "string" ? obj.additionalInformation : null,
    };
}

function formatReference(reference: ClarificationReference): string {
    const sectionLabel = SECTION_LABELS[reference.section] || reference.section;
    return reference.label ? `${sectionLabel} · ${reference.label}` : sectionLabel;
}

interface AnswerDraft {
    selectedOptionIds: string[];
    customAnswer: string;
    skipped: boolean;
    customOpen: boolean;
}

function questionHasResponse(question: ClarificationQuestion, draft: AnswerDraft): boolean {
    if (question.type === "text") return draft.customAnswer.trim().length > 0;
    if (draft.selectedOptionIds.length > 0) return true;
    return question.allowCustomAnswer && draft.customAnswer.trim().length > 0;
}

function buildQuestionPayload(question: ClarificationQuestion) {
    let reference: ClarificationReference | null = null;
    if (question.reference) {
        reference = { section: question.reference.section };
        if (typeof question.reference.index === "number") reference.index = question.reference.index;
        if (typeof question.reference.label === "string" && question.reference.label) {
            reference.label = question.reference.label;
        }
    }

    return {
        id: question.id,
        question: question.question,
        whyRelevant: question.whyRelevant,
        type: question.type,
        options: question.options.map(option => ({ id: option.id, label: option.label })),
        allowCustomAnswer: question.allowCustomAnswer,
        skippable: question.skippable,
        reference,
    };
}

function buildAnswerPayload(question: ClarificationQuestion, draft: AnswerDraft | undefined) {
    if (!draft || draft.skipped) {
        return {
            questionId: question.id,
            selectedOptionIds: [] as string[],
            customAnswer: null as string | null,
            skipped: true,
        };
    }

    const selectedOptionIds =
        question.type === "text"
            ? []
            : draft.selectedOptionIds.filter(id => question.options.some(option => option.id === id));
    const trimmedCustom = question.allowCustomAnswer ? draft.customAnswer.trim() : "";

    return {
        questionId: question.id,
        selectedOptionIds,
        customAnswer: trimmedCustom ? trimmedCustom : null,
        skipped: false,
    };
}

interface ClarificationFlowProps {
    questions: ClarificationQuestion[];
    isDark: boolean;
    onComplete: (clarification: ClarificationSubmission) => void;
    onSubmittingChange?: (submitting: boolean) => void;
}

export function ClarificationFlow({
    questions,
    isDark,
    onComplete,
    onSubmittingChange,
}: ClarificationFlowProps) {
    const mutedText = isDark ? "text-slate-400" : "text-gray-600";

    const [stepIndex, setStepIndex] = useState(0);
    const [answers, setAnswers] = useState<Record<string, AnswerDraft>>(() => {
        const initial: Record<string, AnswerDraft> = {};
        for (const question of questions) {
            initial[question.id] = {
                selectedOptionIds: [],
                customAnswer: "",
                skipped: false,
                customOpen: false,
            };
        }
        return initial;
    });
    const [extraContextOpen, setExtraContextOpen] = useState(false);
    const [additionalInfo, setAdditionalInfo] = useState("");
    const [notice, setNotice] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    if (questions.length === 0) return null;

    const isReview = stepIndex >= questions.length;
    const currentQuestion = isReview ? null : questions[stepIndex];
    const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;

    const answeredCount = questions.filter(question => {
        const draft = answers[question.id];
        return !!draft && !draft.skipped && questionHasResponse(question, draft);
    }).length;
    const skippedCount = questions.filter(question => answers[question.id]?.skipped).length;

    const inputClass = `w-full rounded-xl border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
        isDark
            ? "bg-black/30 border-white/15 text-white placeholder:text-slate-500"
            : "bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
    }`;

    const secondaryButtonClass = `inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed ${
        isDark
            ? "bg-white/10 hover:bg-white/20 text-white"
            : "bg-gray-100 hover:bg-gray-200 text-gray-900"
    }`;

    const primaryButtonClass = (enabled: boolean) =>
        `inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl font-bold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            enabled
                ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20"
                : "bg-gray-300 text-gray-500 cursor-not-allowed"
        }`;

    const updateAnswer = (questionId: string, patch: Partial<AnswerDraft>) => {
        setAnswers(prev => ({
            ...prev,
            [questionId]: { ...prev[questionId], ...patch },
        }));
        setNotice(null);
        if (submitError) setSubmitError(null);
    };

    const toggleMultiOption = (question: ClarificationQuestion, optionId: string) => {
        const draft = answers[question.id];
        if (!draft) return;
        const nextSelected = draft.selectedOptionIds.includes(optionId)
            ? draft.selectedOptionIds.filter(id => id !== optionId)
            : [...draft.selectedOptionIds, optionId];
        updateAnswer(question.id, { selectedOptionIds: nextSelected });
    };

    const handleSkipCurrent = () => {
        if (!currentQuestion || !currentAnswer || !currentQuestion.skippable) return;
        setAnswers(prev => ({
            ...prev,
            [currentQuestion.id]: { ...prev[currentQuestion.id], skipped: true },
        }));
        setNotice(null);
        if (submitError) setSubmitError(null);
        if (stepIndex >= questions.length - 1) setStepIndex(questions.length);
        else setStepIndex(stepIndex + 1);
    };

    const handleNext = () => {
        if (!currentQuestion || !currentAnswer) return;
        if (!currentAnswer.skipped && !questionHasResponse(currentQuestion, currentAnswer)) return;
        setNotice(null);
        if (stepIndex >= questions.length - 1) setStepIndex(questions.length);
        else setStepIndex(stepIndex + 1);
    };

    const handleBack = () => {
        setNotice(null);
        if (submitError) setSubmitError(null);
        if (stepIndex > 0) setStepIndex(stepIndex - 1);
    };

    const handleSkipAll = () => {
        if (submitting) return;
        let firstRequired = -1;
        const nextAnswers: Record<string, AnswerDraft> = { ...answers };

        questions.forEach((question, index) => {
            const draft =
                nextAnswers[question.id] ||
                { selectedOptionIds: [], customAnswer: "", skipped: false, customOpen: false };
            if (question.skippable) {
                nextAnswers[question.id] = { ...draft, skipped: true };
            } else if (
                !draft.skipped &&
                !questionHasResponse(question, draft) &&
                firstRequired === -1
            ) {
                firstRequired = index;
            }
        });

        setAnswers(nextAnswers);
        setSubmitError(null);

        if (firstRequired >= 0) {
            setStepIndex(firstRequired);
            setNotice(
                "Some questions can't be skipped. Please answer the question below to continue."
            );
        } else {
            setNotice(null);
            setStepIndex(questions.length);
        }
    };

    const handleSubmit = async () => {
        if (submitting) return;

        const incompleteIndex = questions.findIndex(question => {
            const draft = answers[question.id];
            if (!draft) return true;
            if (draft.skipped) return false;
            return !questionHasResponse(question, draft);
        });
        if (incompleteIndex >= 0) {
            setSubmitError("Please answer or skip each question before continuing.");
            setStepIndex(incompleteIndex);
            return;
        }

        setSubmitting(true);
        setSubmitError(null);
        onSubmittingChange?.(true);

        try {
            const { data: sessionData } = await supabase.auth.getSession();
            const token = sessionData.session?.access_token;
            if (!token) throw new Error("Please sign in to submit your answers.");

            const res = await fetch(`${API_URL}/.netlify/functions/submitClarificationAnswers`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    questions: questions.map(buildQuestionPayload),
                    answers: questions.map(question =>
                        buildAnswerPayload(question, answers[question.id])
                    ),
                    additionalInformation: additionalInfo.trim() || null,
                }),
            });

            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) {
                const fallback =
                    res.status === 401
                        ? "Your session expired. Please sign in again and retry."
                        : `Server error ${res.status}`;
                throw new Error(data.message || data.error || fallback);
            }

            const clarification = normalizeClarificationSubmission(data.clarification);
            if (!clarification) {
                throw new Error(
                    "The server returned an invalid clarification response. Please try again."
                );
            }
            onComplete(clarification);
        } catch (err: any) {
            const message =
                err?.message || "Could not submit your answers. Your answers are still here — try again.";
            setSubmitError(message);
            showError(message);
        } finally {
            setSubmitting(false);
            onSubmittingChange?.(false);
        }
    };

    const renderQuestionInput = (question: ClarificationQuestion, draft: AnswerDraft) => {
        if (question.type === "text") {
            return (
                <div className="flex flex-col gap-1.5">
                    <label
                        htmlFor={`clarification-text-${question.id}`}
                        className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}
                    >
                        Your answer
                    </label>
                    <textarea
                        id={`clarification-text-${question.id}`}
                        value={draft.customAnswer}
                        onChange={event =>
                            updateAnswer(question.id, { customAnswer: event.target.value })
                        }
                        maxLength={MAX_CUSTOM_ANSWER}
                        rows={4}
                        placeholder="Type your answer…"
                        className={`${inputClass} resize-y`}
                    />
                    <div className={`flex justify-between gap-2 text-[11px] ${mutedText}`}>
                        <span>Be specific, but don&apos;t include personal contact details.</span>
                        <span className="shrink-0">
                            {draft.customAnswer.length}/{MAX_CUSTOM_ANSWER}
                        </span>
                    </div>
                </div>
            );
        }

        const isSingle = question.type === "single_select";
        const showCustom = !!draft && (draft.customOpen || draft.customAnswer.trim().length > 0);

        return (
            <div className="flex flex-col gap-2">
                <div
                    role={isSingle ? "radiogroup" : "group"}
                    aria-labelledby={`clarification-question-${question.id}`}
                    className="flex flex-col gap-2"
                >
                    {question.options.map(option => {
                        const selected = draft.selectedOptionIds.includes(option.id);
                        const optionLabelClass = selected
                            ? isDark
                                ? "text-indigo-200 font-semibold"
                                : "text-indigo-900 font-semibold"
                            : isDark
                                ? "text-slate-200"
                                : "text-gray-800";
                        return (
                            <label
                                key={option.id}
                                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                                    selected
                                        ? "border-indigo-500 bg-indigo-500/10"
                                        : isDark
                                            ? "border-white/10 hover:border-white/20"
                                            : "border-gray-200 bg-white hover:border-gray-300"
                                }`}
                            >
                                <input
                                    type={isSingle ? "radio" : "checkbox"}
                                    name={isSingle ? `clarification-${question.id}` : undefined}
                                    value={option.id}
                                    checked={selected}
                                    onChange={() => {
                                        if (isSingle) {
                                            updateAnswer(question.id, {
                                                selectedOptionIds: [option.id],
                                            });
                                        } else {
                                            toggleMultiOption(question, option.id);
                                        }
                                    }}
                                    className="mt-0.5 h-4 w-4 accent-indigo-600 shrink-0"
                                />
                                <span className={`text-sm leading-snug ${optionLabelClass}`}>
                                    {option.label}
                                </span>
                            </label>
                        );
                    })}
                </div>

                {question.allowCustomAnswer &&
                    (showCustom ? (
                        <div className="flex flex-col gap-1.5">
                            <label
                                htmlFor={`clarification-custom-${question.id}`}
                                className={`text-xs font-semibold ${isDark ? "text-slate-300" : "text-gray-700"}`}
                            >
                                Your own answer (optional)
                            </label>
                            <textarea
                                id={`clarification-custom-${question.id}`}
                                value={draft.customAnswer}
                                onChange={event =>
                                    updateAnswer(question.id, { customAnswer: event.target.value })
                                }
                                maxLength={MAX_CUSTOM_ANSWER}
                                rows={2}
                                placeholder="Add details not covered by the options…"
                                className={`${inputClass} resize-y`}
                            />
                            <div className={`flex justify-end text-[11px] ${mutedText}`}>
                                {draft.customAnswer.length}/{MAX_CUSTOM_ANSWER}
                            </div>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => updateAnswer(question.id, { customOpen: true })}
                            className={`self-start inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                isDark
                                    ? "text-indigo-400 hover:bg-white/10"
                                    : "text-indigo-600 hover:bg-gray-100"
                            }`}
                        >
                            <Plus size={14} />
                            Add a custom answer
                        </button>
                    ))}
            </div>
        );
    };

    const renderReviewAnswer = (question: ClarificationQuestion, draft: AnswerDraft | undefined) => {
        if (!draft || draft.skipped) {
            return <p className={`italic ${mutedText}`}>Skipped — not used in tailoring.</p>;
        }

        if (question.type === "text") {
            const answer = draft.customAnswer.trim();
            if (!answer) return <p className={`italic ${mutedText}`}>No answer provided.</p>;
            return (
                <p
                    className={`whitespace-pre-wrap break-words ${
                        isDark ? "text-slate-200" : "text-gray-800"
                    }`}
                >
                    {answer}
                </p>
            );
        }

        const selectedLabels = draft.selectedOptionIds
            .map(id => question.options.find(option => option.id === id)?.label)
            .filter((label): label is string => !!label);
        const custom = question.allowCustomAnswer ? draft.customAnswer.trim() : "";

        return (
            <div className="flex flex-col gap-1">
                {selectedLabels.length > 0 && (
                    <p className={`font-medium ${isDark ? "text-slate-200" : "text-gray-800"}`}>
                        {selectedLabels.join(" · ")}
                    </p>
                )}
                {custom && (
                    <p
                        className={`whitespace-pre-wrap break-words ${
                            isDark ? "text-slate-300" : "text-gray-700"
                        }`}
                    >
                        {custom}
                    </p>
                )}
                {selectedLabels.length === 0 && !custom && (
                    <p className={`italic ${mutedText}`}>No answer provided.</p>
                )}
            </div>
        );
    };

    const canProceedFromQuestion = !!currentQuestion && !!currentAnswer &&
        (currentAnswer.skipped || questionHasResponse(currentQuestion, currentAnswer));

    return (
        <div className="flex flex-col gap-4">
            {/* Progress header */}
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p
                        className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}
                        aria-live="polite"
                    >
                        {isReview
                            ? "Review your answers"
                            : `Question ${stepIndex + 1} of ${questions.length}`}
                    </p>
                    {!isReview && (
                        <button
                            type="button"
                            onClick={handleSkipAll}
                            disabled={submitting}
                            className={`text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded disabled:opacity-50 ${
                                isDark ? "text-slate-400 hover:text-white" : "text-gray-600 hover:text-gray-900"
                            }`}
                        >
                            Skip all questions
                        </button>
                    )}
                </div>
                <div
                    className={`h-1.5 w-full rounded-full overflow-hidden ${
                        isDark ? "bg-white/10" : "bg-gray-200"
                    }`}
                    role="progressbar"
                    aria-label="Clarification progress"
                    aria-valuemin={1}
                    aria-valuemax={questions.length + 1}
                    aria-valuenow={stepIndex + 1}
                >
                    <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${((stepIndex + 1) / (questions.length + 1)) * 100}%` }}
                    />
                </div>
                {!isReview && stepIndex === 0 && (
                    <p className={`text-xs ${mutedText}`}>
                        Your answers help tailor the result to this job description. Skip anything
                        you&apos;d rather not answer.
                    </p>
                )}
            </div>

            {notice && (
                <div
                    role="status"
                    className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                        isDark
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                            : "border-amber-300 bg-amber-50 text-amber-800"
                    }`}
                >
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {/* Question step */}
            {!isReview && currentQuestion && currentAnswer && (
                <>
                    <div
                        className={`rounded-2xl border p-4 sm:p-5 ${
                            isDark
                                ? "border-white/10 bg-white/[0.03]"
                                : "border-gray-200 bg-gray-50"
                        }`}
                    >
                        {currentQuestion.reference && (
                            <span
                                className={`inline-flex items-center gap-1.5 mb-3 max-w-full text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full border ${
                                    isDark
                                        ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                                        : "border-indigo-200 bg-indigo-50 text-indigo-700"
                                }`}
                            >
                                <FileText size={11} className="shrink-0" />
                                <span className="truncate">{formatReference(currentQuestion.reference)}</span>
                            </span>
                        )}

                        <h4
                            id={`clarification-question-${currentQuestion.id}`}
                            className={`text-base sm:text-lg font-bold leading-snug ${
                                isDark ? "text-white" : "text-gray-900"
                            }`}
                        >
                            {currentQuestion.question}
                        </h4>

                        {currentQuestion.whyRelevant && (
                            <div
                                className={`mt-3 rounded-xl border p-3 flex items-start gap-2 ${
                                    isDark
                                        ? "border-white/10 bg-white/[0.03]"
                                        : "border-gray-200 bg-white"
                                }`}
                            >
                                <Lightbulb size={15} className="text-amber-500 mt-0.5 shrink-0" />
                                <p className={`text-xs leading-relaxed ${mutedText}`}>
                                    <span
                                        className={`font-semibold ${
                                            isDark ? "text-slate-200" : "text-gray-800"
                                        }`}
                                    >
                                        Why this matters:{" "}
                                    </span>
                                    {currentQuestion.whyRelevant}
                                </p>
                            </div>
                        )}

                        {currentAnswer.skipped ? (
                            <div
                                className={`mt-4 rounded-xl border border-dashed p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                                    isDark
                                        ? "border-white/15 bg-white/[0.02]"
                                        : "border-gray-300 bg-white"
                                }`}
                            >
                                <p className={`text-sm ${mutedText}`}>
                                    This question will be skipped and won&apos;t be used in
                                    tailoring.
                                </p>
                                <button
                                    type="button"
                                    onClick={() =>
                                        updateAnswer(currentQuestion.id, { skipped: false })
                                    }
                                    className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                        isDark
                                            ? "bg-white/10 hover:bg-white/20 text-white"
                                            : "bg-gray-100 hover:bg-gray-200 text-gray-900"
                                    }`}
                                >
                                    <Pencil size={13} />
                                    Answer instead
                                </button>
                            </div>
                        ) : (
                            <div className="mt-4">
                                {renderQuestionInput(currentQuestion, currentAnswer)}
                            </div>
                        )}
                    </div>

                    {/* Extra context — always visible option even when no question asks for it */}
                    <div
                        className={`rounded-xl border ${
                            isDark
                                ? "border-white/10 bg-white/[0.02]"
                                : "border-gray-200 bg-gray-50"
                        }`}
                    >
                        <button
                            type="button"
                            onClick={() => setExtraContextOpen(open => !open)}
                            aria-expanded={extraContextOpen}
                            className="w-full flex items-center justify-between gap-2 p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl"
                        >
                            <span
                                className={`flex items-center gap-2 text-xs font-bold ${
                                    isDark ? "text-slate-200" : "text-gray-800"
                                }`}
                            >
                                <Plus size={14} className="text-indigo-500 shrink-0" />
                                Add extra context (optional)
                                {additionalInfo.trim() && (
                                    <span
                                        className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${
                                            isDark
                                                ? "bg-indigo-500/15 text-indigo-300"
                                                : "bg-indigo-100 text-indigo-700"
                                        }`}
                                    >
                                        Added
                                    </span>
                                )}
                            </span>
                            {extraContextOpen ? (
                                <ChevronUp size={15} className={mutedText} />
                            ) : (
                                <ChevronDown size={15} className={mutedText} />
                            )}
                        </button>
                        {extraContextOpen && (
                            <div className="px-3 pb-3 flex flex-col gap-1.5">
                                <label htmlFor="clarification-extra-context-question" className="sr-only">
                                    Additional context
                                </label>
                                <textarea
                                    id="clarification-extra-context-question"
                                    value={additionalInfo}
                                    onChange={event => setAdditionalInfo(event.target.value)}
                                    maxLength={MAX_ADDITIONAL_INFO}
                                    rows={3}
                                    placeholder="Share anything else that should shape your tailored resume — even if no question asked for it."
                                    className={`${inputClass} resize-y`}
                                />
                                <div
                                    className={`flex justify-between gap-2 text-[11px] ${mutedText}`}
                                >
                                    <span>Optional — you can also add this at the review step.</span>
                                    <span className="shrink-0">
                                        {additionalInfo.length}/{MAX_ADDITIONAL_INFO}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    {!currentAnswer.skipped && !canProceedFromQuestion && (
                        <p className={`text-xs ${mutedText}`}>
                            {currentQuestion.skippable
                                ? "Choose an option, add your own answer, or skip this question to continue."
                                : "Add an answer to continue."}
                        </p>
                    )}

                    <div className="flex items-center gap-2">
                        {stepIndex > 0 && (
                            <button
                                type="button"
                                onClick={handleBack}
                                disabled={submitting}
                                className={secondaryButtonClass}
                            >
                                <ArrowLeft size={15} />
                                Back
                            </button>
                        )}
                        <div className="flex-1" />
                        {currentQuestion.skippable && !currentAnswer.skipped && (
                            <button
                                type="button"
                                onClick={handleSkipCurrent}
                                disabled={submitting}
                                className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl font-bold text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 ${
                                    isDark
                                        ? "text-slate-300 hover:bg-white/10"
                                        : "text-gray-600 hover:bg-gray-100"
                                }`}
                            >
                                <SkipForward size={15} />
                                Skip
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleNext}
                            disabled={!canProceedFromQuestion}
                            className={`${primaryButtonClass(canProceedFromQuestion)} flex-1 sm:flex-none sm:min-w-[150px]`}
                        >
                            {stepIndex === questions.length - 1 ? "Review answers" : "Next"}
                            <ArrowRight size={15} />
                        </button>
                    </div>
                </>
            )}

            {/* Review step */}
            {isReview && (
                <>
                    <div
                        className={`rounded-xl border p-3 ${
                            isDark
                                ? "border-indigo-500/30 bg-indigo-500/10"
                                : "border-indigo-200 bg-indigo-50"
                        }`}
                    >
                        <p
                            className={`text-sm font-bold ${
                                isDark ? "text-indigo-200" : "text-indigo-900"
                            }`}
                        >
                            Almost there
                        </p>
                        <p
                            className={`text-xs mt-1 ${
                                isDark ? "text-slate-300" : "text-gray-700"
                            }`}
                        >
                            {answeredCount} answered
                            {skippedCount > 0 ? ` · ${skippedCount} skipped` : ""}. Review your
                            answers below, add any extra context, then submit.
                        </p>
                    </div>

                    <div className="flex flex-col gap-2">
                        {questions.map((question, index) => {
                            const draft = answers[question.id];
                            return (
                                <div
                                    key={question.id}
                                    className={`rounded-xl border p-3 ${
                                        isDark
                                            ? "border-white/10 bg-white/[0.03]"
                                            : "border-gray-200 bg-gray-50"
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap mb-1">
                                                <span
                                                    className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}
                                                >
                                                    Q{index + 1}
                                                </span>
                                                {question.reference && (
                                                    <span
                                                        className={`text-[10px] font-semibold ${
                                                            isDark
                                                                ? "text-slate-400"
                                                                : "text-gray-500"
                                                        }`}
                                                    >
                                                        {formatReference(question.reference)}
                                                    </span>
                                                )}
                                                {draft?.skipped && (
                                                    <span
                                                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                                            isDark
                                                                ? "border-white/15 bg-white/5 text-slate-300"
                                                                : "border-gray-300 bg-white text-gray-600"
                                                        }`}
                                                    >
                                                        Skipped
                                                    </span>
                                                )}
                                            </div>
                                            <p
                                                className={`text-sm font-semibold ${
                                                    isDark ? "text-white" : "text-gray-900"
                                                }`}
                                            >
                                                {question.question}
                                            </p>
                                            <div className={`mt-1.5 text-xs ${mutedText}`}>
                                                {renderReviewAnswer(question, draft)}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSubmitError(null);
                                                setNotice(null);
                                                setStepIndex(index);
                                            }}
                                            disabled={submitting}
                                            className={`shrink-0 inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 ${
                                                isDark
                                                    ? "text-indigo-400 hover:bg-white/10"
                                                    : "text-indigo-600 hover:bg-gray-100"
                                            }`}
                                        >
                                            <Pencil size={12} />
                                            Edit
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="clarification-extra-context-review"
                            className={`text-xs font-bold uppercase tracking-wider ${mutedText}`}
                        >
                            Additional context (optional)
                        </label>
                        <textarea
                            id="clarification-extra-context-review"
                            value={additionalInfo}
                            onChange={event => {
                                setAdditionalInfo(event.target.value);
                                if (submitError) setSubmitError(null);
                            }}
                            maxLength={MAX_ADDITIONAL_INFO}
                            rows={3}
                            disabled={submitting}
                            placeholder="Share anything else that should shape your tailored resume — even if no question asked for it."
                            className={`${inputClass} resize-y disabled:opacity-60`}
                        />
                        <div className={`flex justify-between gap-2 text-[11px] ${mutedText}`}>
                            <span>Even if you skipped every question, you can add context here.</span>
                            <span className="shrink-0">
                                {additionalInfo.length}/{MAX_ADDITIONAL_INFO}
                            </span>
                        </div>
                    </div>

                    {submitError && (
                        <div
                            role="alert"
                            className={`rounded-xl border p-3 text-sm flex items-start gap-2 ${
                                isDark
                                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                                    : "border-red-300 bg-red-50 text-red-600"
                            }`}
                        >
                            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                            <div className="min-w-0">
                                <p>{submitError}</p>
                                <p className="text-xs mt-1 opacity-80">
                                    Your answers are preserved. Use Try again below.
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleBack}
                            disabled={submitting}
                            className={secondaryButtonClass}
                        >
                            <ArrowLeft size={15} />
                            Back
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={submitting}
                            className={`${primaryButtonClass(!submitting)} flex-1`}
                        >
                            {submitting ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    Submitting answers…
                                </>
                            ) : (
                                <>
                                    <Check size={16} />
                                    {submitError ? "Try again" : "Submit & continue"}
                                </>
                            )}
                        </button>
                    </div>
                </>
            )}
        </div>
    );
}
