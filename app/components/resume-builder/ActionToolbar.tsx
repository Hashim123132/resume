import { useRef } from "react";
import { Download, Save, Trash2, Loader2, FileSearch, FileUp } from "lucide-react";
import { cn } from "~/lib/utils";
import { useTheme } from "next-themes";
import { Button } from "~/components/ui/button";

interface ActionToolbarProps {
    isExporting: boolean;
    isExtracting: boolean;
    isSaving: boolean;
    isDeleting: boolean;
    hasDraft: boolean;
    completionPercentage: number;
    onExportPDF: () => void;
    onPdfUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
    onAnalyzeATS: () => void;
    onSave: () => void;
    onDelete: () => void;
    user?: any;
}

export function ActionToolbar({
    isExporting,
    isExtracting,
    isSaving,
    isDeleting,
    hasDraft,
    completionPercentage,
    onExportPDF,
    onPdfUpload,
    onAnalyzeATS,
    onSave,
    onDelete,
    user,
}: ActionToolbarProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";
    const pdfInputRef = useRef<HTMLInputElement>(null);

    return (
        <div className={`h-14 border-b flex items-center px-6 justify-between shrink-0 ${isDark ? "border-white/5 bg-black" : "border-gray-200 bg-white"}`}>
            <div className="flex items-center gap-6 flex-grow max-w-2xl min-w-0">
                <div className="flex flex-col gap-1 w-full">
                    <div className="flex justify-between items-center mb-1">
                        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Resume Completion</span>
                        <span className={`text-[10px] font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{completionPercentage}%</span>
                    </div>
                    <div className={`w-full h-1 rounded-full overflow-hidden ${isDark ? "bg-white/5" : "bg-gray-200"}`}>
                        <div
                            className="h-full bg-indigo-500 rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)] transition-all duration-500"
                            style={{ width: `${completionPercentage}%` }}
                        ></div>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
                <Button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    disabled={isExtracting}
                    variant="outline"
                    size="sm"
                    className="uppercase tracking-wider font-bold text-[11px]"
                    title="Extract your resume from a PDF file"
                >
                    {isExtracting ? (
                        <Loader2 size={14} className="animate-spin text-indigo-500" />
                    ) : (
                        <FileUp size={14} className="text-indigo-500" />
                    )}
                    {isExtracting ? "Extracting..." : "Extract Your Resume"}
                </Button>

                <Button
                    onClick={onExportPDF}
                    disabled={isExporting}
                    variant="outline"
                    size="sm"
                    className="uppercase tracking-wider font-bold text-[11px]"
                >
                    <Download size={14} className={cn("text-indigo-500", isExporting && "animate-bounce")} />
                    {isExporting ? "Generating..." : "Export PDF"}
                </Button>

                <Button
                    onClick={onAnalyzeATS}
                    variant="outline"
                    size="sm"
                    className="uppercase tracking-wider font-bold text-[11px]"
                    title="Analyze this resume with ATS — export a PDF first, then upload it on the next screen"
                >
                    <FileSearch size={14} className="text-indigo-500" />
                    Analyze with ATS
                </Button>

                {user && (
                    <>
                        <Button
                            id="save-draft-btn"
                            onClick={onSave}
                            disabled={isSaving}
                            variant="default"
                            size="sm"
                            className="uppercase tracking-widest font-black text-[11px] bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20"
                        >
                            {isSaving ? (
                                <><Loader2 size={14} className="animate-spin" /> Saving...</>
                            ) : (
                                <><Save size={14} /> Save Draft</>
                            )}
                        </Button>

                        {hasDraft && (
                            <Button
                                onClick={onDelete}
                                disabled={isDeleting}
                                variant="destructive"
                                size="sm"
                                className="uppercase tracking-wider font-bold text-[11px]"
                                title="Delete saved draft"
                            >
                                {isDeleting ? (
                                    <Loader2 size={14} className="animate-spin" />
                                ) : (
                                    <Trash2 size={14} />
                                )}
                            </Button>
                        )}
                    </>
                )}
            </div>

            <input
                ref={pdfInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={onPdfUpload}
                disabled={isExtracting}
                aria-hidden="true"
                tabIndex={-1}
            />
        </div>
    );
}
