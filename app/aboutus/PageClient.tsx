"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabaseClient";
import Navbar from "~/components/Navbar";
import { useTheme } from "next-themes";
import { CheckCircle, Rocket, Target, TrendingUp, Users, Zap } from "lucide-react";
import BottomBar from "~/components/BottomBar";

export default function AboutUs() {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const [user, setUser] = useState<any>(null);


    useEffect(() => {
        const checkSession = async () => {
            const { data } = await supabase.auth.getSession();
            setUser(data.session?.user ?? null);
        };
        checkSession();

        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    const features = [
        {
            icon: <Zap className="w-8 h-8" />,
            title: "AI-Powered Analysis",
            description: "Get instant feedback, ATS scoring, and improvement suggestions powered by advanced AI technology."
        },
        {
            icon: <Target className="w-8 h-8" />,
            title: "ATS-Friendly Templates",
            description: "Professionally structured templates inspired by Harvard and Jake's Resume formats."
        },
        {
            icon: <CheckCircle className="w-8 h-8" />,
            title: "Daily Free Analysis",
            description: "Everyone deserves access to quality career tools - we provide daily free resume checks."
        },
        {
            icon: <TrendingUp className="w-8 h-8" />,
            title: "Performance & Accuracy",
            description: "Built with performance, accuracy, and usability in mind for the best user experience."
        }
    ];

    const values = [
        {
            icon: <Users className="w-8 h-8" />,
            title: "Accessibility",
            description: "We believe everyone deserves access to quality career tools, regardless of background or location."
        },
        {
            icon: <Rocket className="w-8 h-8" />,
            title: "Innovation",
            description: "Continuously improving our AI technology to provide the best resume analysis possible."
        },
        {
            icon: <Target className="w-8 h-8" />,
            title: "Simplicity",
            description: "Making resume building easy and straightforward without unnecessary complexity."
        }
    ];

    return (
        <>
            <Navbar user={user} handleLogout={async () => await supabase.auth.signOut()} />
            <div className="min-h-screen pt-16 flex flex-col">
                <main
                    className={`flex-grow transition-colors duration-500 ${currentTheme === "dark" ? "bg-black text-gray-100" : "bg-white text-gray-900"
                        }`}
                >

                {/* Hero Section */}
                <section className="relative pt-20 pb-16 overflow-hidden">
                    <div className="container mx-auto px-4 text-center">
                        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight mb-6 bg-gradient-to-r from-indigo-600 to-indigo-500 bg-clip-text text-transparent">
                            About RezLens
                        </h1>
                        <p className="text-lg md:text-xl text-gray-500 dark:text-gray-400 max-w-3xl mx-auto">
                            Empowering job seekers worldwide with AI-powered tools to create better resumes and land more interviews.
                        </p>
                    </div>
                </section>

                {/* Our Story Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        <div className="max-w-4xl mx-auto">
                            <h2 className="text-3xl md:text-4xl font-bold text-center mb-8">Our Story</h2>
                            <div className={`p-8 rounded-2xl ${currentTheme === "dark" ? "bg-zinc-900" : "bg-gray-50"}`}>
                                <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
                                    RezLens was created to solve a common problem faced by job seekers everywhere:
                                    how to make resumes that actually get noticed by both Applicant Tracking Systems (ATS) and human recruiters.
                                </p>
                                <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
                                    The platform was built to provide a simple, reliable, and effective solution for resume analysis
                                    and resume building. The goal is to make high-quality career tools accessible to students,
                                    fresh graduates, and professionals worldwide.
                                </p>
                                <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed">
                                    What started as a simple idea has grown into a platform actively helping job seekers
                                    improve their chances of landing their dream jobs.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Our Mission Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        <div className="max-w-4xl mx-auto">
                            <h2 className="text-3xl md:text-4xl font-bold text-center mb-8">Our Mission</h2>
                            <div className={`p-8 rounded-2xl border-2 border-indigo-500 ${currentTheme === "dark" ? "bg-zinc-900" : "bg-indigo-50"}`}>
                                <p className="text-xl md:text-2xl font-semibold text-center text-indigo-600 dark:text-indigo-400 mb-4">
                                    Helping job seekers pass ATS filters and land more interviews.
                                </p>
                                <p className="text-lg text-gray-600 dark:text-gray-300 leading-relaxed text-center">
                                    We aim to remove confusion from resume building by offering smart analysis,
                                    structured templates, and easy-to-use tools that guide users toward better hiring outcomes.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* What We Offer Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        <h2 className="text-3xl md:text-4xl font-bold text-center mb-4">What We Offer</h2>
                        <p className="text-lg text-gray-500 dark:text-gray-400 text-center mb-12 max-w-2xl mx-auto">
                            Comprehensive tools designed to help you succeed in your job search
                        </p>

                        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
                            {features.map((feature, index) => (
                                <div
                                    key={index}
                                    className={`p-6 rounded-2xl transition-all hover:shadow-xl ${currentTheme === "dark" ? "bg-zinc-900 hover:bg-zinc-800" : "bg-gray-50 hover:bg-white"} hover:-translate-y-1`}
                                >
                                    <div className="text-indigo-600 dark:text-indigo-400 mb-4">
                                        {feature.icon}
                                    </div>
                                    <h3 className="text-xl font-semibold mb-3">{feature.title}</h3>
                                    <p className="text-gray-600 dark:text-gray-400">
                                        {feature.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Why Choose Us Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        <h2 className="text-3xl md:text-4xl font-bold text-center mb-4">Why RezLens?</h2>
                        <p className="text-lg text-gray-500 dark:text-gray-400 text-center mb-12 max-w-2xl mx-auto">
                            Built with the needs of job seekers in mind
                        </p>

                        <div className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto">
                            {values.map((value, index) => (
                                <div
                                    key={index}
                                    className={`p-6 rounded-2xl text-center ${currentTheme === "dark" ? "bg-zinc-900" : "bg-gray-50"}`}
                                >
                                    <div className="text-indigo-600 dark:text-indigo-400 mb-4 flex justify-center">
                                        {value.icon}
                                    </div>
                                    <h3 className="text-xl font-semibold mb-3">{value.title}</h3>
                                    <p className="text-gray-600 dark:text-gray-400">
                                        {value.description}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Our Vision Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4">
                        <div className="max-w-4xl mx-auto">
                            <h2 className="text-3xl md:text-4xl font-bold text-center mb-8">Our Vision</h2>
                            <div className={`p-8 rounded-2xl ${currentTheme === "dark" ? "bg-gradient-to-br from-zinc-900 to-indigo-900/20" : "bg-gradient-to-br from-indigo-50 to-indigo-50"}`}>
                                <p className="text-xl text-gray-600 dark:text-gray-300 leading-relaxed text-center">
                                    We envision a future where every job seeker has access to smart, affordable,
                                    and easy-to-use career tools, regardless of their background or location.
                                </p>
                                <p className="text-lg text-gray-500 dark:text-gray-400 text-center mt-6">
                                    RezLens is built with the aim of becoming a trusted global platform
                                    for resume optimization and career growth.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* CTA Section */}
                <section className="py-16">
                    <div className="container mx-auto px-4 text-center">
                        <h2 className="text-3xl md:text-4xl font-bold mb-6">Ready to Improve Your Resume?</h2>
                        <p className="text-lg text-gray-500 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
                            Start using our free tools today and take the first step toward landing your dream job.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-4 justify-center">
                            <Link
                                href="/upload"
                                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white text-lg font-semibold rounded-full transition-all shadow-lg hover:shadow-indigo-500/30"
                            >
                                Analyze My Resume
                            </Link>
                            <Link
                                href="/templates"
                                className="px-8 py-4 bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 border-2 border-indigo-600 dark:border-indigo-400 text-lg font-semibold rounded-full transition-all hover:bg-indigo-50 dark:hover:bg-zinc-700"
                            >
                                View Templates
                            </Link>
                        </div>
                    </div>
                </section>

                    <BottomBar />
                </main>
            </div>
        </>
    );
}
