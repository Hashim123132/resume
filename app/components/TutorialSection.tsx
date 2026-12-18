"use client";

import { useState } from "react";
import { Play, Video } from "lucide-react";

interface TutorialVideo {
    id: string;
    title: string;
    description: string;
}

interface TutorialSectionProps {
    theme: string | undefined;
}

// Add your YouTube video IDs here
// To get a video ID: https://www.youtube.com/watch?v=VIDEO_ID
const tutorialVideos: TutorialVideo[] = [
    {
        id: "WgFbQljsUl4",
        title: "Getting Started with RezLens",
        description: "Learn how to upload your resume, get an instant ATS score, and understand your results in under 1 minute.",
    },

];

function VideoCard({ video, isDark }: { video: TutorialVideo; isDark: boolean }) {
    const [playing, setPlaying] = useState(false);

    return (
        <div
            className={`group rounded-2xl overflow-hidden transition-all duration-300 hover:scale-[1.02] ${isDark
                ? "bg-zinc-900/50 border border-white/10 hover:border-indigo-500/30"
                : "bg-white border border-gray-200 hover:border-indigo-300 shadow-lg hover:shadow-xl"
                }`}
        >
            <div className="relative aspect-video">
                {playing ? (
                    <iframe
                        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
                        title={video.title}
                        className="absolute inset-0 w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                    ></iframe>
                ) : (
                    <button
                        type="button"
                        onClick={() => setPlaying(true)}
                        aria-label={`Play video: ${video.title}`}
                        className="absolute inset-0 w-full h-full block cursor-pointer"
                    >
                        <img
                            src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                            alt={video.title}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center">
                            <span className="w-16 h-16 rounded-full bg-black/50 flex items-center justify-center group-hover:bg-red-600 transition-colors">
                                <Play size={28} className="text-white ml-1" />
                            </span>
                        </span>
                    </button>
                )}
            </div>

            <div className="p-6">
                <h3
                    className={`text-xl font-bold mb-2 ${isDark ? "text-white" : "text-gray-900"
                        }`}
                >
                    {video.title}
                </h3>
                <p
                    className={`text-sm ${isDark ? "text-slate-400" : "text-gray-600"
                        }`}
                >
                    {video.description}
                </p>
            </div>
        </div>
    );
}

export default function TutorialSection({ theme }: TutorialSectionProps) {
    const isDark = theme === "dark";

    // Filter out videos without IDs
    const activeVideos = tutorialVideos.filter((video) => video.id);

    return (
        <section
            id="tutorial-section"
            className={`py-24 px-6 relative overflow-hidden ${isDark ? "bg-black" : "bg-white"
                }`}
        >
            {/* Gradient transitions */}
            <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-zinc-950 to-transparent pointer-events-none z-10"></div>
            <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-zinc-950 to-transparent pointer-events-none z-10"></div>

            {/* Background decoration */}
            <div
                className={`absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full blur-3xl opacity-20 pointer-events-none ${isDark ? "bg-indigo-600" : "bg-indigo-400"
                    }`}
            ></div>

            <div className="container mx-auto max-w-7xl relative z-10">
                {/* Section Header */}
                <div className="text-center mb-16">
                    <div
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold mb-6 ${isDark
                            ? "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                            : "bg-indigo-50 text-indigo-600 border border-indigo-200"
                            }`}
                    >
                        <Video size={18} />
                        <span>Video Tutorials</span>
                    </div>
                    <h2
                        className={`text-3xl md:text-5xl font-black mb-4 ${isDark ? "text-white" : "text-gray-900"
                            }`}
                    >
                       How to Analyze Your Resume with
                        <span
                            className={`block ${isDark
                                ? "text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-indigo-300"
                                : "text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-indigo-500"
                                }`}
                        >
                            RezLens
                        </span>
                    </h2>
                    <p
                        className={`text-lg max-w-2xl mx-auto ${isDark ? "text-slate-400" : "text-gray-600"
                            }`}
                    >
                        Watch our step-by-step guide to upload your resume, get your ATS score, and improve your chances of getting hired.
                    </p>
                </div>

                {/* Video Grid */}
                {activeVideos.length > 0 ? (
                    <div className={`grid gap-8 ${activeVideos.length === 1 ? "grid-cols-1 max-w-3xl mx-auto" : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"}`}>
                        {activeVideos.map((video, index) => (
                            <VideoCard key={index} video={video} isDark={isDark} />
                        ))}
                    </div>
                ) : (
                    /* Placeholder when no videos are added */
                    <div
                        className={`text-center py-16 rounded-2xl border-2 border-dashed ${isDark
                            ? "border-white/10 bg-zinc-900/30"
                            : "border-gray-300 bg-gray-50"
                            }`}
                    >
                        <div
                            className={`w-20 h-20 mx-auto mb-6 rounded-full flex items-center justify-center ${isDark ? "bg-zinc-800" : "bg-white"
                                }`}
                        >
                            <Play
                                size={32}
                                className={isDark ? "text-zinc-600" : "text-gray-400"}
                            />
                        </div>
                        <h3
                            className={`text-xl font-semibold mb-2 ${isDark ? "text-white" : "text-gray-900"
                                }`}
                        >
                            Tutorial Videos Coming Soon
                        </h3>
                        <p
                            className={`max-w-md mx-auto ${isDark ? "text-slate-400" : "text-gray-600"
                                }`}
                        >
                            We're preparing video tutorials to help you get the most out
                            of RezLens. Check back soon!
                        </p>
                        <p
                            className={`mt-4 text-sm ${isDark ? "text-zinc-400" : "text-gray-500"
                                }`}
                        >
                            To add videos, edit{" "}
                            <code
                                className={`px-2 py-1 rounded ${isDark
                                    ? "bg-zinc-800 text-indigo-400"
                                    : "bg-gray-200 text-indigo-600"
                                    }`}
                            >
                                app/components/TutorialSection.tsx
                            </code>{" "}
                            and add YouTube video IDs.
                        </p>
                    </div>
                )}

                {/* CTA */}
                <div className="mt-16 text-center">
                    <p
                        className={`mb-4 ${isDark ? "text-slate-400" : "text-gray-600"}`}
                    >
                        Ready to check your resume against ATS filters?
                    </p>
                    <a
                        href="/upload"
                        className={`inline-flex items-center gap-2 px-8 py-4 rounded-full font-semibold transition-all hover:scale-105 ${isDark
                            ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/25"
                            : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/25"
                            }`}
                    >
                        <Play size={20} />
                        Start Analyzing Now
                    </a>
                </div>
            </div>
        </section>
    );
}
