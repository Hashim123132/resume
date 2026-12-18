import { ZoomIn, ZoomOut, Maximize2, X } from "lucide-react";
import type { ResumeState, TemplateStrategy } from "~/templates/types";
import { useState } from "react";

interface ResumePreviewProps {
    resumeState: ResumeState;
    sectionOrder: string[];
    activeTemplate: TemplateStrategy;
}

import { useTheme } from "next-themes";

export function ResumePreview({ resumeState, sectionOrder, activeTemplate }: ResumePreviewProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";
    const [showPopup, setShowPopup] = useState(false);

    return (
        <>
            <section className={`w-full h-full p-8 flex justify-center items-start overflow-y-auto custom-scrollbar relative ${isDark ? "bg-black" : "bg-gray-100"}`}>
                <div className="sticky top-0 w-full max-w-[595px]">
                    <div className="flex items-center justify-end mb-6">
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setShowPopup(true)}
                                className={`cursor-pointer p-3 rounded-lg transition-all ${isDark ? "bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white" : "bg-white hover:bg-gray-100 text-gray-500 shadow-sm"}`}
                                title="Enlarge preview"
                            >
                                <Maximize2 size={20} />
                            </button>
                            <button className={`cursor-pointer p-3 rounded-lg transition-all ${isDark ? "bg-white/5 hover:bg-white/10 text-slate-500" : "bg-white hover:bg-gray-100 text-gray-500 shadow-sm"}`}>
                                <ZoomIn size={20} />
                            </button>
                            <button className={`cursor-pointer p-3 rounded-lg transition-all ${isDark ? "bg-white/5 hover:bg-white/10 text-slate-500" : "bg-white hover:bg-gray-100 text-gray-500 shadow-sm"}`}>
                                <ZoomOut size={20} />
for                            </button>
                        </div>
                    </div>

                    <div
                        id="resume-preview-content"
                        className="bg-white w-full rounded overflow-y-auto transform transition-all"
                        style={{
                            aspectRatio: '1/1.41',
                            maxHeight: '85vh'
                        }}
                    >
                        <activeTemplate.Preview state={resumeState} sectionOrder={sectionOrder} />
                    </div>
                </div>
            </section>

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
                            <activeTemplate.Preview state={resumeState} sectionOrder={sectionOrder} />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}