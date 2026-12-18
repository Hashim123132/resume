"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import {
    Home,
    Plus,
    FileEdit,
    Settings,
    Layout,
    FileText
} from "lucide-react";
import {
    useResumeState,
    ActionToolbar,
    ResumeForm,
    ResumePreview,
    AtsImportPanel,
} from "~/components/resume-builder";
import { calculateResumeCompletion } from "~/lib/resumeCompletion";
import { showInfo } from "~/lib/toast";
import { useTheme } from "next-themes";
import BottomBar from "~/components/BottomBar";

export default function ResumeBuilder() {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const router = useRouter();


    // Auth check removed - resume builder is now accessible without login
    // Data will be stored in localStorage for logged-out users

    const {
        user,
        isExporting,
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
