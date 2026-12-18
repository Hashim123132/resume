"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { ChevronDown } from "lucide-react";
import Navbar from "~/components/Navbar";
import BottomBar from "~/components/BottomBar";

const faqs = [
  {
    question: "What is RezLens?",
    answer: "RezLens is an AI-powered resume analysis platform that helps job seekers optimize their resumes for Applicant Tracking Systems (ATS) and human recruiters. We provide instant scoring, detailed feedback, and professionally designed templates."
  },
  {
    question: "How does the resume analysis work?",
    answer: "Upload your resume (PDF or DOCX) and our AI analyzes it against key criteria including formatting, keyword optimization, skills highlighting, and ATS compatibility. You'll receive a detailed score, section-by-section feedback, and actionable suggestions for improvement."
  },
  {
    question: "What is an ATS score?",
    answer: "An ATS (Applicant Tracking System) score measures how well your resume is likely to perform when processed by automated hiring software. Our analysis checks for proper formatting, relevant keywords, section headers, and other factors that affect ATS readability."
  },
  {
    question: "Is there a free version?",
    answer: "Yes! The free plan includes 3 AI credits per day with no subscription required. Each credit covers one analysis or improvement action. Credits reset daily at midnight."
  },
  {
    question: "What resume templates do you offer?",
    answer: "We offer three professionally designed, ATS-friendly resume templates: Jake's Resume (Professional), Harvard Standard (Academic), and Yuan's Resume (Academic). All templates are free to use under open-source licenses."
  },
  {
    question: "How is my data protected?",
    answer: "Your data is stored securely using Supabase. Resumes sent for AI analysis are processed by third-party AI providers (Groq and Google Gemini). These providers may retain data for up to 30 days for system reliability and abuse monitoring, but do not use it to train their models. We do not sell or share your personal information with third parties for marketing purposes. See our Privacy Policy for full details."
  },
  {
    question: "Can I delete my uploaded resumes?",
    answer: "Yes, you can delete your uploaded resumes at any time from your account dashboard. You can also request complete account deletion by contacting us at contact@rezlens.app."
  },
  {
    question: "What payment methods do you accept?",
    answer: "We accept payments through Safepay, which supports major credit/debit cards and various local payment methods in Pakistan. We do not store your card details on our servers."
  },
  {
    question: "What is your refund policy?",
    answer: "Paid plans are not yet available. Once launched, we plan to offer refunds within 30 days of initial purchase if you are unsatisfied. For any billing questions, contact us at contact@rezlens.app."
  },
  {
    question: "Can I use RezLens on mobile?",
    answer: "Yes, RezLens is fully responsive and works on all devices including smartphones and tablets. You can upload resumes, view analysis, and use all features from any device with a web browser."
  }
];

const FAQPage = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    import("~/lib/supabaseClient").then(({ supabase }) => {
      supabase.auth.getUser().then(({ data }) => setUser(data.user));
    });
  }, []);


  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <>
      <Navbar user={user} handleLogout={() => { }} />
      <main className={`transition-colors duration-500 pt-16 min-h-screen ${currentTheme === "dark" ? "bg-black text-gray-200" : "bg-white text-gray-800"}`}>
        <div className="max-w-3xl mx-auto p-8 space-y-6">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold mb-2">Frequently Asked Questions</h1>
            <p className="text-gray-500 dark:text-gray-400">Everything you need to know about RezLens</p>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, index) => (
              <div
                key={index}
                className={`rounded-xl border transition-all ${
                  currentTheme === "dark"
                    ? "border-zinc-800 bg-zinc-900/50"
                    : "border-gray-200 bg-gray-50"
                } ${openIndex === index ? "shadow-md" : ""}`}
              >
                <button
                  onClick={() => toggleFaq(index)}
                  className="w-full flex items-center justify-between p-5 text-left font-medium focus:outline-none"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 transition-transform duration-200 ${
                      openIndex === index ? "rotate-180" : ""
                    } text-gray-500`}
                  />
                </button>
                {openIndex === index && (
                  <div className="px-5 pb-5 text-gray-600 dark:text-gray-400 leading-relaxed border-t dark:border-zinc-800 pt-4">
                    {faq.answer}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="text-center pt-8 pb-4">
            <p className="text-gray-500 dark:text-gray-400">
              Still have questions?{" "}
              <a href="/contactus" className="text-indigo-500 hover:text-indigo-400 underline">
                Contact us
              </a>
            </p>
          </div>
        </div>
        <BottomBar />
      </main>
    </>
  );
};

export default FAQPage;
