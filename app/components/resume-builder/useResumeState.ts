import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import { extractTextFromPdf } from "~/lib/pdfTextExtractor";
import { parseResumeText } from "~/lib/parseResumeText";
import { TEMPLATES } from "~/templates";
import { defaultJakeResumeData } from "~/templates/jake";
import { defaultAlineResumeData } from "~/templates/aline";
import { defaultYuanResumeData } from "~/templates/yuan";
import type { ResumeState, TemplateStrategy } from "~/templates/types";
import { DEFAULT_FONT } from "~/templates/types";
import { normalizeResumeState } from "~/lib/resumeState";
import {
    clearGuestResumeSnapshot,
    readGuestResumeSnapshot,
    writeGuestResumeSnapshot,
} from "~/lib/resumeBuilderSnapshot";
import { showSuccess, showError, showInfo } from "~/lib/toast";
import { printElementAsPdf } from "~/lib/printPdf";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

function resolveTemplate(templateId: string | null) {
    // 1. Explicitly passed template ID
    if (templateId && TEMPLATES[templateId]) {
        return TEMPLATES[templateId];
    }

    // 2. Fallback: Parse gallery IDs to strategy IDs
    if (templateId) {
        if (templateId.includes("jake") || templateId.includes("modern-corporate")) return TEMPLATES.jake;
        if (templateId.includes("aline") || templateId.includes("academic-standard")) return TEMPLATES.aline;
        if (templateId.includes("yuan")) return TEMPLATES.yuan;
    }

    // 3. Default: Jake
    return TEMPLATES.jake;
}

export function useResumeState() {
    const router = useRouter();
    // Snapshot navigation state once (dashboard draft reopen, ATS Improve import, template gallery)
    // so re-renders stay stable, then clear the window global on mount so later
    // /resume-builder visits don't silently re-initialize from stale data.
    const [navSnapshot] = useState(() => {
        if (typeof window === 'undefined') {
            return { draftData: null as any, draftId: null as string | null, templateId: null as string | null, atsImport: null as any };
        }
        const globalNav = (window as any).__RESUME_NAV_STATE__;
        const historyNav = (window.history?.state ?? {}) as any;
        return {
            draftData: globalNav?.draftData ?? historyNav?.draftData ?? null,
            draftId: globalNav?.draftId ?? historyNav?.draftId ?? null,
            templateId: globalNav?.templateId ?? historyNav?.templateId ?? null,
            atsImport: globalNav?.atsImport ?? historyNav?.atsImport ?? null,
        };
    });
    const draftDataFromNav = navSnapshot.draftData;
    const draftIdFromNav = navSnapshot.draftId;
    const templateIdFromNav = navSnapshot.templateId;

    // Guest resume state is backed up in sessionStorage so it survives the
    // trip through /auth. An explicit navigation payload (dashboard draft,
    // template gallery, ATS import) always wins over the temporary snapshot.
    const [pendingGuestSnapshot] = useState(() => readGuestResumeSnapshot());
    const hasNavPayload = !!(
        draftDataFromNav ||
        draftIdFromNav ||
        templateIdFromNav ||
        navSnapshot.atsImport
    );
    const shouldRestoreGuestSnapshot = !!pendingGuestSnapshot && !hasNavPayload;

    useEffect(() => {
        if (typeof window !== 'undefined' && (window as any).__RESUME_NAV_STATE__) {
            delete (window as any).__RESUME_NAV_STATE__;
        }
    }, []);

    const [user, setUser] = useState<any>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const isExtractingRef = useRef(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [draftId, setDraftId] = useState<string | null>(draftIdFromNav || null);
    const [templateId, setTemplateId] = useState<string | null>(templateIdFromNav);
    const [atsImport, setAtsImport] = useState<any>(navSnapshot.atsImport ?? null);

    const [resumeState, setResumeState] = useState<ResumeState>((draftDataFromNav && normalizeResumeState(draftDataFromNav)) || {
        personalDetails: {
            fullName: "John Doe",
            jobTitle: "Senior Product Designer",
            email: "john.doe@example.com",
            phone: "+1 (555) 000-0000",
            location: "New York, NY",
            socials: []
        },
        summary: "Dynamic and detail-oriented Senior Product Designer with 8+ years of experience in creating user-centric digital experiences. Proven track record of leading design systems and improving product engagement metrics.",
        experiences: [
            {
                company: "TechVision Global",
                title: "Lead Product Designer",
                startDate: "Jan 2021",
                endDate: "Present",
                description: "Led the design system team to implement a scalable UI kit across 4 major products, increasing designer-to-developer handoff speed by 40%."
            }
        ],
        education: [
            {
                school: "University of Tech",
                degree: "B.S. in Computer Science",
                startDate: "2015",
                endDate: "2019",
                description: ""
            }
        ],
        projects: [],
        skills: ["User Interface Design", "Figma Mastery", "Design Systems", "React Components"],
        font: DEFAULT_FONT,
    });

    const [sectionOrder, setSectionOrder] = useState<string[]>(draftDataFromNav?.sectionOrder || ['summary', 'experience', 'education', 'projects', 'skills']);

    // Tracks builder content the user extracted or edited before authentication
    // finished hydrating. The saved-draft loader must never replace this work.
    // A restorable guest snapshot counts as unsaved work from the first render.
    const hasUnsavedResumeRef = useRef(shouldRestoreGuestSnapshot);

    // A restored snapshot stays pending until the signed-in user successfully
    // saves it to their account. Only then may the temporary copy be cleared.
    const restoredSnapshotPendingSaveRef = useRef(false);
    const [snapshotRestoreComplete, setSnapshotRestoreComplete] = useState(!shouldRestoreGuestSnapshot);
    const snapshotRestoreCompleteRef = useRef(!shouldRestoreGuestSnapshot);
    const restoreAttemptedRef = useRef(false);
    const skipNextTemplateSyncRef = useRef(false);
    const userRef = useRef<any>(null);

    // Only user-driven updates mark the builder dirty; internal loading and
    // template defaults use the raw setters above.
    const setResumeStateDirty: React.Dispatch<React.SetStateAction<ResumeState>> = useCallback(
        (action: React.SetStateAction<ResumeState>) => {
            hasUnsavedResumeRef.current = true;
            setResumeState(action);
        },
        []
    );

    const setSectionOrderDirty: React.Dispatch<React.SetStateAction<string[]>> = useCallback(
        (action: React.SetStateAction<string[]>) => {
            hasUnsavedResumeRef.current = true;
            setSectionOrder(action);
        },
        []
    );

    const activeTemplate = useMemo(() => resolveTemplate(templateId), [templateId]);

    // Latest values used by the synchronous flush paths (page hide, navigation
    // away, tab close) so the debounce cannot lose the final edit.
    const latestSnapshotDataRef = useRef({
        resumeState,
        sectionOrder,
        templateId: activeTemplate.id,
        draftId,
    });

    useEffect(() => {
        latestSnapshotDataRef.current = {
            resumeState,
            sectionOrder,
            templateId: activeTemplate.id,
            draftId,
        };
    }, [resumeState, sectionOrder, activeTemplate.id, draftId]);

    useEffect(() => {
        userRef.current = user;
    }, [user]);

    const persistGuestSnapshotNow = useCallback(() => {
        if (typeof window === "undefined") return;
        if (!snapshotRestoreCompleteRef.current) return;
        if (!hasUnsavedResumeRef.current) return;
        if (userRef.current && !restoredSnapshotPendingSaveRef.current) return;

        const latest = latestSnapshotDataRef.current;
        writeGuestResumeSnapshot({
            resumeState: normalizeResumeState(latest.resumeState) || latest.resumeState,
            sectionOrder: latest.sectionOrder,
            templateId: latest.templateId,
            draftId: latest.draftId,
        });
    }, []);

    // Called after the in-builder authentication modal reports success. The
    // builder never unmounted, so the guest's resume is still in memory. If it
    // contains unsaved work, treat its snapshot as awaiting an explicit cloud
    // save: the debounce keeps updating it, and the saved-draft loader must not
    // replace it until the user saves or deletes.
    const syncAfterAuthentication = useCallback(async () => {
        // Mark and persist synchronously so the builder can never drift back
        // toward template defaults or draft hydration after authentication.
        if (typeof window !== "undefined") {
            if (!restoredSnapshotPendingSaveRef.current && hasUnsavedResumeRef.current) {
                restoredSnapshotPendingSaveRef.current = true;
            }
            persistGuestSnapshotNow();
        }

        const { data } = await supabase.auth.getSession();
        setUser(data.session?.user ?? null);
    }, [persistGuestSnapshotNow]);

    // Flush immediately when the tab is hidden/closed or the builder unmounts
    // for client-side navigation (for example, the trip to /auth).
    useEffect(() => {
        const handlePageHide = () => persistGuestSnapshotNow();
        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") persistGuestSnapshotNow();
        };

        window.addEventListener("pagehide", handlePageHide);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            persistGuestSnapshotNow();
        };
    }, [persistGuestSnapshotNow]);

    // Load saved draft on mount (skip if draft loaded from navigation)
    useEffect(() => {
        // Skip draft loading if we're explicitly starting with a template from the gallery
        // OR if we already have data from navigation
        if (draftDataFromNav) return;

        const loadDraft = async () => {
            try {
                // Authentication hydration (logged-out -> logged-in) re-runs this
                // effect. Never replace resume content the user extracted or
                // edited in the meantime; keep its draftId (null for fresh PDFs)
                // so saving cannot update an unrelated draft.
                if (hasUnsavedResumeRef.current) return;

                // For logged-out users, load from localStorage
                if (!user) {
                    const localData = localStorage.getItem('resume_draft');
                    if (localData) {
                        const parsed = JSON.parse(localData);
                        setResumeState(normalizeResumeState(parsed.resumeState) || parsed.resumeState);
                        setSectionOrder(parsed.sectionOrder || ['summary', 'experience', 'education', 'projects', 'skills']);
                        showInfo("Loaded your saved resume from browser storage.");
                    }
                    return;
                }

                // For logged-in users, load from Supabase
                const { data, error } = await supabase
                    .from("resume_drafts")
                    .select("*")
                    .eq("user_id", user.id)
                    .order("updated_at", { ascending: false })
                    .limit(1)
                    .single();

                if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
                    return;
                }

                // Re-check after the async fetch: the user may have extracted or
                // edited a resume while the request was in flight.
                if (hasUnsavedResumeRef.current) return;

                if (data) {
                    setDraftId(data.id);
                    if (data.resume_data) {
                        setResumeState(normalizeResumeState(data.resume_data) || data.resume_data);
                    }
                    if (data.section_order) {
                        setSectionOrder(data.section_order);
                    }
                }
            } catch (err) {
            }
        };

        loadDraft();
    }, [user]);

    // Update sectionOrder when template changes
    useEffect(() => {
        if (activeTemplate) {
            if (skipNextTemplateSyncRef.current) {
                skipNextTemplateSyncRef.current = false;
                return;
            }
            const supportedSections = activeTemplate.config.sections.filter(s => s !== 'personal');
            setSectionOrder(_prev => {
                // Use the template's section order as canonical ordering
                return [...supportedSections];
            });
        }
    }, [activeTemplate.id]);

    // Restore a guest snapshot once on mount. This runs after the template
    // section-order sync so the snapshot's saved order is preserved.
    useEffect(() => {
        if (restoreAttemptedRef.current) return;
        restoreAttemptedRef.current = true;

        if (!pendingGuestSnapshot || !shouldRestoreGuestSnapshot) {
            snapshotRestoreCompleteRef.current = true;
            setSnapshotRestoreComplete(true);
            return;
        }

        const snapshot = pendingGuestSnapshot;
        const nextTemplate = resolveTemplate(snapshot.templateId);
        if (nextTemplate.id !== activeTemplate.id) {
            // The restored template change would otherwise reset sectionOrder
            // to the template's canonical order. Skip that sync once.
            skipNextTemplateSyncRef.current = true;
        }

        setResumeState(normalizeResumeState(snapshot.resumeState) || snapshot.resumeState);
        setSectionOrder(snapshot.sectionOrder);
        setDraftId(snapshot.draftId);
        setTemplateId(snapshot.templateId);
        restoredSnapshotPendingSaveRef.current = true;
        setSnapshotRestoreComplete(true);
    }, [pendingGuestSnapshot, shouldRestoreGuestSnapshot, activeTemplate.id]);

    // Only allow snapshot writes once the restored state has actually rendered,
    // so the initial placeholder state can never overwrite the saved snapshot.
    useEffect(() => {
        snapshotRestoreCompleteRef.current = snapshotRestoreComplete;
    }, [snapshotRestoreComplete]);

    // Persist meaningful guest changes with a short debounce. Once authenticated,
    // keep refreshing the snapshot only while a restored one awaits a cloud save.
    useEffect(() => {
        if (typeof window === "undefined") return;
        if (!snapshotRestoreComplete) return;
        if (!hasUnsavedResumeRef.current) return;
        if (user && !restoredSnapshotPendingSaveRef.current) return;

        const timer = window.setTimeout(() => {
            persistGuestSnapshotNow();
        }, 500);

        return () => window.clearTimeout(timer);
    }, [
        resumeState,
        sectionOrder,
        activeTemplate.id,
        draftId,
        user,
        snapshotRestoreComplete,
        persistGuestSnapshotNow,
    ]);

    // Check session - allow logged-out access
    useEffect(() => {
        const checkSession = async () => {
            const { data } = await supabase.auth.getSession();
            setUser(data.session?.user ?? null);
            // Note: No redirect - resume builder is accessible without login
            // Data will be stored in localStorage for logged-out users
        };
        checkSession();

        // Keep this page in sync when authentication happens without a reload
        // (the in-builder auth modal) or when Google OAuth returns here with a
        // session in the URL hash.
        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    // Load Jake default data
    useEffect(() => {
        if (!snapshotRestoreComplete || restoredSnapshotPendingSaveRef.current) return;
        if (activeTemplate.id === 'jake' && resumeState.personalDetails.fullName === 'John Doe') {
            setResumeState(prev => ({ ...prev, ...defaultJakeResumeData as ResumeState }));
        }
    }, [activeTemplate.id, resumeState.personalDetails.fullName, snapshotRestoreComplete]);

    // Load Aline default data
    useEffect(() => {
        if (!snapshotRestoreComplete || restoredSnapshotPendingSaveRef.current) return;
        if (activeTemplate.id === 'aline' && resumeState.personalDetails.fullName === 'John Doe') {
            setResumeState(prev => ({ ...prev, ...defaultAlineResumeData as ResumeState }));
        }
    }, [activeTemplate.id, resumeState.personalDetails.fullName, snapshotRestoreComplete]);

    // Load Yuan default data
    useEffect(() => {
        if (!snapshotRestoreComplete || restoredSnapshotPendingSaveRef.current) return;
        if (activeTemplate.id === 'yuan' && resumeState.personalDetails.fullName === 'John Doe') {
            setResumeState(prev => ({ ...prev, ...defaultYuanResumeData as ResumeState }));
        }
    }, [activeTemplate.id, resumeState.personalDetails.fullName, snapshotRestoreComplete]);



    // PDF Export with mobile support
    const [showExportModal, setShowExportModal] = useState(false);
    const [exportFileName, setExportFileName] = useState("");

    const handleExportPDF = async () => {
        const element = document.getElementById('resume-preview-content');
        if (!element) {
            showError("Preview element not found");
            return;
        }

        // Use state-based modal instead of prompt for better mobile support
        const defaultFileName = `${resumeState.personalDetails.fullName.replace(/\s+/g, '_')}_Resume.pdf`;

        // Check if we're on mobile
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        let fileName = defaultFileName;

        if (!isMobile) {
            // Desktop: use prompt
            const promptResult = prompt("Enter filename for your PDF:", defaultFileName);
            if (!promptResult) return;
            fileName = promptResult;
        } else {
            // Mobile: use the modal state
            setExportFileName(defaultFileName);
            setShowExportModal(true);
            return; // Will be called again from modal
        }

        await performExport(element, fileName);
    };

    const performExport = async (_element: HTMLElement, fileName: string) => {
        try {
            setIsExporting(true);
            printElementAsPdf("resume-preview-content", fileName);
            showSuccess("Print dialog opened — choose 'Save as PDF' to download.");
        } catch (error: any) {
            showError(`Failed to export PDF: ${error.message}`);
        } finally {
            setIsExporting(false);
            setShowExportModal(false);
        }
    };

    // Mobile PDF Download using html2canvas + jsPDF
    // Uses the existing desktop preview element which has proper styling
 const handleMobileDownload = async () => {
    const element = document.getElementById("resume-preview-content");

    if (!element) {
        showError("Preview not found");
        return;
    }

    const defaultFileName = `${resumeState.personalDetails.fullName.replace(/\s+/g, "_")}_Resume.pdf`;
    const fileName = exportFileName || defaultFileName;

    try {
        setIsExporting(true);
        setShowExportModal(false);

        // STEP 1: CLONE ONLY (NO STYLE PROCESSING)
        const clone = element.cloneNode(true) as HTMLElement;
        
        // STEP 2: FORCE SAFE MOBILE LAYOUT ONLY
        const el = clone;

        el.style.transform = "none";
        el.style.width = "794px"; // A4 width in px
        el.style.minHeight = "1123px";
        el.style.overflow = "visible";
        el.style.maxHeight = "none";
        el.style.position = "relative";
        el.style.left = "0";
        el.style.margin = "0";
        el.style.backgroundColor = "#ffffff";

        // STEP 3: TEMP CONTAINER (OFFSCREEN)
        const container = document.createElement("div");
        container.style.position = "fixed";
        container.style.left = "-9999px";
        container.style.top = "0";
        container.appendChild(clone);

        document.body.appendChild(container);

        // STEP 4: WAIT FOR RENDER (IMPORTANT FOR MOBILE)
        await new Promise((r) => setTimeout(r, 300));
        await document.fonts?.ready;
    
        const sanitizeColors = (root: HTMLElement) => {
            const all = root.querySelectorAll("*");

            all.forEach((el: any) => {
                const style = window.getComputedStyle(el);

                // fix text color
                if (style.color?.includes("oklch")) {
                    el.style.color = "#111111";
                }

                // fix background
                if (style.backgroundColor?.includes("oklch")) {
                    el.style.backgroundColor = "#ffffff";
                }

                // fix border
                if (style.borderColor?.includes("oklch")) {
                    el.style.borderColor = "#e5e5e5";
                }
            });
        };

        sanitizeColors(container);
     
        const canvas = await html2canvas(container, {
        scale: 1.2,
        backgroundColor: "#ffffff",
        useCORS: false,
        logging: false,

    
        ignoreElements: (el) => {
            const style = window.getComputedStyle(el);
            return style.color?.includes("oklch") || false;
        },
    });

        document.body.removeChild(container);

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4",
        });

        const imgWidth = 210; // mm
        const pageHeight = 297; // mm
        const scale = 1.2;
        const pageCanvasPx = Math.round(1123 * scale); // canvas pixels per A4 page
        const totalPages = Math.ceil(canvas.height / pageCanvasPx);

        for (let i = 0; i < totalPages; i++) {
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas.width;
            const sliceHeight = Math.min(pageCanvasPx, canvas.height - i * pageCanvasPx);
            sliceCanvas.height = sliceHeight;

            sliceCanvas.getContext('2d')!.drawImage(
                canvas,
                0, i * pageCanvasPx,
                canvas.width, sliceHeight,
                0, 0,
                canvas.width, sliceHeight
            );

            const pageImgData = sliceCanvas.toDataURL('image/png');
            if (i > 0) pdf.addPage();
            pdf.addImage(pageImgData, 'PNG', 0, 0, imgWidth, pageHeight * (sliceHeight / pageCanvasPx));
        }

        pdf.save(fileName);

        showSuccess("PDF downloaded!");
    } catch (error: any) {
        showError(`Failed to download PDF: ${error.message}`);
    } finally {
        setIsExporting(false);
    }
};

    // PDF Upload
    const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const input = event.target;
        const file = input.files?.[0];
        if (!file) return;

        if (isExtractingRef.current) {
            input.value = "";
            return;
        }

        const isPdfFile = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
        if (!isPdfFile) {
            input.value = "";
            showError("Please choose a PDF file.");
            return;
        }

        isExtractingRef.current = true;
        setIsExtracting(true);

        try {
            const text = await extractTextFromPdf(file);
            const parsed = parseResumeText(text);

            const extractedState = normalizeResumeState<ResumeState>({
                personalDetails: {
                    fullName: parsed.personalDetails.fullName || '',
                    jobTitle: parsed.personalDetails.jobTitle || '',
                    email: parsed.personalDetails.email || '',
                    phone: parsed.personalDetails.phone || '',
                    location: parsed.personalDetails.location || '',
                    socials: parsed.personalDetails.socials || []
                },
                summary: parsed.summary || '',
                experiences: parsed.experiences.length > 0 ? parsed.experiences : [],
                education: parsed.education.length > 0 ? parsed.education : [],
                skills: parsed.skills.length > 0 ? parsed.skills : [],
                projects: parsed.projects.length > 0 ? parsed.projects : [],
                certifications: parsed.certifications?.length > 0 ? parsed.certifications : [],
                font: DEFAULT_FONT
            });

            setResumeStateDirty(extractedState);
            // Extracted content is a fresh resume: saving must create a new draft
            // and any previous ATS analysis/import must no longer attach to it.
            setDraftId(null);
            setAtsImport(null);
            showInfo("Resume parsed! We've auto-filled details for you.");
        } catch (err: any) {
            showError(err?.message || "Failed to extract text from PDF.");
        } finally {
            isExtractingRef.current = false;
            setIsExtracting(false);
            input.value = "";
        }
    };

    // Save draft to Supabase (logged in) or localStorage (logged out)
    const handleSave = async () => {
        setIsSaving(true);
        try {
            // For logged-out users, save to localStorage
            if (!user) {
                const draftData = {
                    resumeState,
                    sectionOrder,
                    templateId: activeTemplate.id,
                    savedAt: new Date().toISOString(),
                };
                localStorage.setItem('resume_draft', JSON.stringify(draftData));
                showSuccess("Resume saved to browser storage!");
                setIsSaving(false);
                return;
            }

            // For logged-in users, save to Supabase
            const draftData = {
                user_id: user.id,
                resume_data: resumeState,
                section_order: sectionOrder,
                template_id: activeTemplate.id,
                updated_at: new Date().toISOString(),
            };

            if (draftId) {
                // Update existing draft
                const { error } = await supabase
                    .from("resume_drafts")
                    .update(draftData)
                    .eq("id", draftId);

                if (error) throw error;
            } else {
                // Create new draft
                const { data, error } = await supabase
                    .from("resume_drafts")
                    .insert({ ...draftData, created_at: new Date().toISOString() })
                    .select("id")
                    .single();

                if (error) throw error;
                if (data) setDraftId(data.id);
            }

            // The restored guest resume now lives in the authenticated user's
            // account, so the temporary tab-scoped copy is no longer needed.
            if (restoredSnapshotPendingSaveRef.current) {
                clearGuestResumeSnapshot();
                restoredSnapshotPendingSaveRef.current = false;
            }

            showSuccess("Draft saved successfully!");
        } catch (error: any) {
            showError(`Failed to save draft: ${error.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    // Delete draft from Supabase (logged in) or localStorage (logged out)
    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this draft? This action cannot be undone.")) {
            return;
        }

        setIsDeleting(true);
        try {
            // For logged-out users, delete from localStorage
            if (!user) {
                localStorage.removeItem('resume_draft');
                // The guest explicitly discarded this resume; do not let the
                // temporary snapshot resurrect it on the next visit.
                clearGuestResumeSnapshot();
                restoredSnapshotPendingSaveRef.current = false;
                hasUnsavedResumeRef.current = false;
                setResumeState({
                    personalDetails: {
                        fullName: "John Doe",
                        jobTitle: "Senior Product Designer",
                        email: "john.doe@example.com",
                        phone: "+1 (555) 000-0000",
                        location: "New York, NY"
                    },
                    summary: "Dynamic and detail-oriented Senior Product Designer with 8+ years of experience in creating user-centric digital experiences. Proven track record of leading design systems and improving product engagement metrics.",
                    experiences: [
                        {
                            company: "TechVision Global",
                            title: "Lead Product Designer",
                            startDate: "Jan 2021",
                            endDate: "Present",
                            description: "Led the design system team to implement a scalable UI kit across 4 major products, increasing designer-to-developer handoff speed by 40%."
                        }
                    ],
                    education: [
                        {
                            school: "University of Tech",
                            degree: "B.S. in Computer Science",
                            startDate: "2015",
                            endDate: "2019",
                            description: ""
                        }
                    ],
                    projects: [],
                    skills: ["User Interface Design", "Figma Mastery", "Design Systems", "React Components"]
                });
                setSectionOrder(['summary', 'experience', 'education', 'projects', 'skills']);
                showSuccess("Draft deleted successfully!");
                setIsDeleting(false);
                return;
            }

            // For logged-in users, delete from Supabase
            if (!draftId) return;

            const { error } = await supabase
                .from("resume_drafts")
                .delete()
                .eq("id", draftId)
                .eq("user_id", user.id);

            if (error) throw error;

            // Only clear the temporary snapshot when the deleted draft was the
            // restored guest resume. An unrelated guest snapshot stays intact.
            if (restoredSnapshotPendingSaveRef.current) {
                clearGuestResumeSnapshot();
                restoredSnapshotPendingSaveRef.current = false;
            }
            hasUnsavedResumeRef.current = false;

            // Reset to default state
            setDraftId(null);
            setResumeState({
                personalDetails: {
                    fullName: "John Doe",
                    jobTitle: "Senior Product Designer",
                    email: "john.doe@example.com",
                    phone: "+1 (555) 000-0000",
                    location: "New York, NY"
                },
                summary: "Dynamic and detail-oriented Senior Product Designer with 8+ years of experience in creating user-centric digital experiences. Proven track record of leading design systems and improving product engagement metrics.",
                experiences: [
                    {
                        company: "TechVision Global",
                        title: "Lead Product Designer",
                        startDate: "Jan 2021",
                        endDate: "Present",
                        description: "Led the design system team to implement a scalable UI kit across 4 major products, increasing designer-to-developer handoff speed by 40%."
                    }
                ],
                education: [
                    {
                        school: "University of Tech",
                        degree: "B.S. in Computer Science",
                        startDate: "2015",
                        endDate: "2019",
                        description: ""
                    }
                ],
                projects: [],
                skills: ["User Interface Design", "Figma Mastery", "Design Systems", "React Components"]
            });

            showSuccess("Draft deleted successfully!");
        } catch (error: any) {
            showError(`Failed to delete draft: ${error.message}`);
        } finally {
            setIsDeleting(false);
        }
    };

    // Check for draft in Supabase (logged in) or localStorage (logged out)
    const hasDraft = user ? !!draftId : (typeof window !== 'undefined' && !!localStorage.getItem('resume_draft'));

    return {
        user,
        isExporting,
        isExtracting,
        isSaving,
        isDeleting,
        hasDraft,
        draftId,
        resumeState,
        setResumeState: setResumeStateDirty,
        sectionOrder,
        setSectionOrder: setSectionOrderDirty,
        activeTemplate,
        atsImport,
        handleExportPDF,
        handlePdfUpload,
        handleSave,
        handleDelete,
        persistGuestSnapshotNow,
        syncAfterAuthentication,
        // Mobile export modal state
        showExportModal,
        setShowExportModal,
        exportFileName,
        setExportFileName,
        performExport,
        handleMobileDownload,
    };
}