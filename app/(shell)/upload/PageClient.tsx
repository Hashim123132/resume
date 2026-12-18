"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FileUploader from "~/components/FileUploader";
import { convertPdfToImage, type PdfConversionResult } from "~/lib/pdf2image";
import { generateUUID } from "~/lib/utils";
import { supabase } from "~/lib/supabaseClient";
import { uploadResume } from "~/lib/supabaseUpload";
import { trackEvent } from "~/lib/analytics";
import { useTheme } from "next-themes";
import { useUserUsage } from "~/hooks/useUserUsage";
import {
  Plus,
  Home,
  Settings,
  FileEdit,
  Layout,
  FileText,
  Zap,
  Star,
  KeyRound
} from "lucide-react";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "~/components/ui/select";
import BottomBar from "~/components/BottomBar";
import RouteSkeleton from "~/components/RouteSkeleton";

type ResumeRow = {
  id: string;
  user_id: string;
  resume_path: string;
  image_path?: string;
  company_name?: string;
  job_title?: string;
  job_description?: string;
  feedback?: any;
  created_at?: string;
  draft_id?: string | null;
};

type ResumeInsert = Omit<ResumeRow, "id">;

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function Upload() {
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [provider, setProvider] = useState<"groq" | "gemini">("groq");
  const { usage, loading: usageLoading, refetch: refetchUsage } = useUserUsage();

  // Snapshot the builder's "Analyze with ATS" handoff once (StrictMode-safe),
  // then clear the window global so later /upload visits don't reuse a stale draft link.
  const [atsDraftId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const globalNav = (window as any).__RESUME_NAV_STATE__;
    const historyNav = (window.history?.state ?? {}) as any;
    return globalNav?.atsUpload?.draftId ?? historyNav?.atsUpload?.draftId ?? null;
  });

  useEffect(() => {
    if (typeof window !== "undefined" && (window as any).__RESUME_NAV_STATE__?.atsUpload) {
      delete (window as any).__RESUME_NAV_STATE__.atsUpload;
    }
  }, []);


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/auth");
      }
    });
  }, []);

  const handleFileSelect = (selectedFile: File | null) => {
    setFile(selectedFile);
    if (selectedFile) {
      setErrorMessage(null);
    }
  };

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAnalyze = async ({
    company_name,
    job_title,
    job_description,
    file,
    provider
  }: {
    company_name: string;
    job_title: string;
    job_description: string;
    file: File;
    provider: string
  }) => {
    let resume_path = "";
    let image_path = "";
    try {
      setIsProcessing(true);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setStatusText("You must be logged in to upload a resume.");
        setIsProcessing(false);
        return;
      }

      setStatusText("Uploading PDF to Supabase...");

      const resumeData = await uploadResume(file, user.id);
      resume_path = resumeData.path;
      trackEvent("resume_uploaded", { provider });
      setStatusText("Converting PDF to image...");

      try {
        const imageFile: PdfConversionResult = await convertPdfToImage(file);
        if (imageFile.error) {
          console.error(`[upload] PDF to image conversion failed: ${imageFile.error}`);
        }
        if (imageFile.file && !imageFile.error) {
          const imageData = await uploadResume(imageFile.file, user.id);
          image_path = imageData.path;
        }
      } catch (conversionErr) {
        console.error(
          "[upload] PDF to image conversion threw:",
          conversionErr instanceof Error ? `${conversionErr.name}: ${conversionErr.message}` : conversionErr
        );
      }

      setStatusText("Analyzing resume...");

      const { data: { session } } = await supabase.auth.getSession();
      const accessToken = session?.access_token;

      const analyzeRes = await fetch(`${API_URL}/.netlify/functions/analyzeResume`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,

        },

        body: JSON.stringify({
          resumeFilePath: resume_path,
          imageFilePath: image_path,
          job_title: job_title,
          job_description: job_description,
          company_name: company_name,
          provider,
        }),
      });

      const result = await analyzeRes.json();
      if (!analyzeRes.ok || result.error) {
        throw new Error(result.error || `Analysis failed with status ${analyzeRes.status}`);
      }
      if (!result.feedback) throw new Error("Analysis failed: No feedback received");

      setStatusText("Saving resume...");

      // Builder-initiated analyses carry a draft_id (from "Analyze with ATS").
      // Re-verify ownership server-side before trusting the nav-state value —
      // nav state is client-controlled and could reference another user's draft.
      let linkedDraftId: string | null = null;
      if (atsDraftId) {
        const { data: ownedDraft } = await supabase
          .from("resume_drafts")
          .select("id")
          .eq("id", atsDraftId)
          .eq("user_id", user.id)
          .maybeSingle();
        linkedDraftId = ownedDraft?.id ?? null;
      }

      // draft_id is only included when non-null so direct/external uploads
      // behave exactly as before (and keep working if the column is absent).
      const resumeRow: Record<string, any> = {
        user_id: user.id,
        resume_path,
        image_path,
        company_name,
        job_title,
        job_description,
        provider,
        feedback: result.feedback,
        created_at: new Date().toISOString(),
      };
      if (linkedDraftId) resumeRow.draft_id = linkedDraftId;

      const { data: dbData, error: dbError } = await supabase
        .from("resumes")
        .insert([resumeRow] as any)
        .select() as any;

      if (dbError) throw dbError;

      const resumeId = dbData?.[0]?.id || generateUUID();
      trackEvent("ats_analysis_completed", {
        provider,
        score: result.feedback?.overallScore,
      });
      setStatusText("Analysis complete, redirecting...");
      await refetchUsage();
      router.push(`/resume/${resumeId}`);
    } catch (err: any) {
      // Cleanup uploaded files on error to prevent orphaned storage objects
      try {
        if (resume_path) await supabase.storage.from("resumes").remove([resume_path]);
        if (image_path) await supabase.storage.from("resumes").remove([image_path]);
      } catch (_) {}
      setErrorMessage(err.message || "Failed to process PDF. Please try again.");
      setIsProcessing(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) return;

    const formData = new FormData(e.currentTarget);
    const company_name = formData.get("company-name") as string;
    const job_title = formData.get("job-title") as string;
    const job_description = formData.get("job-description") as string;


    handleAnalyze({ company_name, job_title, job_description, file, provider });

  };
  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  }, []);
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    router.push("/");
  };
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  if (!mounted) return <RouteSkeleton />;



  return (
    <>
      <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden selection:bg-indigo-500 selection:text-white ${currentTheme === "dark" ? "bg-black text-slate-100" : "bg-gray-50 text-gray-900"}`}>
        <div className="flex-grow overflow-y-auto custom-scrollbar">
          <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none"></div>

          <div className="px-4 lg:px-8 pb-24 lg:pb-12 relative z-10 w-full max-w-4xl mx-auto">
          <div className="mt-4 lg:mt-8 mb-8 text-center animate-in fade-in slide-in-from-top-4 duration-700">
            <h1 className={`text-3xl lg:text-5xl font-black tracking-tight mb-4 leading-tight ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
              AI Insights for Your Career Goals
            </h1>
            <p className={`max-w-xl mx-auto mb-8 text-base lg:text-lg font-medium opacity-80 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
              Drop your resume for an ATS score and improvement tips
            </p>
          </div>

            <div className="max-w-2xl mx-auto">
            {usage && usage.credits.remaining === 0 && !usage.hasApiKey ? (
              <div className={`p-8 rounded-2xl border text-center animate-in fade-in slide-in-from-bottom-4 duration-700 ${currentTheme === "dark" ? "bg-white/5 border-white/10" : "bg-white border-gray-200"}`}>
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-500/10 mb-4">
                  <Zap size={32} className="text-amber-400" />
                </div>
                <h2 className={`text-2xl font-black mb-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                  You've used today's free AI credits.
                </h2>
                <p className={`text-sm mb-8 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                  Your 3 daily credits are exhausted. Upgrade to Pro or use your own API key to continue.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link
                    href="/pricing"
                    className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20"
                  >
                    <Star size={18} /> Upgrade to Pro
                  </Link>
                  <Link
                    href="/settings"
                    className={`inline-flex items-center justify-center gap-2 px-8 py-3.5 border-2 font-bold rounded-xl transition-all cursor-pointer ${currentTheme === "dark" ? "border-white/20 text-slate-300 hover:bg-white/5" : "border-gray-300 text-gray-700 hover:bg-gray-50"}`}
                  >
                    <KeyRound size={18} /> Use your own API key
                  </Link>
                </div>
                <p className={`text-xs mt-6 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`}>
                  API keys from Groq, OpenAI, Anthropic, and Gemini are supported. We auto-detect your provider.
                </p>
              </div>
            ) : isProcessing ? (
              <div className="flex flex-col items-center justify-center py-12">
                <h2 className={`text-xl font-bold mb-6 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                  {statusText}
                </h2>
                <img src="/images/resume-scan.gif" className="w-full max-w-md rounded-2xl" alt="Processing" />
              </div>
            ) : (
              <form
                id="upload-form"
                onSubmit={handleSubmit}
                className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-700"
              >
                <div className={`form-div p-4 lg:p-6 rounded-xl lg:rounded-2xl border ${currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <label htmlFor="company-name" className={`block text-sm font-medium mb-2 ${currentTheme === "dark" ? "text-gray-300" : "text-gray-700"}`}>Company Name</label>
                  <input
                    type="text"
                    name="company-name"
                    placeholder="Company Name"
                    id="company-name"
                    className={`w-full px-4 py-3 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${currentTheme === "dark" ? "bg-black border-white/20 text-white placeholder-gray-500" : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"}`}
                  />
                </div>

                <div className={`form-div p-4 lg:p-6 rounded-xl lg:rounded-2xl border ${currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <label htmlFor="job-title" className={`block text-sm font-medium mb-2 ${currentTheme === "dark" ? "text-gray-300" : "text-gray-700"}`}>Job Title</label>
                  <input
                    type="text"
                    name="job-title"
                    placeholder="Job Title"
                    id="job-title"
                    className={`w-full px-4 py-3 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-500 transition-all ${currentTheme === "dark" ? "bg-black border-white/20 text-white placeholder-gray-500" : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"}`}
                  />
                </div>

                <div className={`form-div p-4 lg:p-6 rounded-xl lg:rounded-2xl border ${currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <label htmlFor="job-description" className={`block text-sm font-medium mb-2 ${currentTheme === "dark" ? "text-gray-300" : "text-gray-700"}`}>Job Description</label>
                  <textarea
                    rows={5}
                    name="job-description"
                    placeholder="Job Description"
                    id="job-description"
                    className={`w-full px-4 py-3 rounded-lg border outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none ${currentTheme === "dark" ? "bg-black border-white/20 text-white placeholder-gray-500" : "bg-white border-gray-300 text-gray-900 placeholder-gray-400"}`}
                  />
                </div>

                <div className={`form-div p-4 lg:p-6 rounded-xl lg:rounded-2xl border ${currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <label htmlFor="provider" className={`block text-sm font-medium mb-2 ${currentTheme === "dark" ? "text-gray-300" : "text-gray-700"}`}>Select AI Provider</label>
                  <Select value={provider} onValueChange={(value) => setProvider(value as "groq" | "gemini")}>
                    <SelectTrigger className={currentTheme === "dark" ? "bg-black border-white/20 text-white" : "bg-white border-gray-300 text-gray-900"}>
                      <SelectValue placeholder="Choose AI provider" />
                    </SelectTrigger>
                    <SelectContent className={currentTheme === "dark" ? "bg-zinc-900 border-white/20" : "bg-white border-gray-200"}>
                      <SelectItem value="groq">Groq (GPT-OSS 20B)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className={`text-xs mt-2 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`}>
                    Your resume content will be sent to the selected AI provider for analysis. See our <a href="/privacy-policy" className="underline hover:text-indigo-500">Privacy Policy</a> for details.
                  </p>
                </div>

                {errorMessage && (
                  <div className={`p-4 rounded-xl border ${currentTheme === "dark" ? "bg-red-500/10 border-red-500/30 text-red-400" : "bg-red-50 border-red-300 text-red-600"} text-center`}>
                    <p className="font-medium">{errorMessage}</p>
                    <p className="text-sm mt-1 opacity-80">Please try again or use a different PDF file.</p>
                  </div>
                )}

                <div className={`form-div p-4 lg:p-6 rounded-xl lg:rounded-2xl border ${currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"}`}>
                  <label htmlFor="uploader" className={`block text-sm font-medium mb-2 ${currentTheme === "dark" ? "text-gray-300" : "text-gray-700"}`}>Upload Resume <span className="text-red-500">*</span></label>
                  <FileUploader onFileSelect={handleFileSelect} />
                  {!file && (
                    <p className={`text-xs mt-2 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>
                      Please select a PDF file to continue
                    </p>
                  )}
                </div>

                <button
                  className={`w-full py-4 font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 ${file && !(usage && usage.credits.remaining === 0 && !usage.hasApiKey)
                    ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20"
                    : "bg-gray-400 text-gray-200 cursor-not-allowed"
                    }`}
                  type="submit"
                  disabled={!file || (usage?.credits.remaining === 0 && !usage?.hasApiKey)}
                >
                  {!file ? (
                    "Select a PDF file first"
                  ) : usage?.credits.remaining === 0 && !usage?.hasApiKey ? (
                    "No credits remaining"
                  ) : (
                    <>
                      Analyze Resume
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-white/20 rounded-full text-xs font-medium">
                        <Zap size={12} />
                        -1
                      </span>
                    </>
                  )}
                </button>
                {usage && (
                  <p className={`text-center text-xs mt-2 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                    {usage.hasApiKey
                      ? "Using your own API key — unlimited"
                      : `${usage.credits.remaining} / ${usage.credits.total} credits remaining`}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
        </div>
        <BottomBar />

      <nav className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t ${currentTheme === "dark" ? "bg-zinc-900/95 border-white/10" : "bg-white/95 border-gray-200"
        } backdrop-blur-md`}>
        <div className="flex items-center justify-around py-2 overflow-x-auto">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
              }`}
          >
            <Home size={20} />
            <span className="text-[10px] font-medium">Home</span>
          </Link>

          <Link
            href="/upload"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
              }`}
          >
            <Plus size={20} />
            <span className="text-[10px] font-medium">Upload</span>
          </Link>

          <Link
            href="/resume-builder"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
              }`}
          >
            <FileEdit size={20} />
            <span className="text-[10px] font-medium">Build</span>
          </Link>

          <Link
            href="/templates"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
              }`}
          >
            <Layout size={20} />
            <span className="text-[10px] font-medium">Templates</span>
          </Link>

          <Link
            href="/settings"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
              }`}
          >
            <Settings size={20} />
            <span className="text-[10px] font-medium">Settings</span>
          </Link>
        </div>

        <div className="h-safe-area-inset-bottom" />
      </nav>
      </div>
    </>
  );
}
