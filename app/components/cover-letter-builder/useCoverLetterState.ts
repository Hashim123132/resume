import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import { academicCoverLetterTemplate, defaultCoverLetterData } from "~/templates/Generic-Cover-Letter";
import type { CoverLetterState, CoverLetterTemplateStrategy } from "~/templates/types";
import { showSuccess, showError } from "~/lib/toast";
import { printElementAsPdf } from "~/lib/printPdf";

export function useCoverLetterState() {
    const router = useRouter();
    const globalNav = typeof window !== 'undefined' ? (window as any).__RESUME_NAV_STATE__ : {};
    const navState = typeof window !== 'undefined' ? window.history.state : {};
    const initialLatex = globalNav?.initialLatex ?? navState?.initialLatex ?? null;
    const draftDataFromNav = globalNav?.draftData ?? navState?.draftData ?? null;
    const draftIdFromNav = globalNav?.draftId ?? navState?.draftId ?? null;

    const [user, setUser] = useState<any>(null);
    const [builderMode, setBuilderMode] = useState<"form" | "latex">("form");
    const [isExporting, setIsExporting] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [draftId, setDraftId] = useState<string | null>(draftIdFromNav || null);
    const [latexCode, setLatexCode] = useState(initialLatex || "");

    const [coverLetterState, setCoverLetterState] = useState<CoverLetterState>(
        draftDataFromNav || defaultCoverLetterData
    );

    const activeTemplate: CoverLetterTemplateStrategy = useMemo(() => {
        return academicCoverLetterTemplate;
    }, []);

    // Get user session without redirect - allows logged-out access
    useEffect(() => {
        const checkSession = async () => {
            const { data } = await supabase.auth.getSession();
            setUser(data.session?.user ?? null);
        };
        checkSession();
    }, []);

    // Load from localStorage for logged-out users
    useEffect(() => {
        if (!user && !draftDataFromNav) {
            const localData = localStorage.getItem('cover_letter_draft');
            if (localData) {
                const parsed = JSON.parse(localData);
                setCoverLetterState(parsed.coverLetterState);
                setLatexCode(parsed.latexCode || "");
            }
        }
    }, [user, draftDataFromNav]);

    useEffect(() => {
        if (coverLetterState && activeTemplate) {
            const generated = activeTemplate.generateLatex(coverLetterState);
            setLatexCode(generated);
        }
    }, [coverLetterState, activeTemplate]);

    const handleExportPDF = async () => {
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        if (isMobile) {
            setShowExportModal(true);
            return;
        }

        const fileName = prompt("Enter filename for your cover letter:", `Cover_Letter.pdf`);
        if (!fileName) return;

        await performExport(fileName);
    };

    const performExport = async (fileName: string) => {
        try {
            setIsExporting(true);
            const elementId = 'cover-letter-preview';
            printElementAsPdf(elementId, fileName);
            showSuccess("Print dialog opened — choose 'Save as PDF' to download.");
        } catch (error: any) {
            showError(`Failed to export PDF: ${error.message}`);
        } finally {
            setIsExporting(false);
            setShowExportModal(false);
        }
    };

    const handleSave = async () => {
        try {
            setIsSaving(true);

            // For logged-out users, save to localStorage
            if (!user) {
                const draftData = {
                    coverLetterState,
                    latexCode,
                    savedAt: new Date().toISOString(),
                };
                localStorage.setItem('cover_letter_draft', JSON.stringify(draftData));
                showSuccess("Cover letter saved to browser storage!");
                setIsSaving(false);
                return;
            }

            // For logged-in users, save to Supabase
            const coverLetterData = {
                user_id: user.id,
                latex_code: latexCode,
                cover_letter_data: coverLetterState,
                updated_at: new Date().toISOString()
            };

            if (draftId) {
                const { error } = await supabase
                    .from("cover_letter_drafts")
                    .update(coverLetterData)
                    .eq("id", draftId);

                if (error) throw error;
            } else {
                const { data, error } = await supabase
                    .from("cover_letter_drafts")
                    .insert({ ...coverLetterData, user_id: user.id })
                    .select()
                    .single();

                if (error) throw error;
                if (data) setDraftId(data.id);
            }

            showSuccess("Cover letter saved!");
        } catch (error: any) {
            showError("Failed to save cover letter");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Are you sure you want to delete this cover letter?")) return;

        try {
            setIsDeleting(true);

            // For logged-out users, delete from localStorage
            if (!user) {
                localStorage.removeItem('cover_letter_draft');
                setCoverLetterState(defaultCoverLetterData);
                setLatexCode("");
                showSuccess("Cover letter deleted");
                setIsDeleting(false);
                return;
            }

            // For logged-in users, delete from Supabase
            if (!draftId) return;

            const { error } = await supabase
                .from("cover_letter_drafts")
                .delete()
                .eq("id", draftId);

            if (error) throw error;

            showSuccess("Cover letter deleted");
            router.push("/cover-letter-builder");
        } catch (error: any) {
            showError("Failed to delete cover letter");
        } finally {
            setIsDeleting(false);
        }
    };

    const [showExportModal, setShowExportModal] = useState(false);
    const [exportFileName, setExportFileName] = useState("Cover_Letter.pdf");

    const completionPercentage = useMemo(() => {
        let filled = 0;
        const total = 8;

        if (coverLetterState.sender.name) filled++;
        if (coverLetterState.sender.email) filled++;
        if (coverLetterState.sender.location) filled++;
        if (coverLetterState.recipient.name) filled++;
        if (coverLetterState.recipient.organization) filled++;
        if (coverLetterState.greeting) filled++;
        if (coverLetterState.body) filled++;
        if (coverLetterState.closing) filled++;

        return Math.round((filled / total) * 100);
    }, [coverLetterState]);

    // Check for draft in Supabase (logged in) or localStorage (logged out)
    const hasDraft = user ? !!draftId : (typeof window !== 'undefined' && !!localStorage.getItem('cover_letter_draft'));

    return {
        user,
        builderMode,
        setBuilderMode,
        isExporting,
        isSaving,
        isDeleting,
        hasDraft,
        coverLetterState,
        setCoverLetterState,
        latexCode,
        setLatexCode,
        activeTemplate,
        handleExportPDF,
        handleSave,
        handleDelete,
        showExportModal,
        setShowExportModal,
        exportFileName,
        setExportFileName,
        performExport,
        completionPercentage
    };
}
