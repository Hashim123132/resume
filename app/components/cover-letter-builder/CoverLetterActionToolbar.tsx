import { Download, Save, Trash2, Loader2 } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "~/components/ui/button";

interface ActionToolbarProps {
    isExporting: boolean;
    isSaving: boolean;
    isDeleting: boolean;
    hasDraft: boolean;
    completionPercentage: number;
    onExportPDF: () => void;
    onSave: () => void;
    onDelete: () => void;
    user?: any;
}

export function CoverLetterActionToolbar({
    isExporting,
    isSaving,
    isDeleting,
    hasDraft,
    completionPercentage,
    onExportPDF,
    onSave,
    onDelete,
    user
}: ActionToolbarProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";

    return (
        <div className={`hidden lg:flex h-16 border-b items-center px-8 justify-between backdrop-blur-md z-20 shrink-0 ${isDark ? "border-white/5 bg-black/40" : "border-gray-200 bg-white"}`}>
            <div className="flex items-center gap-6 flex-grow max-w-2xl">
                <div className="flex flex-col gap-1 w-full max-w-md">
                    <div className="flex justify-between items-center mb-1">
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${isDark ? "text-indigo-400" : "text-indigo-500"}`}>Letter Completion</span>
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

            <div className="flex items-center gap-3">
                {user && hasDraft && (
                    <Button
                        onClick={onDelete}
                        disabled={isDeleting}
                        variant="outline"
                        size="icon-sm"
                        className={`hover:text-red-400 ${isDark ? "text-slate-400" : "text-gray-500 hover:text-red-500"}`}
                        title="Delete"
                    >
                        {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </Button>
                )}
                <Button
                    onClick={onExportPDF}
                    disabled={isExporting}
                    variant="outline"
                    size="sm"
                    className="uppercase tracking-wider font-bold text-[11px]"
                >
                    <Download size={14} className="text-indigo-400" />
                    {isExporting ? "Exporting..." : "Export PDF"}
                </Button>
                {user && (
                    <Button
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
                )}
            </div>
        </div>
    );
}
