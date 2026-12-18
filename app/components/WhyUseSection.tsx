import { CheckCircle} from "lucide-react";

export default function WhyUseSection({ theme }: { theme: string | undefined }) {
    const isDark = theme === "dark";

    return (
        <section className={`py-24 px-6 relative overflow-hidden ${isDark ? "bg-zinc-900/50" : "bg-gray-50"}`}>
            <div className={`absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none ${isDark ? "opacity-10" : "opacity-5"}`}></div>
            <div className="container mx-auto max-w-7xl">
                <div className="text-center mb-16 relative z-10">
                    <h2 className={`text-3xl md:text-5xl font-black mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>
                        Why Use RezLens to Check Your Resume?
                    </h2>
                    <p className={`text-lg ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                        Our free AI resume analyzer helps freshers, students, and professionals pass ATS filters and land more interviews.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">                    {/* Card 1: ATS Optimized Suggestions */}
                    <div className={`p-8 rounded-[2.5rem] flex flex-col group hover:border-indigo-500/50 transition-all duration-500 h-full ${isDark ? "glass-card glow-indigo bg-slate-900/40" : "glass-card-light bg-white border border-gray-200"
                        }`}>
                        <div className={`relative rounded-2xl p-6 mb-8 border aspect-video flex items-center justify-center overflow-hidden ${isDark ? "bg-slate-900/50 border-white/5" : "bg-gray-100 border-gray-200"
                            }`}>
                            <div className="feature-scan-line"></div>
                            <div className={`relative w-28 h-36 rounded-md shadow-xl p-4 flex flex-col gap-2 scale-110 success-pulse ${isDark ? "bg-white" : "bg-white border border-gray-100"
                                }`}>
                                <div className="w-full h-1 bg-slate-200 rounded"></div>
                                <div className="w-full h-1 bg-slate-200 rounded"></div>
                                <div className="w-3/4 h-1 bg-slate-200 rounded"></div>
                                <div className="mt-4 space-y-3">
                                    <div className="relative flex items-center justify-between">
                                        <div className="w-3/4 h-1.5 bg-indigo-100 rounded"></div>
                                        <CheckCircle className="w-4 h-4 text-emerald-500 checkmark-stagger-1" />
                                    </div>
                                    <div className="relative flex items-center justify-between">
                                        <div className="w-1/2 h-1.5 bg-indigo-100 rounded"></div>
                                        <CheckCircle className="w-4 h-4 text-emerald-500 checkmark-stagger-2" />
                                    </div>
                                    <div className="relative flex items-center justify-between">
                                        <div className="w-2/3 h-1.5 bg-indigo-100 rounded"></div>
                                        <CheckCircle className="w-4 h-4 text-emerald-500 checkmark-stagger-3" />
                                    </div>
                                </div>
                            </div>
                            <div className="absolute top-3 left-3 text-[9px] font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2 py-1 rounded">Keywords</div>
                            <div className="absolute bottom-3 right-3 text-[9px] font-bold text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-2 py-1 rounded">Formatting</div>
                            <div className="absolute top-3 right-3 text-[9px] font-bold text-amber-400 uppercase tracking-widest bg-amber-500/10 px-2 py-1 rounded">Readability</div>
                        </div>
                        <h3 className={`text-2xl font-bold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>ATS Optimized Suggestions</h3>
                        <p className={`leading-relaxed ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                            Our ATS checker scans your resume for missing keywords, formatting issues, and readability — so you pass automated screening and reach real recruiters.
                        </p>
                    </div>

                    {/* Card 2: AI-Powered Text Enhancement */}
                    {/* <div className={`p-8 rounded-[2.5rem] flex flex-col group hover:border-indigo-500/50 transition-all duration-500 h-full ${isDark ? "glass-card glow-indigo bg-slate-900/40" : "glass-card-light bg-white border border-gray-200"
                        }`}>
                        <div className={`relative rounded-2xl p-6 mb-8 border aspect-video flex flex-col justify-center gap-4 overflow-hidden ${isDark ? "bg-slate-900/50 border-white/5" : "bg-gray-100 border-gray-200"
                            }`}>
                            <div className={`border rounded-lg p-4 relative ${isDark ? "bg-white/5 border-white/10" : "bg-white border-gray-200 shadow-sm"
                                }`}>
                                <div className="text-[9px] text-slate-500 uppercase font-bold mb-1">Optimizing Bullet...</div>
                                <div className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                    <p className={`text-[12px] font-medium typing-cursor ${isDark ? "text-white" : "text-gray-900"}`}>
                                        <span className="typewriter-simulate">Managed a team</span>
                                    </p>
                                </div>
                            </div>
                            <div className="flex justify-center -my-2 relative z-10">
                                <div className="bg-indigo-600 rounded-full p-1.5 shadow-lg shadow-indigo-500/50">
                                    <Wand2 className="text-white w-4 h-4" />
                                </div>
                            </div>
                            <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-lg p-4">
                                <div className="text-[9px] text-indigo-400/60 uppercase font-bold mb-1">AI Recommendation</div>
                                <div className="flex items-start gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5"></span>
                                    <p className="text-[12px] text-indigo-400 italic opacity-90">Quantify impact with data-driven metrics for 40% more visibility.</p>
                                </div>
                            </div>
                        </div>
                        <h3 className={`text-2xl font-bold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>AI-Powered Text Enhancement</h3>
                        <p className={`leading-relaxed ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                            Transform generic bullet points into high-impact, result-oriented statements with live AI rewriting simulation.
                        </p>
                    </div> */}

                    {/* Card 3: Premium Templates for Free */}
                    <div className={`p-8 rounded-[2.5rem] flex flex-col group hover:border-pink-500/50 transition-all duration-500 h-full ${isDark ? "glass-card glow-pink bg-slate-900/40" : "glass-card-light bg-white border border-gray-200"
                        }`}>
                        <div className={`relative rounded-2xl p-6 mb-8 border aspect-video flex items-center justify-center overflow-hidden ${isDark ? "bg-slate-900/50 border-white/5" : "bg-gray-100 border-gray-200"
                            }`}>
                            <div className="relative flex items-center justify-center w-full h-full">
                                <div className="absolute w-24 h-32 bg-slate-800 border border-slate-700 rounded-md shadow-2xl z-0 card-stack-animate translate-y-2">
                                    <div className="p-2 space-y-2">
                                        <div className="flex gap-2 items-center">
                                            <div className="w-4 h-4 rounded-full bg-emerald-500"></div>
                                            <div className="w-10 h-1.5 bg-slate-600 rounded"></div>
                                        </div>
                                        <div className="w-full h-1 bg-slate-700 rounded"></div>
                                        <div className="w-full h-1 bg-slate-700 rounded"></div>
                                        <div className="w-3/4 h-1 bg-slate-700 rounded"></div>
                                        <div className="mt-4 flex gap-1">
                                            <div className="w-full h-1 bg-emerald-500/20 rounded"></div>
                                        </div>
                                    </div>
                                    <div className="absolute bottom-1 right-1 text-[6px] text-emerald-500 font-bold px-1 uppercase">Modern</div>
                                </div>
                                <div className="absolute w-24 h-32 bg-pink-50 border border-pink-100 rounded-md shadow-2xl z-10 card-stack-animate-right translate-y-1">
                                    <div className="p-2 space-y-2">
                                        <div className="w-full h-4 bg-pink-500/10 rounded mb-2"></div>
                                        <div className="flex gap-1">
                                            <div className="w-3 h-3 rounded bg-pink-400"></div>
                                            <div className="flex-1 space-y-1"><div className="w-full h-1 bg-pink-200 rounded"></div>
                                                <div className="w-1/2 h-1 bg-pink-200 rounded"></div>
                                            </div>
                                        </div>
                                        <div className="w-full h-1 bg-pink-100 rounded"></div>
                                        <div className="w-full h-1 bg-pink-100 rounded"></div>
                                    </div>
                                    <div className="absolute bottom-1 left-1 text-[6px] text-pink-500 font-bold px-1 uppercase">Creative</div>
                                </div>
                                <div className="relative w-28 h-36 bg-white rounded-md shadow-2xl z-20 p-3 scale-105">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="space-y-1"><div className="w-12 h-2.5 bg-slate-800 rounded"></div><div className="w-8 h-1.5 bg-slate-400 rounded"></div></div>
                                        <div className="w-5 h-5 bg-indigo-600 rounded-sm"></div>
                                    </div>
                                    <div className="space-y-2.5 mt-4">
                                        <div className="w-full h-1 bg-slate-100 rounded"></div>
                                        <div className="w-full h-1 bg-slate-100 rounded"></div>
                                        <div className="w-full h-1 bg-slate-100 rounded"></div>
                                        <div className="w-3/4 h-1 bg-slate-100 rounded"></div>
                                    </div>
                                    <div className="absolute bottom-1 right-1 text-[7px] text-slate-400 font-bold px-1 uppercase">Professional</div>
                                </div>
                            </div>
                        </div>
                        <h3 className={`text-2xl font-bold mb-4 ${isDark ? "text-white" : "text-gray-900"}`}>Premium Templates for Free</h3>
                        <p className={`leading-relaxed ${isDark ? "text-slate-400" : "text-gray-600"}`}>
                            Download free ATS-friendly resume templates designed to pass automated screening systems and impress hiring managers.{" "}
                        <span className="text-emerald-500 font-semibold">No login required.</span>
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
