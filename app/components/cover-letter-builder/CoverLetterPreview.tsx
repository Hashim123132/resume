import { Maximize2, X } from "lucide-react";
import { useState } from "react";
import { useTheme } from "next-themes";
import type { CoverLetterState, CoverLetterTemplateStrategy } from "~/templates/types";

interface CoverLetterPreviewProps {
    coverLetterState: CoverLetterState;
    activeTemplate: CoverLetterTemplateStrategy;
}

export function CoverLetterPreview({ coverLetterState, activeTemplate }: CoverLetterPreviewProps) {
    const [showPopup, setShowPopup] = useState(false);
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";

    return (
        <>
            <div className="bg-white w-full h-full">
                <activeTemplate.Preview state={coverLetterState} />
            </div>

            <button
                onClick={() => setShowPopup(true)}
                className={`cursor-pointer fixed bottom-6 right-6 z-40 p-4 rounded-full shadow-lg shadow-black/40 transition-all hover:scale-105 ${isDark ? "bg-white/10 hover:bg-white/20 text-white" : "bg-black/70 hover:bg-black/80 text-white"}`}
                title="Enlarge preview"
            >
                <Maximize2 size={24} />
            </button>

            {showPopup && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 cursor-pointer"
                    onClick={() => setShowPopup(false)}
                >
                    <div
                        className="relative bg-white rounded-xl shadow-2xl overflow-hidden"
                        style={{
                            width: 'min(90vw, 900px)',
                            height: 'min(90vh, 1270px)',
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="absolute top-3 right-3 z-10">
                            <button
                                onClick={() => setShowPopup(false)}
                                className="cursor-pointer p-1.5 rounded-lg bg-white/80 hover:bg-white text-gray-600 hover:text-gray-900 shadow-sm transition-all"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="w-full h-full overflow-y-auto">
                            <activeTemplate.Preview state={coverLetterState} />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}