"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    Clock,
    User
} from "lucide-react";
import { FaGithub, FaLinkedin, FaInstagram, FaYoutube } from "react-icons/fa";
import { useTheme } from "next-themes";

import BottomBar from "~/components/BottomBar";
import { blogPosts, getBlogPostBySlug } from "~/data/blog";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const markdownComponents: Components = {
    h1: ({ children }) => <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4 mt-10">{children}</h2>,
    h2: ({ children }) => <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 mt-8">{children}</h3>,
    h3: ({ children }) => <h4 className="text-xl font-semibold text-gray-900 dark:text-white mb-3 mt-6">{children}</h4>,
    h4: ({ children }) => <h5 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 mt-5">{children}</h5>,
    p: ({ children }) => <p className="text-gray-700 dark:text-slate-300 leading-relaxed mb-4">{children}</p>,
    a: ({ href, children }) => {
        const internal = !!href?.startsWith("/");
        const className = "text-indigo-500 hover:text-indigo-400 underline underline-offset-2";
        return internal ? (
            <Link href={href!} className={className}>{children}</Link>
        ) : (
            <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>
        );
    },
    ul: ({ children }) => <ul className="list-disc text-gray-700 dark:text-slate-300 my-4 pl-6 space-y-2">{children}</ul>,
    ol: ({ start, children }) => <ol start={start} className="list-decimal text-gray-700 dark:text-slate-300 my-4 pl-6 space-y-2">{children}</ol>,
    li: ({ children }) => <li className="leading-relaxed">{children}</li>,
    strong: ({ children }) => <strong className="font-semibold text-gray-900 dark:text-white">{children}</strong>,
    hr: () => <hr className="my-8 border-gray-200 dark:border-zinc-800" />,
    blockquote: ({ children }) => (
        <blockquote className="my-6 border-l-4 border-indigo-500/50 bg-gray-50 dark:bg-zinc-800/50 rounded-r px-4 py-3 text-gray-700 dark:text-slate-300">
            {children}
        </blockquote>
    ),
    table: ({ children }) => (
        <div className="my-6 overflow-x-auto rounded-lg border border-gray-200 dark:border-zinc-800">
            <table className="w-full text-sm text-left border-collapse">{children}</table>
        </div>
    ),
    thead: ({ children }) => <thead className="bg-gray-50 dark:bg-zinc-800">{children}</thead>,
    tr: ({ children }) => <tr className="border-b border-gray-100 dark:border-zinc-800/60 last:border-b-0 align-top">{children}</tr>,
    th: ({ children }) => (
        <th className="px-4 py-3 font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-zinc-800">{children}</th>
    ),
    td: ({ children }) => <td className="px-4 py-3 text-gray-700 dark:text-slate-300">{children}</td>,
};

export default function BlogPost() {
    const params = useParams();
    const slug = params.slug as string;
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const post = slug ? getBlogPostBySlug(slug) : undefined;


    if (!post) {
        return (
            <>
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
                            <h1 className={`text-2xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                Blog Post Not Found
                            </h1>
                            <Link href="/blog" className={`text-indigo-500 hover:underline mt-4 inline-block`}>
                                Back to Blog
                            </Link>
                    </div>
            </>
        );
    }

    return (
            <>
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                        <Link
                            href="/blog"
                            className={`flex items-center gap-2 mb-8 px-4 py-2 rounded-lg transition-colors ${currentTheme === "dark"
                                ? "text-slate-400 hover:text-white hover:bg-white/5"
                                : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
                                }`}
                        >
                            <ArrowLeft size={20} />
                            Back to Blog
                        </Link>

                        <article className={`rounded-2xl overflow-hidden ${currentTheme === "dark" ? "bg-zinc-900 border border-zinc-800" : "bg-white border border-gray-200"}`}>
                            <img
                                src={post.image}
                                alt={post.title}
                                className="w-full h-64 md:h-96 object-cover"
                            />

                            <div className="p-8 md:p-12">
                                <div className="flex items-center gap-4 mb-6 flex-wrap">
                                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-500/10 text-indigo-500">
                                        {post.category}
                                    </span>
                                    <span className={`flex items-center gap-1 text-sm ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>
                                        <Clock size={14} />
                                        {post.readTime}
                                    </span>
                                </div>

                                <h1 className={`text-3xl md:text-4xl font-bold mb-6 ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                    {post.title}
                                </h1>

                                <div className={`flex items-center gap-2 mb-8 pb-8 border-b ${currentTheme === "dark" ? "border-zinc-800" : "border-gray-200"}`}>
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${currentTheme === "dark" ? "bg-zinc-800 text-indigo-400" : "bg-gray-100 text-indigo-600"}`}>
                                        <User size={20} />
                                    </div>
                                    <span className={`font-medium ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                        {post.author}
                                    </span>
                                </div>

                                <div className="max-w-none">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                                        {post.content}
                                    </ReactMarkdown>
                                </div>

                                <div className={`mt-12 pt-8 border-t ${currentTheme === "dark" ? "border-zinc-800" : "border-gray-200"}`}>
                                    <div className="flex items-center justify-between flex-wrap gap-4">
                                        <span className={`font-medium ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>
                                            Follow us
                                        </span>
                                        <div className="flex items-center gap-3">
                                            <a
                                                href="https://github.com/Hashim123132"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`p-3 rounded-lg transition-colors ${currentTheme === "dark" ? "bg-zinc-800 hover:bg-indigo-500/20 text-slate-400" : "bg-gray-100 hover:bg-indigo-50 text-gray-600"}`}
                                            >
                                                <FaGithub size={20} />
                                            </a>
                                            <a
                                                href="https://www.linkedin.com/in/hashimumar/"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`p-3 rounded-lg transition-colors ${currentTheme === "dark" ? "bg-zinc-800 hover:bg-indigo-500/20 text-slate-400" : "bg-gray-100 hover:bg-indigo-50 text-gray-600"}`}
                                            >
                                                <FaLinkedin size={20} />
                                            </a>
                                            <a
                                                href="https://www.instagram.com/hashimcodes/"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`p-3 rounded-lg transition-colors ${currentTheme === "dark" ? "bg-zinc-800 hover:bg-indigo-500/20 text-slate-400" : "bg-gray-100 hover:bg-indigo-50 text-gray-600"}`}
                                            >
                                                <FaInstagram size={20} />
                                            </a>
                                            <a
                                                href="https://www.youtube.com/@HashimUmar-q1c"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`p-3 rounded-lg transition-colors ${currentTheme === "dark" ? "bg-zinc-800 hover:bg-indigo-500/20 text-slate-400" : "bg-gray-100 hover:bg-indigo-50 text-gray-600"}`}
                                            >
                                                <FaYoutube size={20} />
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </article>
                    </div>
            <div className={`py-8 px-4 text-center border-t dark:border-zinc-800 ${currentTheme === "dark" ? "bg-black" : "bg-gray-50"}`}>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Have questions or suggestions? Email us at{" "}
                <a href="mailto:contact@rezlens.app" className="text-indigo-400 hover:text-indigo-300 underline">
                  contact@rezlens.app
                </a>
              </p>
            </div>
            <BottomBar />
            </>
    );
}
