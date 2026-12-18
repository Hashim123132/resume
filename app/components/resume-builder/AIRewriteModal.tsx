import { useState, useCallback } from "react";
import { Sparkles, RotateCw, Check, X, FileText, Target, AlignLeft, Zap, Briefcase } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "~/lib/utils";
import { showError } from "~/lib/toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "~/components/ui/dialog";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export type ResumeSection = "summary" | "experience" | "education" | "projects" | "skills";

interface StyleOption {
  value: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const STYLE_OPTIONS: StyleOption[] = [
  { value: "professional", label: "Professional", description: "Polish tone and language", icon: <FileText size={16} /> },
  { value: "ats", label: "ATS Friendly", description: "Optimize for resume parsers", icon: <Target size={16} /> },
  { value: "shorter", label: "Shorter", description: "Cut fluff, keep impact", icon: <AlignLeft size={16} /> },
  { value: "stronger", label: "Stronger", description: "Add action verbs & results", icon: <Zap size={16} /> },
  { value: "tailor", label: "Tailor to Job", description: "Match a specific job", icon: <Briefcase size={16} /> },
];

interface ImprovedResult {
  improvedText: string;
  wordCount: number;
  changes: string[];
}

interface AIRewriteModalProps {
  isOpen: boolean;
  onClose: () => void;
  section: ResumeSection;
  item: Record<string, any> | string;
  context: {
    summary: string;
    skills: string[];
    targetRole: string;
  };
  onAccept: (improvedText: string) => void;
  accessToken?: string | null;
}

export function AIRewriteModal({
  isOpen,
  onClose,
  section,
  item,
  context,
  onAccept,
  accessToken,
}: AIRewriteModalProps) {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const isDark = currentTheme === "dark";

  const [style, setStyle] = useState("professional");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState<ImprovedResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const currentText = typeof item === "string" ? item : (item.description || "");

  const handleGenerate = useCallback(async () => {
    setIsLoading(true);
    setResult(null);

    try {
      if (!accessToken) {
        throw new Error("Please sign in to use AI features");
      }
      const res = await fetch(`${API_URL}/.netlify/functions/improveBuilderSection`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({
          section,
          item,
          style,
          jobDescription: style === "tailor" ? jobDescription : undefined,
          context,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || `Server error ${res.status}`);
      }

      const data = await res.json();
      setResult({
        improvedText: data.improvedText,
        wordCount: data.wordCount,
        changes: data.changes,
      });
    } catch (err: any) {
      showError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [section, item, style, jobDescription, context]);

  const handleAccept = () => {
    if (result) {
      onAccept(result.improvedText);
      resetAndClose();
    }
  };

  const resetAndClose = () => {
    setResult(null);
    setStyle("professional");
    setJobDescription("");
    onClose();
  };

  const sectionLabel = section.charAt(0).toUpperCase() + section.slice(1);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) resetAndClose(); }}>
      <DialogContent
        className={cn(
          "sm:max-w-3xl max-h-[90vh] overflow-y-auto",
          isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-gray-200 text-gray-900"
        )}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Sparkles className="text-amber-400" size={20} />
            Improve {sectionLabel}
          </DialogTitle>
          <DialogDescription className={isDark ? "text-zinc-400" : "text-gray-500"}>
            Choose a style and generate an improved version of your {sectionLabel.toLowerCase()}.
            <span className={`block mt-1 text-xs ${isDark ? "text-zinc-500" : "text-gray-400"}`}>
              Your section content will be sent to an AI provider for improvement suggestions. See our{" "}
              <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">
                Privacy Policy
              </a>{" "}
              for details.
            </span>
          </DialogDescription>
        </DialogHeader>

        {/* Style Selection */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Style</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setStyle(opt.value)}
                className={cn(
                  "flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all text-sm cursor-pointer",
                  style === opt.value
                    ? isDark
                      ? "bg-amber-500/10 border-amber-500/40 text-amber-300"
                      : "bg-amber-50 border-amber-400 text-amber-700"
                    : isDark
                      ? "bg-zinc-800/50 border-zinc-700 text-zinc-400 hover:bg-zinc-800"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                )}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  {opt.icon}
                  {opt.label}
                </span>
                <span className="text-[10px] opacity-70">{opt.description}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Job Description (for tailor style) */}
        {style === "tailor" && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Job Description</label>
            <textarea
              className={cn(
                "w-full border rounded-xl px-4 py-3 text-sm outline-none transition-all resize-none leading-relaxed",
                isDark
                  ? "bg-zinc-800/50 border-zinc-700 text-white placeholder:text-zinc-500"
                  : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400"
              )}
              rows={4}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the job description here..."
            />
          </div>
        )}

        {/* Generate Button */}
        {!result && (
          <button
            onClick={handleGenerate}
            disabled={isLoading}
            className={cn(
              "w-full py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 cursor-pointer",
              isDark
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30"
                : "bg-amber-500 text-white hover:bg-amber-600",
              isLoading && "opacity-50 cursor-not-allowed"
            )}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Generate
              </>
            )}
          </button>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Current */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-zinc-500">Current</label>
                <div
                  className={cn(
                    "rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto",
                    isDark ? "bg-zinc-800/50 border border-zinc-700 text-zinc-400" : "bg-gray-50 border border-gray-200 text-gray-500"
                  )}
                >
                  {currentText || "(empty)"}
                </div>
              </div>

              {/* Improved */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-emerald-500">Improved</label>
                <div
                  className={cn(
                    "rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto",
                    isDark ? "bg-emerald-500/5 border border-emerald-500/20 text-white" : "bg-emerald-50 border border-emerald-200 text-gray-900"
                  )}
                >
                  {result.improvedText}
                </div>
              </div>
            </div>

            {/* Word count & changes */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={cn("px-2 py-1 rounded-full", isDark ? "bg-zinc-800 text-zinc-400" : "bg-gray-100 text-gray-500")}>
                {currentText.split(/\s+/).filter(Boolean).length} → {result.wordCount} words
              </span>
              {result.changes.map((change, i) => (
                <span
                  key={i}
                  className={cn(
                    "px-2 py-1 rounded-full",
                    isDark ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20" : "bg-indigo-50 text-indigo-600 border border-indigo-200"
                  )}
                >
                  {change}
                </span>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={resetAndClose}
                className={cn(
                  "flex-1 py-2.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 text-sm cursor-pointer",
                  isDark
                    ? "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 border border-zinc-700"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-200"
                )}
              >
                <X size={16} />
                Cancel
              </button>
              <button
                onClick={handleGenerate}
                disabled={isLoading}
                className={cn(
                  "flex-1 py-2.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 text-sm cursor-pointer",
                  isDark
                    ? "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 border border-zinc-700"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200 border border-gray-200"
                )}
              >
                <RotateCw size={16} />
                Regenerate
              </button>
              <button
                onClick={handleAccept}
                className={cn(
                  "flex-1 py-2.5 rounded-xl font-bold transition-all flex items-center justify-center gap-2 text-sm cursor-pointer",
                  isDark
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                <Check size={16} />
                Accept
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
