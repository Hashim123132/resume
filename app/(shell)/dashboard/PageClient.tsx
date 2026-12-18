"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabaseClient";
import ResumeList from "~/components/ResumeList";
import { useTheme } from "next-themes";
import {
  Upload,
  Trash2,
  Plus,
  FileEdit,
  Clock,
  ChevronRight,
  Home,
  Settings,
  Layout,
  FileText
} from "lucide-react";
import { showSuccess, showError } from "~/lib/toast";
import ScoreCircle from "~/components/ScoreCircle";
import BottomBar from "~/components/BottomBar";
import DashboardSkeleton from "~/components/DashboardSkeleton";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Resume {
  id: string;
  company_name?: string;
  job_title?: string;
  feedback?: any;
  resumeUrl?: string;
  previewIsPdf?: boolean;
  provider?: string;
  image_path?: string;
  resume_path?: string;
}

interface Draft {
  id: string;
  resume_data: any;
  latex_code: string;
  template_id: string;
  updated_at: string;
  created_at: string;
}

// Prefer image preview; fall back to the PDF.
async function attachSignedUrls(list: Resume[]): Promise<Resume[]> {
  return Promise.all(
    list.map(async (r) => {
      if (r.image_path) {
        const { data: urlData, error } = await supabase.storage
          .from("resumes")
          .createSignedUrl(r.image_path, 3600);
        if (!error && urlData?.signedUrl) {
          return { ...r, resumeUrl: urlData.signedUrl, previewIsPdf: false };
        }
      }
      if (r.resume_path) {
        const { data: urlData, error } = await supabase.storage
          .from("resumes")
          .createSignedUrl(r.resume_path, 3600);
        if (!error && urlData?.signedUrl) {
          return { ...r, resumeUrl: urlData.signedUrl, previewIsPdf: true };
        }
      }
      return r;
    })
  );
}

export default function Dashboard() {
  const router = useRouter();
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/auth");
      }
    });
  }, [router]);

  const [user, setUser] = useState<any>(null);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loadingResumes, setLoadingResumes] = useState(false);
  const [loadingDrafts, setLoadingDrafts] = useState(false);
  const [showAllDrafts, setShowAllDrafts] = useState(false);
  const [resumesWithUrl, setResumesWithUrl] = useState<Resume[]>([]);

  // Check session on load
  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (!currentUser) router.push("/auth?next=/dashboard");
    };

    checkSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) router.push("/auth?next=/dashboard");
    });

    return () => listener.subscription.unsubscribe();
  }, [router]);

  // Load resumes
  useEffect(() => {
    if (!user) return;

    const loadResumes = async () => {
      setLoadingResumes(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const fetchUrl = `${API_URL}/.netlify/functions/getResumes`;
        const res = await fetch(fetchUrl, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          throw new Error(`API returned ${res.status}`);
        }

        const data = await res.json();
        const resumesData = (data.resumes || []).map((r: any) => ({
          ...r,
          feedback: r.feedback ? JSON.parse(r.feedback) : null,
        }));

        setResumes(resumesData);

        setResumesWithUrl(await attachSignedUrls(resumesData));
      } catch (err) {
        showError("Failed to load resumes. Please try refreshing the page.");
      } finally {
        setLoadingResumes(false);
      }
    };

    loadResumes();
  }, [user]);

  // Signed URLs expire after 1h; refresh them before they go stale while the
  // dashboard stays open (a long-lived tab must not require a reload).
  useEffect(() => {
    if (!resumes.length) return;
    const id = setInterval(() => {
      attachSignedUrls(resumes).then(setResumesWithUrl).catch(() => {});
    }, 50 * 60 * 1000);
    return () => clearInterval(id);
  }, [resumes]);

  // Load drafts from Supabase
  useEffect(() => {
    if (!user) return;

    const loadDrafts = async () => {
      setLoadingDrafts(true);
      try {
        const { data, error } = await supabase
          .from("resume_drafts")
          .select("*")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false });

        if (error) {
          return;
        }

        setDrafts(data || []);
      } finally {
        setLoadingDrafts(false);
      }
    };

    loadDrafts();
  }, [user]);

  const handleEditDraft = (draft: Draft) => {
    if (typeof window !== 'undefined') {
      (window as any).__RESUME_NAV_STATE__ = {
        draftData: draft.resume_data,
        draftId: draft.id,
        templateId: draft.template_id,
      };
    }
    router.push("/resume-builder");
  };

  const handleDeleteDraft = async (e: React.MouseEvent, draftId: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this draft? This action cannot be undone.")) {
      return;
    }
    try {
      const { error } = await supabase
        .from("resume_drafts")
        .delete()
        .eq("id", draftId);
      if (error) throw error;
      setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      showSuccess("Draft deleted successfully");
    } catch (err) {
      showError("Failed to delete draft");
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatRelativeTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60));

    if (diffInHours < 1) return "Just now";
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return "Yesterday";
    return formatDate(dateString);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
    } catch (err) {
      // Handle logout error silently
    }
  };

  const handleDeleteAll = async () => {
    if (!confirm("Are you sure you want to delete ALL resumes? This action cannot be undone.")) return;

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      await fetch("/.netlify/functions/deleteAllResumes", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      setResumes([]);
      showSuccess("All resumes deleted successfully!");
    } catch (err) {
      showError("Failed to delete all resumes.");
    }
  };

  const handleDeleteResume = async (id: string) => {
    if (!confirm("Are you sure you want to delete this resume?")) return;

    try {
      const { data: resume, error: fetchError } = await supabase
        .from("resumes")
        .select("resume_path, image_path")
        .eq("id", id)
        .single();

      if (fetchError) throw fetchError;

      const storagePaths: string[] = [];
      if (resume?.resume_path) storagePaths.push(resume.resume_path);
      if (resume?.image_path) storagePaths.push(resume.image_path);

      if (storagePaths.length > 0) {
        await supabase.storage.from("resumes").remove(storagePaths);
      }

      const { error } = await supabase.from("resumes").delete().eq("id", id);
      if (error) throw error;

      setResumes(prev => prev.filter(r => r.id !== id));
      setResumesWithUrl(prev => prev.filter(r => r.id !== id));
      showSuccess("Resume deleted successfully!");
    } catch (err) {
      showError("Failed to delete resume.");
    }
  };

  const displayedDrafts = showAllDrafts ? drafts : drafts.slice(0, 2);

  if (!user) return <DashboardSkeleton />;

  return (
    <>
      <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden selection:bg-indigo-500 selection:text-white ${currentTheme === "dark" ? "bg-black text-slate-100" : "bg-gray-50 text-gray-900"}`}>
          <div className="flex-grow overflow-y-auto custom-scrollbar">
            {/* Grid Pattern */}
            <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none"></div>

          {/* Content Area */}
          <div className="px-4 lg:px-8 pb-24 lg:pb-12 relative z-10 w-full max-w-7xl mx-auto">
            {/* Desktop Header Section */}
            <div className="hidden lg:block mb-16 text-center animate-in fade-in slide-in-from-top-4 duration-700">
            <h1 className={`text-5xl font-black tracking-tight mb-4 leading-tight ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
              Check Your Cv & Resume <span className={currentTheme === "dark" ? "text-white" : "text-gray-900"}>Scores</span>
            </h1>
            <p className={`max-w-xl mx-auto mb-10 text-lg font-medium opacity-80 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
              Analyze your submissions with Ai Feedback
            </p>

            {resumes.length > 0 && (
              <div className="flex justify-center">
                <button
                  onClick={handleDeleteAll}
                  className="px-8 py-2.5 bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-bold rounded-lg transition-all uppercase tracking-widest shadow-lg shadow-red-600/20 active:scale-95 flex items-center gap-2"
                >
                  <Trash2 size={14} />
                  Delete All Resumes
                </button>
              </div>
            )}
          </div>

          <div className="max-w-7xl mx-auto">
            {/* MOBILE LAYOUT: Drafts First */}
            <div className="lg:hidden">
              {/* Drafts Section */}
              {(drafts.length > 0 || loadingDrafts) && (
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className={`text-lg font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                      Drafts in Progress
                    </h2>
                    {drafts.length > 2 && (
                      <button
                        onClick={() => setShowAllDrafts(!showAllDrafts)}
                        className="text-sm font-medium text-indigo-500 hover:text-indigo-600 transition-colors"
                      >
                        {showAllDrafts ? "Show Less" : "View All"}
                      </button>
                    )}
                  </div>

                  {loadingDrafts ? (
                    <div className="flex items-center gap-3 overflow-x-auto pb-2">
                      {[1, 2].map((i) => (
                        <div key={i} className={`flex-shrink-0 w-64 h-24 rounded-xl animate-pulse ${currentTheme === "dark" ? "bg-white/5" : "bg-gray-200"}`} />
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {displayedDrafts.map((draft) => {
                        const fullName = draft.resume_data?.personalDetails?.fullName || "Untitled Resume";
                        const jobTitle = draft.resume_data?.personalDetails?.jobTitle || "";

                        return (
                          <div
                            key={draft.id}
                            onClick={() => handleEditDraft(draft)}
                            className={`group relative p-4 rounded-2xl border cursor-pointer transition-all duration-300 active:scale-[0.98] ${currentTheme === "dark"
                              ? "bg-white/5 border-white/10"
                              : "bg-white border-gray-200"
                              }`}
                          >
                            <div className="flex items-center gap-4">
                              <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${currentTheme === "dark" ? "bg-indigo-500/20" : "bg-indigo-100"
                                }`}>
                                <FileEdit size={20} className="text-indigo-500" />
                              </div>
                              <div className="flex-grow min-w-0">
                                <h3 className={`font-bold text-base truncate ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                  {fullName}
                                </h3>
                                {jobTitle && (
                                  <p className={`text-sm truncate ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                                    {jobTitle}
                                  </p>
                                )}
                                <div className={`flex items-center gap-1 text-xs mt-1 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`}>
                                  <Clock size={10} />
                                  <span>{formatRelativeTime(draft.updated_at)}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => handleDeleteDraft(e, draft.id)}
                                  className={`p-2 rounded-lg transition-colors ${currentTheme === "dark" ? "hover:bg-red-500/20 text-slate-400 hover:text-red-400" : "hover:bg-red-50 text-gray-400 hover:text-red-500"}`}
                                  title="Delete draft"
                                >
                                  <Trash2 size={18} />
                                </button>
                                <ChevronRight size={18} className={`flex-shrink-0 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* AI Analyzed Resumes Section */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className={`text-lg font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                    AI Analyzed Resumes
                  </h2>
                  <button className="p-1.5 rounded-lg bg-gray-200 dark:bg-white/10">
                    <span className="sr-only">Filter</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                    </svg>
                  </button>
                </div>

                {loadingResumes ? (
                  <div className="flex flex-col items-center justify-center py-12">
                    <img src="/images/resume-scan-2.gif" className="w-32 mb-4 rounded-2xl" alt="Loading" />
                    <p className="text-indigo-500 font-medium animate-pulse text-sm">Fetching your analytics...</p>
                  </div>
                ) : resumesWithUrl.length === 0 ? (
                  <div className={`rounded-2xl p-6 text-center border-dashed border-2 ${currentTheme === "dark" ? "border-white/10 bg-white/2" : "border-gray-300 bg-white"}`}>
                    <div className="w-16 h-16 bg-indigo-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-500">
                      <Upload size={28} />
                    </div>
                    <h3 className={`text-lg font-bold mb-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>No resumes yet</h3>
                    <p className={`mb-4 text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                      Upload your first resume to see AI analysis
                    </p>
                    <Link
                      href="/upload"
                      className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all text-sm"
                    >
                      <Plus size={16} />
                      Analyze Resume
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {resumesWithUrl.map((resume) => {

                      return (
                        <Link
                          key={resume.id}
                          href={`/resume/${resume.id}`}
                          className={`group relative rounded-2xl overflow-hidden border transition-all duration-300 active:scale-[0.98] ${currentTheme === "dark"
                            ? "bg-white/5 border-white/10"
                            : "bg-white border-gray-200"
                            }`}
                        >
                          {/* Score Circle - Top Right */}
                          <div className="absolute top-3 right-3 z-10 scale-75 origin-top-right">
                            <ScoreCircle score={resume.feedback?.overallScore ?? 0} />
                          </div>

                          {/* Resume Preview */}
                          <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                            {resume.resumeUrl ? (
                              <>
                                {resume.previewIsPdf ? (
                                  <iframe
                                    src={resume.resumeUrl}
                                    title="Resume preview"
                                    className="w-full h-full border-0 opacity-70 pointer-events-none"
                                  />
                                ) : (
                                  <img
                                    src={resume.resumeUrl}
                                    alt="Preview"
                                    className="w-full h-full object-cover object-top opacity-70"
                                  />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                              </>
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <span className="text-slate-600 font-bold uppercase tracking-widest text-xs">No Preview</span>
                              </div>
                            )}
                          </div>

                          {/* Card Info */}
                          <div className="p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-grow">
                                {resume.company_name ? (
                                  <h3 className={`font-bold text-base truncate ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                    {resume.company_name}
                                  </h3>
                                ) : (
                                  <h3 className={`font-bold text-base ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>Resume</h3>
                                )}
                                {resume.job_title && (
                                  <p className={`text-sm truncate ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                                    {resume.job_title}
                                  </p>
                                )}
                              </div>
                            </div>

                            <button className="mt-3 w-full py-2.5 bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 text-gray-900 dark:text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2">
                              View Feedback
                            </button>
                          </div>

                          {/* Delete Button */}
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleDeleteResume(resume.id);
                            }}
                            className="absolute top-3 left-3 p-2 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-all hover:bg-red-500"
                          >
                            <Trash2 size={14} />
                          </button>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* DESKTOP LAYOUT: Original structure */}
            <div className="hidden lg:block">
              {/* Analyzed Resumes Section */}
              <div className="mb-12">
                <div className="flex items-center justify-between mb-6">
                  <h2 className={`text-2xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>Analyzed Resumes</h2>
                  <Link
                    href="/upload"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-lg transition-all shadow-lg shadow-indigo-600/20"
                  >
                    <Plus size={16} />
                    Analyze New
                  </Link>
                </div>

                {loadingResumes ? (
                  <div className="flex flex-col items-center justify-center py-20">
                    <img src="/images/resume-scan-2.gif" className="w-48 mb-4 rounded-3xl" alt="Loading" />
                    <p className="text-indigo-500 font-medium animate-pulse">Fetching your analytics...</p>
                  </div>
                ) : resumes.length === 0 ? (
                  <div className={`rounded-[2.5rem] p-12 text-center border-dashed border-2 ${currentTheme === "dark" ? "glass-card border-white/10 bg-white/2" : "border-gray-300 bg-white"}`}>
                    <div className="w-20 h-20 bg-indigo-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6 text-indigo-500 shadow-xl shadow-indigo-500/5">
                      <Plus size={40} />
                    </div>
                    <h3 className={`text-2xl font-bold mb-2 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>No resumes analyzed yet</h3>
                    <p className={`mb-8 max-w-sm mx-auto ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                      Upload your first resume to see the AI magic happen. We'll score it and give you ATS-optimized feedback.
                    </p>
                    <Link
                      href="/upload"
                      className="inline-flex items-center gap-2 px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl transition-all shadow-xl shadow-indigo-600/20"
                    >
                      <Upload size={20} />
                      Start Your First Analysis
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
                    <ResumeList resumes={resumes} />
                  </div>
                )}
              </div>

              {/* Drafts Section */}
              {(drafts.length > 0 || loadingDrafts) && (
                <div className="mb-12">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className={`text-2xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>Resume Drafts</h2>
                    <Link
                      href="/resume-builder"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg transition-all shadow-lg shadow-emerald-600/20"
                    >
                      <FileEdit size={16} />
                      Create New Draft
                    </Link>
                  </div>

                  {loadingDrafts ? (
                    <div className="flex flex-col items-center justify-center py-12">
                      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                      <p className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>Loading drafts...</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {drafts.map((draft) => {
                        const fullName = draft.resume_data?.personalDetails?.fullName || "Untitled Resume";
                        const jobTitle = draft.resume_data?.personalDetails?.jobTitle || "";
                        const templateName = draft.template_id?.charAt(0).toUpperCase() + draft.template_id?.slice(1) || "Default";

                        return (
                          <div
                            key={draft.id}
                            onClick={() => handleEditDraft(draft)}
                            className={`group relative p-6 rounded-2xl border cursor-pointer transition-all duration-300 hover:scale-[1.02] hover:shadow-xl ${currentTheme === "dark"
                              ? "bg-white/5 border-white/10 hover:border-indigo-500/50 hover:bg-white/10"
                              : "bg-white border-gray-200 hover:border-indigo-500/50 hover:shadow-lg"
                              }`}
                          >
                            <div className="flex items-start justify-between mb-4">
                              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${currentTheme === "dark" ? "bg-indigo-500/20" : "bg-indigo-100"
                                }`}>
                                <FileEdit size={24} className="text-indigo-500" />
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(e) => handleDeleteDraft(e, draft.id)}
                                  className={`p-2 rounded-lg transition-colors ${currentTheme === "dark" ? "hover:bg-red-500/20 text-slate-400 hover:text-red-400" : "hover:bg-red-50 text-gray-400 hover:text-red-500"}`}
                                  title="Delete draft"
                                >
                                  <Trash2 size={18} />
                                </button>
                                <div className={`flex items-center gap-1 text-xs ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"}`}>
                                  <Clock size={12} />
                                  <span>{formatDate(draft.updated_at)}</span>
                                </div>
                              </div>
                            </div>

                            <h3 className={`font-bold text-lg mb-1 truncate ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                              {fullName}
                            </h3>
                            {jobTitle && (
                              <p className={`text-sm mb-3 truncate ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                                {jobTitle}
                              </p>
                            )}

                            <div className="flex items-center justify-between mt-4 pt-4 border-t border-dashed border-gray-300 dark:border-white/10">
                              <span className={`text-xs font-medium px-2 py-1 rounded-full ${currentTheme === "dark" ? "bg-white/10 text-slate-300" : "bg-gray-100 text-gray-600"
                                }`}>
                                {templateName} Template
                              </span>
                              <ChevronRight size={16} className={`transition-transform group-hover:translate-x-1 ${currentTheme === "dark" ? "text-slate-500" : "text-gray-400"
                                }`} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
        <BottomBar />
        <nav className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t ${currentTheme === "dark" ? "bg-zinc-900/95 border-white/10" : "bg-white/95 border-gray-200"
        } backdrop-blur-md`}>
        <div className="flex items-center justify-around py-2 overflow-x-auto">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
              }`}
          >
            <Home size={20} />
            <span className="text-[10px] font-medium">Home</span>
          </Link>

          <Link
            href="/upload"
            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
              }`}
          >
            <Upload size={20} />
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

        {/* Safe area padding for iOS */}
        <div className="h-safe-area-inset-bottom" />
      </nav>
      </div>
  </>
  );
}
