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
    FileText,
    ZoomIn,
    ZoomOut
} from "lucide-react";
import { useTheme } from "next-themes";
import {
    useCoverLetterState,
    CoverLetterForm,
    CoverLetterPreview,
    CoverLetterActionToolbar
} from "~/components/cover-letter-builder";
import BottomBar from "~/components/BottomBar";

export default function CoverLetterBuilder() {
    const router = useRouter();
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;


    // Auth check removed - cover letter builder is now accessible without login
    // Data will be stored in localStorage for logged-out users

    const {
        user,
        isExporting,
        isSaving,
        isDeleting,
        hasDraft,
        coverLetterState,
        setCoverLetterState,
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
    } = useCoverLetterState();

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push("/");
    };

    // Allow access without login - data stored in localStorage for logged-out users

    return (
        <>
            <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden ${currentTheme === "dark" ? "bg-black text-white" : "bg-gray-100 text-gray-900"}`}>

                <CoverLetterActionToolbar
                    isExporting={isExporting}
                    isSaving={isSaving}
                    isDeleting={isDeleting}
                    hasDraft={hasDraft}
                    completionPercentage={completionPercentage}
                    onExportPDF={handleExportPDF}
                    onSave={handleSave}
                    onDelete={handleDelete}
                    user={user}
                />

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
                                onClick={handleExportPDF}
                                disabled={isExporting}
                                className="cursor-pointer px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-all"
                            >
                                {isExporting ? "Exporting..." : "Export"}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="flex-grow flex flex-col lg:flex-row overflow-hidden pb-24 lg:pb-0">
                    <section className={`flex-1 lg:w-[40%] overflow-y-auto p-4 lg:p-8 border-b lg:border-b-0 lg:border-r border-white/5 custom-scrollbar ${currentTheme === "dark" ? "bg-black" : "bg-white"}`}>
                        <CoverLetterForm
                            coverLetterState={coverLetterState}
                            setCoverLetterState={setCoverLetterState}
                        />

                        <div className="lg:hidden mt-8 pt-8 border-t border-white/10">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className={`text-sm font-bold uppercase tracking-wider ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                                    Preview
                                </h3>
                             
                            </div>

                            <div id="cover-letter-preview-mobile" className={`w-full rounded-xl overflow-hidden shadow-xl ${currentTheme === "dark" ? "bg-black" : "bg-gray-200"}`}>
                                <div className="w-full overflow-x-auto" style={{ minHeight: '400px', maxHeight: '60vh' }}>
                                    <div className="bg-white mx-auto p-8 text-slate-900" style={{ width: '210mm', minHeight: '297mm', transform: 'scale(0.45)', transformOrigin: 'top center', marginBottom: '-160mm' }}>
                                        <CoverLetterPreview coverLetterState={coverLetterState} activeTemplate={activeTemplate} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className={`hidden lg:block lg:w-[60%] p-10 justify-center items-start overflow-y-auto custom-scrollbar relative border-r ${currentTheme === "dark" ? "bg-black border-white/5" : "bg-gray-100 border-gray-200"}`}>
                        <div className="sticky top-0 w-full max-w-[600px]">
                            <div className="flex items-center justify-end mb-6">
                                <div className="flex gap-2">
                                    <button className={`cursor-pointer p-3 rounded-lg transition-all ${currentTheme === "dark" ? "bg-white/5 hover:bg-white/10 text-slate-500" : "bg-white hover:bg-gray-200 text-gray-500 shadow-sm"}`}>
                                        <ZoomIn size={20} />
                                    </button>
                                    <button className={`cursor-pointer p-3 rounded-lg transition-all ${currentTheme === "dark" ? "bg-white/5 hover:bg-white/10 text-slate-500" : "bg-white hover:bg-gray-200 text-gray-500 shadow-sm"}`}>
                                        <ZoomOut size={20} />
                                    </button>
                                </div>
                            </div>

                            <div id="cover-letter-preview" className="bg-white w-full aspect-[1/1.41] rounded overflow-hidden transform transition-all">
                                <div className="w-full h-full overflow-auto">
                                    <CoverLetterPreview coverLetterState={coverLetterState} activeTemplate={activeTemplate} />
                                </div>
                            </div>
                        </div>
                    </section>
                </div>

                <nav className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t ${currentTheme === "dark" ? "bg-zinc-900/95 border-white/10" : "bg-white/95 border-gray-200"
                    } backdrop-blur-md`}>
                    <div className="flex items-center justify-around py-2 overflow-x-auto">
                        <Link href="/dashboard" className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
                            <Home size={20} />
                            <span className="text-[10px] font-medium">Home</span>
                        </Link>
                        <Link href="/upload" className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
                            <Plus size={20} />
                            <span className="text-[10px] font-medium">Upload</span>
                        </Link>
                        <Link href="/resume-builder" className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
                            <FileEdit size={20} />
                            <span className="text-[10px] font-medium">Build</span>
                        </Link>
                        <Link href="/templates" className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
                            <Layout size={20} />
                            <span className="text-[10px] font-medium">Templates</span>
                        </Link>

                        <Link href="/settings" className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"}`}>
                            <Settings size={20} />
                            <span className="text-[10px] font-medium">Settings</span>
                        </Link>
                    </div>
                    <div className="h-safe-area-inset-bottom" />
                </nav>

                {showExportModal && (
                    <div className="lg:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                        <div className={`w-full max-w-sm rounded-2xl p-6 ${currentTheme === "dark" ? "bg-zinc-900 border border-white/10" : "bg-white border border-gray-200"} shadow-2xl`}>
                            <h3 className={`text-lg font-bold mb-4 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                Export Cover Letter as PDF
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
                                <button onClick={() => setShowExportModal(false)} className={`cursor-pointer flex-1 py-3 rounded-xl font-bold transition-all ${currentTheme === "dark" ? "bg-white/10 hover:bg-white/20 text-white" : "bg-gray-100 hover:bg-gray-200 text-gray-900"}`}>
                                    Cancel
                                </button>
                                <button onClick={() => { if (exportFileName) performExport(exportFileName); }} disabled={isExporting || !exportFileName} className="cursor-pointer flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all">
                                    {isExporting ? "Exporting..." : "Export"}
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
