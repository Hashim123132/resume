"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "~/components/ui/button";
import { supabase } from "~/lib/supabaseClient";
import {
    Sparkles,
    CheckCircle2,
    FileText,
    Layout,
    Home,
    Plus,
    FileEdit,
    Settings
} from "lucide-react";
import { cn } from "~/lib/utils";
import { useTheme } from "next-themes";
import { JAKE_LATEX, ALINE_LATEX, YUAN_LATEX } from "~/data/templates";
import BottomBar from "~/components/BottomBar";

const TEMPLATES = [
    {
        id: "modern-corporate",
        name: "Jake's Resume",
        author: "Jake Gutierrez",
        license: "MIT",
        tag: "FREE",
        image: "/images/templates/modern-corporate.png",
        latex: JAKE_LATEX,
        category: "Professional"
    },
    {
        id: "academic-standard",
        name: "Harvard Standard",
        author: "Aline R. Antunes",
        license: "LPPL 1.3c",
        tag: "FREE",
        image: "/images/templates/harvard-standard.png",
        latex: ALINE_LATEX,
        category: "Academic"
    },

    {
        id: "yuan-resume",
        name: "Yuan's Resume",
        author: "HF Yuan",
        license: "MIT",
        tag: "FREE",
        image: "/images/templates/yuan-resume.png",
        latex: YUAN_LATEX,
        category: "Academic"
    }

];

export default function Templates() {
    const router = useRouter();
    const [user, setUser] = useState<any>(null);

    const [search, setSearch] = useState("");
    const [activeFilter, setActiveFilter] = useState("All");
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;

    // Get user session without redirect - templates page is now accessible without login
    useEffect(() => {
        const checkSession = async () => {
            const { data } = await supabase.auth.getSession();
            setUser(data.session?.user ?? null);
        };
        checkSession();
    }, []);

    const handleUseTemplate = (template: typeof TEMPLATES[0]) => {
        if (typeof window !== 'undefined') {
            (window as any).__RESUME_NAV_STATE__ = {
                initialLatex: template.latex,
                templateId: template.id
            };
        }
        router.push("/resume-builder");
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        setUser(null);
        router.push("/");
    };

    const filters = ["All", "Professional", "Academic"];
    const filteredTemplates = TEMPLATES.filter(t => {
        const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase());
        const matchesFilter = activeFilter === "All" || t.category === activeFilter;
        return matchesSearch && matchesFilter;
    });

    return (
        <>
          <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden ${currentTheme === "dark" ? "bg-black text-white" : "bg-gray-100 text-gray-900"}`}>
                <div className={`absolute inset-0 bg-[radial-gradient(circle_at_center,#ffffff_1px,transparent_1px)] bg-[size:40px_40px] opacity-[0.03] pointer-events-none`}></div>



               

                <div className="flex-grow overflow-y-auto custom-scrollbar p-4 lg:p-10">
            {/* Desktop Header */}

               <header className={`hidden lg:flex h-20 border-b items-center px-10 backdrop-blur-md z-20 shrink-0 ${currentTheme === "dark" ? "border-white/5 bg-black/40" : "border-gray-200 bg-gray-100/80"}`}>
                    <div className="relative w-full max-w-xl">
                        <input
                            className={`w-full border rounded-2xl pl-4 pr-4 py-3 text-sm focus:ring-2 focus:ring-white/20 outline-none transition-all ${currentTheme === "dark" ? "bg-white/[0.03] border-white/10 text-white placeholder:text-slate-600 hover:bg-white/[0.05]" : "bg-gray-100 border-gray-200 text-gray-900 placeholder:text-gray-500 hover:bg-gray-200"}`}
                            placeholder="Search for ATS-friendly templates..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </header>
                {/* Mobile Header */}
                    <div className={`lg:hidden z-30 px-4 py-3 backdrop-blur-md border-b ${currentTheme === "dark" ? "bg-black/40 border-white/5" : "bg-white border-gray-200"}`}>
                        <div className="relative">
                            <input
                                className={`w-full border rounded-xl pl-4 pr-4 py-2.5 text-sm focus:ring-2 focus:ring-white/20 outline-none transition-all ${currentTheme === "dark" ? "bg-white/[0.03] border-white/10 text-white placeholder:text-slate-600" : "bg-gray-100 border-gray-200 text-gray-900 placeholder:text-gray-500"}`}
                                placeholder="Search templates..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="max-w-7xl mx-auto space-y-8 lg:space-y-12">
                        {/* Title Section */}
                        <div className="space-y-2 lg:space-y-4">
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/templates"
                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${currentTheme === "dark" ? "bg-white/5 border border-white/10 hover:bg-white/10" : "bg-gray-200/50 border border-gray-300 hover:bg-gray-200"}`}
                                >
                                    <Layout size={16} className={currentTheme === "dark" ? "text-slate-400" : "text-gray-600"} />
                                    <span className={`text-xs font-bold uppercase tracking-widest ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>Resumes</span>
                                </Link>
                                <Link
                                    href="/cover-letter-templates"
                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${currentTheme === "dark" ? "bg-white/5 border border-white/10 hover:bg-white/10" : "bg-gray-200/50 border border-gray-300 hover:bg-gray-200"}`}
                                >
                                    <FileText size={16} className={currentTheme === "dark" ? "text-slate-400" : "text-gray-600"} />
                                    <span className={`text-xs font-bold uppercase tracking-widest ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>Cover Letters</span>
                                </Link>
                            </div>
                            <h1 className="text-2xl lg:text-4xl font-black tracking-tighter uppercase">Resume Templates</h1>
                            <p className={`text-sm font-medium tracking-tight max-w-2xl leading-relaxed ${currentTheme === "dark" ? "text-slate-500" : "text-gray-600"}`}>
                                Choose from our collection of professional resume templates designed to support clear formatting and ATS-friendly resumes.                            </p>
                        </div>

                        {/* Filters */}
                        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                            <div className="flex flex-wrap items-center gap-2 lg:gap-3">
                                {filters.map(filter => (
                                    <button
                                        key={filter}
                                        onClick={() => setActiveFilter(filter)}
                                        className={cn(
                                            "cursor-pointer px-4 lg:px-6 py-2 text-[11px] font-black rounded-xl transition-all uppercase tracking-widest border",
                                            activeFilter === filter
                                                ? currentTheme === "dark" ? "bg-white/10 text-white border-white/20" : "bg-gray-900 text-white border-gray-800"
                                                : currentTheme === "dark" ? "bg-white/[0.03] text-slate-500 hover:text-white hover:bg-white/10 border-white/5" : "bg-gray-100 text-gray-600 hover:text-gray-900 hover:bg-gray-200 border-gray-200"
                                        )}
                                    >
                                        {filter === "All" ? "All" : filter}
                                    </button>
                                ))}
                            </div>

                        </div>

                        {/* Templates Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-8">
                            {filteredTemplates.map((template) => (
                                <div key={template.id} className="group relative">
                                    <div className={`aspect-[3/4] rounded-2xl lg:rounded-3xl overflow-hidden shadow-2xl transition-all duration-500 group-hover:-translate-y-2 relative ${currentTheme === "dark" ? "bg-slate-900 border border-white/5 group-hover:shadow-white/5" : "bg-white border border-gray-200 group-hover:shadow-lg"}`}>
                                        <img src={template.image} alt={template.name} className="w-full h-full object-cover grayscale-[0.2] group-hover:grayscale-0 transition-all duration-500" />

                                        {/* Overlay */}
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-8 backdrop-blur-sm">
                                            <button
                                                onClick={() => handleUseTemplate(template)}
                                                className="cursor-pointer w-full py-4 bg-white/10 hover:bg-white/20 text-white text-xs font-black rounded-2xl transition-all shadow-xl shadow-black/40 uppercase tracking-[0.2em] transform translate-y-4 group-hover:translate-y-0 duration-500"
                                            >
                                                Use Template
                                            </button>
                                        </div>

                                        {/* Tag */}
                                        <div className={cn(
                                            "absolute top-4 lg:top-6 right-4 lg:right-6 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest",
                                            template.tag === "POPULAR"
                                                ? currentTheme === "dark" ? "bg-white/15 text-white" : "bg-indigo-600 text-white"
                                                : currentTheme === "dark" ? "bg-slate-900/90 text-slate-400 border border-white/10" : "bg-gray-100 text-gray-600 border border-gray-200"
                                        )}>
                                            {template.tag}
                                        </div>
                                    </div>

                                    <div className="mt-4 lg:mt-6 flex items-start justify-between">
                                        <div>
                                            <h3 className="text-sm font-black tracking-widest uppercase mb-1">{template.name}</h3>
                                            <p className={`text-[10px] font-bold uppercase tracking-tight ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>By {template.author}</p>
                                        </div>
                                        <div className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded ${currentTheme === "dark" ? "text-slate-600 border border-white/5" : "text-gray-400 border border-gray-200"}`}>
                                            {template.license}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Licensing Section */}
                        <div className={`pt-8 lg:pt-10 border-t space-y-4 ${currentTheme === "dark" ? "border-white/5" : "border-gray-200"}`}>
                            <div className="flex items-center gap-6 opacity-30">
                                <span className="text-[11px] font-black uppercase tracking-widest">Attribution</span>
                                <div className={`h-[1px] flex-grow ${currentTheme === "dark" ? "bg-white/10" : "bg-gray-200"}`}></div>
                            </div>

                            <div className="flex flex-col gap-2">
                                <p className={`text-[11px] font-medium leading-relaxed max-w-3xl ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>
                                    Templates in this gallery are distributed under their respective
                                    licenses, including MIT and LPPL 1.3c. You may use and modify
                                    them according to the terms of their respective licenses.
                                </p>

                                <div className="flex items-center gap-2 flex-wrap">
                                    <CheckCircle2 size={12} className={currentTheme === "dark" ? "text-slate-400" : "text-gray-500"} />
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                                        MIT · LPPL 1.3c
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <BottomBar />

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
                            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                                }`}
                        >
                            <FileEdit size={20} />
                            <span className="text-[10px] font-medium">Build</span>
                        </Link>

                        <Link
                            href="/templates"
                            className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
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
          </div>
        </>
    );
}
