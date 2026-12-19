"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import {
    Home,
    Plus,
    FileEdit,
    Settings,
    Layout,
    FileText,
    FileUp,
    Loader2,
    Wand2,
    LogIn
} from "lucide-react";
import {
    useResumeState,
    ActionToolbar,
    ResumeForm,
    ResumePreview,
    AtsImportPanel,
    AutoImprovePanel,
} from "~/components/resume-builder";
import { calculateResumeCompletion } from "~/lib/resumeCompletion";
import { showInfo } from "~/lib/toast";
import { useTheme } from "next-themes";
import BottomBar from "~/components/BottomBar";
import { AuthModal } from "~/components/auth";

export default function ResumeBuilder() {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const router = useRouter();
    const mobilePdfInputRef = useRef<HTMLInputElement>(null);
    const [autoImproveOpen, setAutoImproveOpen] = useState(false);
    const [authPromptOpen, setAuthPromptOpen] = useState(false);
    const [authModalOpen, setAuthModalOpen] = useState(false);


    // Auth check removed - resume builder is now accessible without login
    // Data will be stored in localStorage for logged-out users

    const {
        user,
        isExporting,
        isExtracting,
        isSaving,
        isDeleting,
        hasDraft,
        draftId,
        resumeState,
        setResumeState,
        sectionOrder,
        setSectionOrder,
        activeTemplate,
        atsImport,
        handleExportPDF,
        handlePdfUpload,
        handleSave,
        handleDelete,
        persistGuestSnapshotNow,
        syncAfterAuthentication,
        showExportModal,
        setShowExportModal,
        exportFileName,
        setExportFileName,
        performExport,
        handleMobileDownload,
    } = useResumeState();

    const moveSectionUp = (sectionId: string) => {
        const index = sectionOrder.indexOf(sectionId);
        if (index <= 0) return;
        setSectionOrder(prev => {
            const newOrder = [...prev];
            [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
            return newOrder;
        });
    };

    const moveSectionDown = (sectionId: string) => {
        const index = sectionOrder.indexOf(sectionId);
        if (index === -1 || index >= sectionOrder.length - 1) return;
        setSectionOrder(prev => {
            const newOrder = [...prev];
            [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
            return newOrder;
        });
    };

    // Calculate resume completion percentage
    const completionPercentage = useMemo(() => {
        return calculateResumeCompletion(resumeState);
    }, [resumeState]);

    // Direct Auto-Improve is available once the builder has real resume content
    // (whether extracted from a PDF or entered manually). Analyzer imports show
    // their own entry point inside AtsImportPanel, so avoid duplicating it here.
    const hasMeaningfulResumeContent = useMemo(() => {
        const pd = resumeState.personalDetails;
        const hasSkills = Array.isArray(resumeState.skills)
            ? resumeState.skills.length > 0
            : Object.values(resumeState.skills || {}).some(
                  items => Array.isArray(items) && items.length > 0
              );
        return !!(
            pd.fullName?.trim() ||
            pd.jobTitle?.trim() ||
            pd.email?.trim() ||
            pd.phone?.trim() ||
            pd.location?.trim() ||
            resumeState.summary?.trim() ||
            resumeState.experiences.length ||
            resumeState.education.length ||
            resumeState.projects.length ||
            hasSkills ||
            resumeState.certifications?.length ||
            resumeState.publications?.length ||
            resumeState.awards?.length
        );
    }, [resumeState]);
    const showDirectAutoImprove = !atsImport && hasMeaningfulResumeContent;
    const isDark = currentTheme === "dark";

    // Direct AI Auto-Improve requires an authenticated session. Guests keep
    // using the builder normally and get a sign-in prompt from this action.
    const handleOpenDirectAutoImprove = () => {
        if (!user) {
            setAuthPromptOpen(true);
            return;
        }
        setAutoImproveOpen(true);
    };

    // Open the in-builder auth modal without leaving Resume Builder. Flush the
    // debounced guest snapshot first and leave it intact for the whole flow.
    const handleOpenAuthModal = () => {
        persistGuestSnapshotNow();
        setAuthPromptOpen(false);
        setAuthModalOpen(true);
    };

    // Authentication completed without a page reload. Keep the exact resume
    // state, synchronize the user, and continue with the action that started
    // the flow.
    const handleAuthModalSuccess = () => {
        void syncAfterAuthentication();
        setAuthModalOpen(false);
        setAutoImproveOpen(true);
    };

    // Safety net for session hydration (or sign-in from another tab) while
    // the auth modal is open: transition straight to the authenticated builder.
    useEffect(() => {
        if (user && authModalOpen) {
            void syncAfterAuthentication();
            setAuthModalOpen(false);
            setAutoImproveOpen(true);
        }
    }, [user, authModalOpen, syncAfterAuthentication]);

    // Hand the current draft ID to /upload so the ATS analysis row can link
    // back to it. The draft must be saved (logged in) for the link to exist.
    const handleAnalyzeATS = () => {
        if (!user) {
            showInfo("Sign in and save your draft first so the ATS analysis can be linked to it.");
            return;
        }
        if (!draftId) {
            showInfo("Save your draft first so the ATS analysis can be linked to it.");
            return;
        }
        (window as any).__RESUME_NAV_STATE__ = { atsUpload: { draftId } };
        router.push("/upload");
    };

    return (
        <>
            <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden ${currentTheme === "dark" ? "bg-black text-white" : "bg-gray-50 text-gray-900"}`}>

                {/* Action Toolbar */}
                <div className="hidden lg:block">
                    <ActionToolbar
                        isExporting={isExporting}
                        isExtracting={isExtracting}
                        isSaving={isSaving}
                        isDeleting={isDeleting}
                        hasDraft={hasDraft}
                        completionPercentage={completionPercentage}
                        onExportPDF={handleExportPDF}
                        onPdfUpload={handlePdfUpload}
                        onAnalyzeATS={handleAnalyzeATS}
                        onSave={handleSave}
                        onDelete={handleDelete}
                        user={user}
                    />
                </div>

                {/* Mobile Toolbar */}
                <div className="lg:hidden px-4 py-3 border-b border-gray-200 dark:border-white/10 bg-white dark:bg-black">
                    <div className="flex items-center justify-between">
                        <div className={`text-sm font-medium ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                            {completionPercentage}% Complete
                        </div>
                        <div className="flex items-center gap-2">
                            {user && (
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className="cursor-pointer px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-all"
                                >
                                    {isSaving ? "Saving..." : "Save"}
                                </button>
                            )}
                            <button
                                 onClick={() => {
                                   const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
                                   if (isMobile) handleMobileDownload();
                                   else handleExportPDF();
                                 }}
                                 disabled={isExporting}
                                className="cursor-pointer px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-all"
                            >
                                Export
                            </button>
                        </div>
                    </div>

                    <input
                        ref={mobilePdfInputRef}
                        type="file"
                        accept=".pdf,application/pdf"
                        className="hidden"
                        onChange={handlePdfUpload}
                        disabled={isExtracting}
                        aria-hidden="true"
                        tabIndex={-1}
                    />
                    <button
                        type="button"
                        onClick={() => mobilePdfInputRef.current?.click()}
                        disabled={isExtracting}
                        className={`mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border text-sm font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${currentTheme === "dark"
                            ? "border-white/10 bg-white/5 text-white hover:bg-white/10"
                            : "border-gray-200 bg-gray-50 text-gray-900 hover:bg-gray-100"
                            }`}
                    >
                        {isExtracting ? (
                            <Loader2 size={16} className="animate-spin text-indigo-500" />
                        ) : (
                            <FileUp size={16} className="text-indigo-500" />
                        )}
                        {isExtracting ? "Extracting..." : "Extract Your Resume"}
                    </button>
                </div>

                <div className="flex-grow flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden pb-24 lg:pb-0">
                    {/* Left Column: Form / Editor */}
                    <section className={`flex-1 lg:w-1/2 overflow-y-auto p-4 lg:p-8 border-b lg:border-b-0 lg:border-r custom-scrollbar ${currentTheme === "dark" ? "border-white/5 bg-black" : "border-gray-200 bg-white"}`}>
                        {atsImport && (
                            <AtsImportPanel
                                atsImport={atsImport}
                                resumeState={resumeState}
                                setResumeState={setResumeState}
                            />
                        )}
                        {showDirectAutoImprove && (
                            <>
                                <div className={`mb-6 rounded-xl border p-4 ${isDark ? "border-indigo-500/30 bg-indigo-500/10" : "border-indigo-300 bg-indigo-50"}`}>
                                    <div className="flex items-center justify-between gap-3 flex-wrap">
                                        <div className="text-sm min-w-0">
                                            <p className={`font-bold mb-1 ${isDark ? "text-indigo-300" : "text-indigo-800"}`}>
                                                AI Auto-Improve
                                            </p>
                                            <p className={isDark ? "text-slate-300" : "text-gray-700"}>
                                                Get AI suggestions to improve your resume&apos;s wording and structure. You review every change; nothing is saved until you click Save Draft.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleOpenDirectAutoImprove}
                                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 transition-all shrink-0"
                                        >
                                            <Wand2 size={16} />
                                            AI Auto-Improve
                                        </button>
                                    </div>
                                </div>
                                {user && (
                                    <AutoImprovePanel
                                        isOpen={autoImproveOpen}
                                        onClose={() => setAutoImproveOpen(false)}
                                        resumeState={resumeState}
                                        setResumeState={setResumeState}
                                        atsImport={null}
                                    />
                                )}
                            </>
                        )}
                        <ResumeForm
                            resumeState={resumeState}
                            setResumeState={setResumeState}
                            sectionOrder={sectionOrder}
                            activeTemplate={activeTemplate}
                            onMoveSectionUp={moveSectionUp}
                            onMoveSectionDown={moveSectionDown}
                            user={user}
                        />

                        {/* Mobile Preview - Shown below form on mobile */}
                        <div className="lg:hidden mt-8 pt-8 border-t border-gray-200 dark:border-white/10">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className={`text-sm font-bold uppercase tracking-wider ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                                    Preview
                                </h3>
                                
                            </div>

                            {/* Mobile Preview Container - Centered with proper scaling */}
                            <div className={`w-full rounded-xl overflow-hidden shadow-xl ${currentTheme === "dark" ? "bg-black" : "bg-gray-200"}`}>
                                <div
                                    className="w-full overflow-y-auto"
                                    style={{
                                        minHeight: '700px',
                                        maxHeight: '85vh'
                                    }}
                                >
                                    <div
                                        className="bg-white"
                                        style={{
                                            width: '210mm',
                                            minHeight: '350mm',
                                            transform: 'scale(0.55)',
                                            transformOrigin: 'top center',
                                            position: 'relative',
                                            left: '50%',
                                            marginLeft: '-105mm'
                                        }}
                                    >
                                        <activeTemplate.Preview
                                            state={resumeState}
                                            sectionOrder={sectionOrder}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Right Column: Preview - Desktop only */}
                    <div className="hidden lg:block lg:w-1/2 overflow-hidden">
                        <ResumePreview
                            resumeState={resumeState}
                            sectionOrder={sectionOrder}
                            activeTemplate={activeTemplate}
                        />
                    </div>
                </div>

                {/* Mobile Bottom Navigation */}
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
                            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                                }`}
                        >
                            <Plus size={20} />
                            <span className="text-[10px] font-medium">Upload</span>
                        </Link>

                        <Link
                            href="/resume-builder"
                            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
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

                {/* Sign-in prompt for direct AI Auto-Improve */}
                {authPromptOpen && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="auto-improve-auth-title"
                    >
                        <div className={`w-full max-w-sm rounded-2xl p-6 ${currentTheme === "dark" ? "bg-zinc-900 border border-white/10" : "bg-white border border-gray-200"} shadow-2xl`}>
                            <div className="flex items-center gap-2 mb-3">
                                <LogIn size={18} className="text-indigo-500" />
                                <h3 id="auto-improve-auth-title" className={`text-lg font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                    Sign in required
                                </h3>
                            </div>
                            <p className={`text-sm mb-6 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                                AI Auto-Improve is available to signed-in users. Sign in below and continue right where you left off.
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setAuthPromptOpen(false)}
                                    className={`cursor-pointer flex-1 py-3 rounded-xl font-bold transition-all ${currentTheme === "dark" ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"}`}
                                >
                                    Not now
                                </button>
                                <button
                                    type="button"
                                    onClick={handleOpenAuthModal}
                                    className="cursor-pointer flex-1 py-3 rounded-xl font-bold text-center bg-indigo-600 hover:bg-indigo-700 text-white transition-all"
                                >
                                    Sign In
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* In-builder authentication (reuses the /auth and /signup forms) */}
                <AuthModal
                    open={authModalOpen}
                    onClose={() => setAuthModalOpen(false)}
                    onAuthenticated={handleAuthModalSuccess}
                    onBeforeOAuth={persistGuestSnapshotNow}
                />

                {/* Mobile Export Modal */}
                {showExportModal && (
                    <div className="lg:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                        <div className={`w-full max-w-sm rounded-2xl p-6 ${currentTheme === "dark" ? "bg-zinc-900 border border-white/10" : "bg-white border border-gray-200"} shadow-2xl`}>
                            <h3 className={`text-lg font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                Export Resume as PDF
                            </h3>
                            <p className={`text-sm mb-4 ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                                Enter a filename for your PDF:
                            </p>
                            <input
                                type="text"
                                value={exportFileName}
                                onChange={(e) => setExportFileName(e.target.value)}
                                className={`w-full px-4 py-3 rounded-xl border mb-6 focus:ring-2 focus:ring-indigo-500 outline-none ${currentTheme === "dark" ? "bg-black border-white/20 text-white" : "bg-white border-gray-300 text-gray-900"}`}
                                placeholder="filename.pdf"
                            />
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setShowExportModal(false)}
                                    className={`cursor-pointer flex-1 py-3 rounded-xl font-bold transition-all ${currentTheme === "dark" ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"}`}
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleMobileDownload}
                                    disabled={isExporting}
                                    className="cursor-pointer flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all"
                                >
                                    {isExporting ? "Downloading..." : "Download PDF"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            <BottomBar />
            </div>
        </>
    );
}
