"use client";

import Link from "next/link";
import ScoreCircle from "./ScoreCircle";
import { X, ExternalLink } from "lucide-react";
import { useTheme } from "next-themes";

interface Resume {
  id: string;
  company_name?: string;
  job_title?: string;
  feedback?: { overallScore?: number };
  resumeUrl?: string;
  previewIsPdf?: boolean;
  provider?: "groq" | "gemini" | "openai";
}

interface ResumeCardProps {
  resume: Resume;
  onDelete?: (id: string) => void;
}

const ResumeCard = ({ resume, onDelete }: ResumeCardProps) => {
  const { id, company_name, job_title, feedback, resumeUrl, previewIsPdf, provider } = resume;
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const isDark = currentTheme === "dark";

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete) {
      if (confirm("Are you sure you want to delete this resume?")) {
        onDelete(id);
      }
    }
  };

  return (
    <Link
      href={`/resume/${id}`}
      className={`group relative ${isDark ? "glass-card" : "glass-card-light"} rounded-[2rem] p-6 transition-all duration-500 hover:scale-[1.02] ${isDark ? "hover:bg-white/5" : "hover:bg-white"} active:scale-100 overflow-hidden block`}
    >
      {/* Delete button */}
      <button
        onClick={handleDeleteClick}
        className={`absolute top-4 right-4 p-2 rounded-full transition-all z-20 opacity-0 group-hover:opacity-100 ${isDark ? "text-slate-500 hover:text-red-400 hover:bg-white/10" : "text-gray-400 hover:text-red-500 hover:bg-red-50"}`}
        title="Delete Resume"
      >
        <X size={18} />
      </button>

      <div className="flex justify-between items-start mb-6">
        <div className="flex flex-col gap-1 max-w-[70%]">
          {company_name ? (
            <h3
              className={`font-bold text-xl leading-snug truncate ${isDark ? "text-white" : "text-gray-900"}`}
              title={company_name}
            >
              {company_name}
            </h3>
          ) : (
            <h3 className={`font-bold text-xl ${isDark ? "text-white" : "text-gray-900"}`}>Resume</h3>
          )}

          {job_title && (
            <p
              className={`text-sm opacity-80 truncate ${isDark ? "text-slate-400" : "text-gray-500"}`}
              title={job_title}
            >
              {job_title}
            </p>
          )}
        </div>

        <ScoreCircle score={feedback?.overallScore ?? 0} textClassName={isDark ? "text-white" : "text-gray-900"} />
      </div>

      {/* Resume Preview */}
      <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-slate-900 border border-white/5">
        {resumeUrl ? (
          <>
            {previewIsPdf ? (
              <iframe
                src={resumeUrl}
                title="Resume preview"
                className="w-full h-full border-0 opacity-60 pointer-events-none"
              />
            ) : (
              <img
                src={resumeUrl}
                alt={`Resume preview for ${company_name || 'uploaded document'} - ${job_title || 'Job application'}`}
                className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-110 opacity-60 group-hover:opacity-100"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-60"></div>
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-slate-600 font-bold uppercase tracking-widest text-xs">No Preview</span>
          </div>
        )}

        {/* Hover Action Indicator */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 bg-indigo-600 text-white text-[10px] font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0 flex items-center gap-2 shadow-xl shadow-indigo-600/40">
          VIEW ANALYSIS <ExternalLink size={12} />
        </div>
      </div>
    </Link>
  );
};

export default ResumeCard;
