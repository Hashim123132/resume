"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import Summary from "~/components/Summary";
import { convertPdfToImage, type PdfConversionResult } from "~/lib/pdf2image";
import { generateUUID } from "~/lib/utils";
import { supabase } from "~/lib/supabaseClient";
import { useTheme } from "next-themes";
import { Wand2, Loader2 } from "lucide-react";

import BottomBar from "~/components/BottomBar";
import ResumeSkeleton from "~/components/ResumeSkeleton";
import { extractTextFromPdf } from "~/lib/pdfTextExtractor";
import { parseResumeText } from "~/lib/parseResumeText";
import { normalizeResumeState } from "~/lib/resumeState";
import { DEFAULT_FONT } from "~/templates/types";
import { showError } from "~/lib/toast";

// Type used by Summary, ATS, and Details components
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface FeedbackType extends Record<string, any> {}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

const Resume = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [imageUrl, setImageUrl] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [resumePath, setResumePath] = useState("");
  const [linkedDraftId, setLinkedDraftId] = useState<string | null>(null);
  const [jobDescription, setJobDescription] = useState("");
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);

  const [user, setUser] = useState<any>(null);

  const signedPathsRef = useRef<{ image?: string; pdf?: string }>({});

  // Signed URLs expire after 1h. Re-create them before they go stale when the
  // tab is re-focused or stays open — a page reload is not the only refresh.
  useEffect(() => {
    let lastRefresh = Date.now();
    const refreshUrls = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRefresh < 50 * 60 * 1000) return;
      lastRefresh = Date.now();
      const { image, pdf } = signedPathsRef.current;
      if (image) {
        supabase.storage.from("resumes").createSignedUrl(image, 3600)
          .then(({ data }) => data?.signedUrl && setImageUrl(data.signedUrl));
      }
      if (pdf) {
        supabase.storage.from("resumes").createSignedUrl(pdf, 3600)
          .then(({ data }) => data?.signedUrl && setResumeUrl(data.signedUrl));
      }
    };
    document.addEventListener("visibilitychange", refreshUrls);
    const id = setInterval(refreshUrls, 50 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", refreshUrls);
      clearInterval(id);
    };
  }, []);


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        router.push("/auth");
      }
    });
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (!currentUser) router.push(`auth?next=/resume/${id}`);
    };
    checkSession();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
        if (!session?.user) router.push(`auth?next=/resume/${id}`);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, [id]);

  // Load resume data
  useEffect(() => {
    const loadResume = async () => {
      if (!user || !id) return;
      setLoading(true);

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;

        const res = await fetch(`${API_URL}/.netlify/functions/getResumes`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          const text = await res.text();
          throw new Error(`API returned ${res.status}`);
        }

        const data = await res.json();
        const resume = data.resumes.find((r: any) => r.id.toString() === id);

        if (!resume) {
          router.push("/");
          return;
        }

        if (resume.image_path) {
          signedPathsRef.current.image = resume.image_path;
          const { data: imgSigned } = await supabase.storage
            .from("resumes")
            .createSignedUrl(resume.image_path, 3600);
          setImageUrl(imgSigned?.signedUrl || "");
        }

        if (resume.resume_path) {
          signedPathsRef.current.pdf = resume.resume_path;
          setResumePath(resume.resume_path);
          const { data: pdfSigned } = await supabase.storage
            .from("resumes")
            .createSignedUrl(resume.resume_path, 3600);
          setResumeUrl(pdfSigned?.signedUrl || "");
        }

        setLinkedDraftId(resume.draft_id || null);
        setJobDescription(typeof resume.job_description === "string" ? resume.job_description : "");

        let parsedFeedback = null;
        try {
          parsedFeedback =
            typeof resume.feedback === "string"
              ? JSON.parse(resume.feedback)
              : resume.feedback;
        } catch (e) {
        }


        setFeedback({
          overallScore: parsedFeedback?.overallScore ?? 0,
          ATS: parsedFeedback?.ATS ?? { score: 0, tips: [] },
          toneAndStyle: parsedFeedback?.toneAndStyle ?? { score: 0, tips: [] },
          content: parsedFeedback?.content ?? { score: 0, tips: [] },
          structure: parsedFeedback?.structure ?? { score: 0, tips: [] },
          skills: parsedFeedback?.skills ?? { score: 0, tips: [] },
          spatialAnalysis: parsedFeedback?.spatialAnalysis ?? { issues: [] },
        });

      } catch (err) {
      } finally {
        setLoading(false);
      }
    };

    loadResume();
  }, [user, id]);

  // PDF-import path: extract the analyzed PDF's text and open it in the Resume
  // Builder as a new, unsaved draft (draftId: null). Never overwrites the original
  // PDF or any existing saved draft; nothing is saved without an explicit Save click.
  const importFromPdf = async () => {
    if (isImporting) return;
    if (!resumeUrl) {
      showError("No PDF is available for this analysis to import.");
      return;
    }

    try {
      setIsImporting(true);

      // 1. Download the analyzed PDF via its signed URL
      const res = await fetch(resumeUrl);
      if (!res.ok) {
        throw new Error("Could not download the analyzed PDF.");
      }
      const blob = await res.blob();
      const file = new File([blob], "analyzed-resume.pdf", { type: "application/pdf" });

      // 2. Extract text (fails on encrypted / image-only PDFs)
      const text = await extractTextFromPdf(file);
      if (!text || text.trim().length < 50) {
        showError(
          "We couldn't extract text from this PDF. It may be a scanned or image-only file with no selectable text."
        );
        setIsImporting(false);
        return;
      }

      // 3. Parse into structured fields (best-effort, heuristic)
      const parsed = parseResumeText(text);
      const hasMeaningfulContent = !!(
        parsed.personalDetails.fullName ||
        parsed.personalDetails.email ||
        parsed.personalDetails.phone ||
        parsed.summary ||
        parsed.experiences.length ||
        parsed.education.length ||
        parsed.skills.length ||
        parsed.projects.length
      );
      if (!hasMeaningfulContent) {
        showError(
          "We couldn't find any resume content in this PDF. Try a text-based PDF export."
        );
        setIsImporting(false);
        return;
      }

      const importedState = normalizeResumeState({
        personalDetails: {
          fullName: parsed.personalDetails.fullName || "",
          jobTitle: parsed.personalDetails.jobTitle || "",
          email: parsed.personalDetails.email || "",
          phone: parsed.personalDetails.phone || "",
          location: parsed.personalDetails.location || "",
          socials: parsed.personalDetails.socials || [],
        },
        summary: parsed.summary || "",
        experiences: parsed.experiences,
        education: parsed.education,
        skills: parsed.skills,
        projects: parsed.projects,
        certifications: parsed.certifications || [],
        font: DEFAULT_FONT,
      } as any) as any;

      // 4. Hand off to the Resume Builder via the existing navigation-state pattern.
      //    draftId: null => Save inserts a brand-new draft (never updates another one).
      (window as any).__RESUME_NAV_STATE__ = {
        draftData: importedState,
        draftId: null,
        templateId: "jake",
        atsImport: {
          resumeId: id,
          importedAt: new Date().toISOString(),
          sourcePath: resumePath || null,
          source: "pdf",
          jobDescription: jobDescription || null,
          overallScore: feedback?.overallScore ?? null,
          sectionsFound: {
            summary: !!parsed.summary,
            experiences: parsed.experiences.length,
            education: parsed.education.length,
            skills: parsed.skills.length,
            projects: parsed.projects.length,
            certifications: parsed.certifications?.length ?? 0,
          },
          atsFeedback: {
            overallScore: feedback?.overallScore ?? null,
            ATS: feedback?.ATS ?? null,
            toneAndStyle: feedback?.toneAndStyle ?? null,
            content: feedback?.content ?? null,
            structure: feedback?.structure ?? null,
            skills: feedback?.skills ?? null,
          },
        },
      };
      router.push("/resume-builder");
    } catch (err: any) {
      showError(`Failed to prepare the import: ${err?.message || "Unknown error"}`);
      setIsImporting(false);
    }
  };

  // Improve: prefer the exact builder draft this analysis was linked to (draft_id).
  // If the draft is missing (deleted / not owned), fall back to PDF import after
  // an explicit confirmation — never silently substitute another draft.
  const handleImprove = async () => {
    if (isImporting) return;

    if (linkedDraftId && user) {
      try {
        setIsImporting(true);
        const { data: draft } = await supabase
          .from("resume_drafts")
          .select("*")
          .eq("id", linkedDraftId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (draft?.resume_data) {
          // Same handoff pattern as the dashboard's "edit draft": draftId is
          // passed through, so an explicit Save updates this linked draft.
          (window as any).__RESUME_NAV_STATE__ = {
            draftData: normalizeResumeState(draft.resume_data),
            draftId: draft.id,
            templateId: draft.template_id || "jake",
            atsImport: {
              resumeId: id,
              importedAt: new Date().toISOString(),
              sourcePath: resumePath || null,
              source: "draft",
              templateId: draft.template_id || "jake",
              jobDescription: jobDescription || null,
              overallScore: feedback?.overallScore ?? null,
              atsFeedback: {
                overallScore: feedback?.overallScore ?? null,
                ATS: feedback?.ATS ?? null,
                toneAndStyle: feedback?.toneAndStyle ?? null,
                content: feedback?.content ?? null,
                structure: feedback?.structure ?? null,
                skills: feedback?.skills ?? null,
              },
            },
          };
          router.push("/resume-builder");
          return;
        }
      } catch (_) {
        // fall through to the PDF-import confirmation
      }

      setIsImporting(false);
      const usePdf = confirm(
        "The original builder draft is no longer available. Import the analyzed PDF into the builder instead?"
      );
      if (!usePdf) return;
    }

    await importFromPdf();
  };

  if (!user || loading) return <ResumeSkeleton />;

  return (
    <main className={`transition-colors duration-500 ${currentTheme === "dark" ? "bg-black text-gray-200" : "bg-white text-gray-800"} !pt-0`}>
      <nav className="resume-nav">
        <Link href="/dashboard" className="back-button">
          <img src="/icons/back.svg" alt="back" className={`w-2.5 h-2.5 ${currentTheme === "dark" ? "invert" : ""}`} />
          <span className={`text-sm font-semibold ${currentTheme === "dark" ? "text-white border-none" : "text-gray-800"}`}>
            Back to Dashboard
          </span>
        </Link>
      </nav>

      <div className="flex flex-row w-full max-lg:flex-col-reverse">
        <section className="feedback-section bg-cover h-[100vh] sticky top-0 items-center justify-center bg-grid-pattern">
          {resumeUrl && (
            <div className="relative animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-2xl:h-fit w-fit group/image">
              {imageUrl ? (
                <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                  <img src={imageUrl} className="w-full h-full object-contain rounded-2xl" title="resume preview" />
                </a>
              ) : (
                <>
                  <iframe
                    src={resumeUrl}
                    title="resume preview"
                    className="w-[min(90vw,600px)] h-[80vh] border-0 rounded-2xl bg-white pointer-events-none"
                  />
                  <a
                    href={resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open original PDF"
                    className="absolute inset-0 cursor-pointer"
                  />
                </>
              )}

              {imageUrl && feedback?.spatialAnalysis?.issues?.map((issue: any, idx: number) => {
                const [ymin, xmin, ymax, xmax] = issue.coordinates || [0, 0, 0, 0];
                return (
                  <div
                    key={idx}
                    className="absolute border-2 border-red-500 bg-red-500/20 hover:bg-red-500/40 transition-colors duration-200 group/overlay cursor-help"
                    style={{
                      top: `${ymin / 10}%`,
                      left: `${xmin / 10}%`,
                      height: `${(ymax - ymin) / 10}%`,
                      width: `${(xmax - xmin) / 10}%`,
                    }}
                  >
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-48 p-2 bg-black/80 text-white text-xs rounded opacity-0 group-hover/overlay:opacity-100 transition-opacity pointer-events-none z-50">
                      <p className="font-bold">{issue.type === "good" ? "✅ Good" : "⚠️ Improvement"}</p>
                      <p>{issue.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="feedback-section">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
            <div className="flex flex-wrap items-center gap-3">
              {linkedDraftId && (
                <button
                  onClick={importFromPdf}
                  disabled={isImporting || !resumeUrl}
                  className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl font-bold text-sm transition-all border ${
                    isImporting || !resumeUrl
                      ? "border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed"
                      : currentTheme === "dark"
                        ? "border-white/20 bg-white/5 text-gray-300 hover:bg-white/10"
                        : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                  title="Skip the linked draft and import the analyzed PDF as a new draft instead"
                >
                  Import analyzed PDF instead
                </button>
              )}
              <button
                onClick={handleImprove}
                disabled={isImporting || !resumeUrl}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all shadow-lg ${
                  isImporting || !resumeUrl
                    ? "bg-gray-300 text-gray-500 cursor-not-allowed shadow-none"
                    : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20"
                }`}
                title={
                  !resumeUrl
                    ? "No PDF available for this analysis"
                    : linkedDraftId
                      ? "Open the linked draft in the Resume Builder"
                      : "Open this resume in the Resume Builder to improve it"
                }
              >
                {isImporting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Preparing import...
                  </>
                ) : (
                  <>
                    <Wand2 size={16} />
                    Improve in Builder
                  </>
                )}
              </button>
            </div>
          </div>
          {isImporting && (
            <p className="!text-gray-600 text-sm mb-4">
              Preparing your resume for the Resume Builder...
            </p>
          )}

          {feedback ? (
            <div className="flex flex-col gap-6 animate-in fade-in duration-1000">
              <Summary feedback={feedback} />
              <ATS score={feedback.ATS?.score ?? 0} suggestions={feedback.ATS?.tips ?? []} />
              <Details feedback={feedback} />
            </div>
          ) : (
            <div className="flex justify-center">
              <img
                src="/images/resume-scan-2.gif"
                alt="loading"
                className="w-64 h-64 object-contain"
              />
            </div>
          )}
        </section>
      </div>

    <BottomBar />
    </main>
  );
};
export default Resume;
