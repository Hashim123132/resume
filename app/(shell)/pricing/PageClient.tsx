"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import DarkModeToggle from "~/components/DarkModeToggle";
import { useTheme } from "next-themes";
import { Button } from "~/components/ui/button";
import { Check, Sparkles, Zap, Building2, Home, Plus, FileEdit, Layout, FileText, Settings, CreditCard, Search, Target, Wand2, Download, Link as LinkIcon, Loader2, Info, X } from "lucide-react";
import BottomBar from "~/components/BottomBar";
import { useAnnouncement } from "~/components/WelcomeDialog";
import { isPastEndDate, isDismissed, dismissAnnouncement } from "~/lib/announcement";

function PricingContent() {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const [user, setUser] = useState<any>(null);
  const router = useRouter();
  const { openAnnouncement } = useAnnouncement();

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const showBanner = !isPastEndDate() && !isDismissed() && !bannerDismissed;

  // Display-only billing toggle: changes the advertised price, never checkout.
  const [billing, setBilling] = useState<"month" | "year">("month");

  // Paid plans (Pro / Premium) are not yet purchasable — checkout is blocked.
  const PAID_PLANS_COMING_SOON = true;


  // Get user session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
      }
    });
  }, []);

  // Auto-start checkout if redirected back with a plan param.
  // Read from window.location inside the effect so the page can be
  // server-rendered in full (useSearchParams would force a client-only
  // prerender fallback shell in the initial HTML).
  useEffect(() => {
    const planParam = new URLSearchParams(window.location.search).get("plan");
    if (planParam && (planParam === "pro" || planParam === "premium")) {
      if (typeof window !== 'undefined') {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, "", cleanUrl);
      }
      if (PAID_PLANS_COMING_SOON) return;
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          handleCheckout(planParam);
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

    const [checkoutPlan, setCheckoutPlan] = useState<string | null>(null);
    const [checkoutLoading, setCheckoutLoading] = useState(false);
    const [checkoutError, setCheckoutError] = useState("");
    const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

    const handleCheckout = async (plan: string) => {
        if (PAID_PLANS_COMING_SOON && (plan === "pro" || plan === "premium")) {
          return;
        }

        setCheckoutPlan(plan);
        setCheckoutLoading(true);
        setCheckoutError("");

        try {
            const session = await supabase.auth.getSession();
            const currentUser = session.data.session?.user;

            if (!currentUser) {
                router.push(`/auth?next=/pricing&plan=${plan}`);
                return;
            }

            const res = await fetch(`${API_URL}/.netlify/functions/createCheckout`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    plan,
                    userId: currentUser.id,
                    email: currentUser.email,
                }),
            });

            const data = await res.json();
            if (!res.ok || data.error) throw new Error(data.error || "Failed to start checkout");

            window.location.href = data.checkoutUrl;
        } catch (err: any) {
            setCheckoutError(err.message);
            setCheckoutLoading(false);
            setCheckoutPlan(null);
        }
    };

    const plans = [
    {
      name: "Free",
      description: "For job seekers starting out",
      icon: Zap,
      price: 0,
      priceSuffix: "/mo",
      priceNote: null,
      features: [
        "3 AI Credits / day",
        "AI Resume Builder",
        "ATS Resume Analysis",
        "AI Resume Tailoring",
        "Professional Resume Templates",
        "Professional Cover Letter Templates",
        "PDF Export",
      ],
      cta: "Free Forever",
      ctaAction: () => {
        if (user) {
          router.push("/dashboard");
        } else {
          router.push("/auth");
        }
      },
      popular: false,
      disabled: false,
      comingSoon: false,
    },
    {
      name: "Pro",
      description: billing === "month" ? "$10 / month" : "$84 / year",
      icon: Sparkles,
      price: billing === "month" ? 10 : 84,
      priceSuffix: billing === "month" ? "/mo" : "/yr",
      priceNote: billing === "month" ? "or $84/year billed annually" : "or $10/month billed monthly",
      features: [
        "30 AI Credits / day",
        "Everything in Free",
        "Ads Free",
        "Priority Support",
      ],
      cta: "Coming Soon",
      ctaAction: () => handleCheckout("pro"),
      popular: true,
      disabled: false,
      comingSoon: true,
    },
    {
      name: "Premium",
      description: billing === "month" ? "$30 / month" : "$180 / year",
      icon: Building2,
      price: billing === "month" ? 30 : 180,
      priceSuffix: billing === "month" ? "/mo" : "/yr",
      priceNote: billing === "month" ? "or $180/year billed annually" : "or $30/month billed monthly",
      features: [
        "100 AI Credits / days",
        "Everything in Pro",
        "Highest AI Limits",
        "Early Access to New Features",
        "Priority Feature Requests",
      ],
      cta: "Coming Soon",
      ctaAction: () => handleCheckout("premium"),
      popular: false,
      disabled: false,
      comingSoon: true,
    },
  ];

  return (
    <>
      <div className={`h-[calc(100vh-4rem)] flex flex-col overflow-hidden ${currentTheme === "dark" ? "bg-black text-white" : "bg-gray-50 text-gray-900"}`}>
          {/* Desktop Header */}


        {/* Pricing Content */}
        <div className="flex-grow overflow-y-auto custom-scrollbar pb-24 lg:pb-0">
         <header className={`hidden lg:flex h-20 border-b items-center px-10 justify-between backdrop-blur-md z-20 shrink-0 ${currentTheme === "dark" ? "border-white/5 bg-black/40" : "border-gray-200 bg-gray-50/80"}`}>
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${currentTheme === "dark" ? "bg-indigo-500/10" : "bg-indigo-50"}`}>
                <CreditCard size={20} className="text-indigo-500" />
              </div>
              <h2 className={`text-lg font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>Pricing</h2>
            </div>

          </header>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            {/* Announcement Banner */}
            {showBanner && (
              <div className={`mb-8 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                currentTheme === "dark"
                  ? "border-indigo-500/30 bg-indigo-950/30"
                  : "border-indigo-200 bg-indigo-50"
              }`}>
                <Info className={`mt-0.5 size-5 shrink-0 ${
                  currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
                }`} />
                <div className="flex-1">
                  <p className="font-semibold">
                    Ad-supported Free Plan Coming Soon
                  </p>
                  <p className={`mt-1 ${
                    currentTheme === "dark" ? "text-slate-400" : "text-gray-600"
                  }`}>
                    Enjoy the ad-free experience while it lasts. Ads will soon help keep RezLens free for everyone.
                  </p>
                  <button
                    onClick={openAnnouncement}
                    className={`mt-2 text-sm font-medium underline underline-offset-2 ${
                      currentTheme === "dark" ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-700"
                    }`}
                  >
                    Learn more
                  </button>
                </div>
                <button
                  onClick={() => setBannerDismissed(true)}
                  className={`shrink-0 rounded-md p-1 transition-colors ${
                    currentTheme === "dark" ? "hover:bg-zinc-800" : "hover:bg-gray-200"
                  }`}
                >
                  <X className="size-4" />
                </button>
              </div>
            )}

            {/* Header */}
            <div className="text-center mb-12">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
                Elevate Your Career
              </h1>
              <p className={`text-base sm:text-lg max-w-2xl mx-auto ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                Unlock AI-powered resume analysis and builder tools tailored for your success.
              </p>
            </div>

            {/* Paid Plans Notice */}
            <div
              role="status"
              className={`mb-8 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                currentTheme === "dark"
                  ? "border-amber-500/30 bg-amber-950/30"
                  : "border-amber-200 bg-amber-50"
              }`}
            >
              <Info
                className={`mt-0.5 size-5 shrink-0 ${
                  currentTheme === "dark" ? "text-amber-400" : "text-amber-600"
                }`}
              />
              <p className={currentTheme === "dark" ? "text-slate-300" : "text-gray-700"}>
                We're preparing our paid plans. Pro and Premium subscriptions will be available soon.
              </p>
            </div>

            {/* Billing interval toggle (display only — does not start checkout) */}
            <div className="mb-8 flex justify-center">
              <div
                role="group"
                aria-label="Billing interval"
                className={`inline-flex rounded-xl border p-1 ${
                  currentTheme === "dark" ? "border-white/10 bg-white/5" : "border-gray-200 bg-white"
                }`}
              >
                {([
                  ["month", "Monthly"],
                  ["year", "Annual"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setBilling(key)}
                    aria-pressed={billing === key}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                      billing === key
                        ? "bg-indigo-600 text-white"
                        : currentTheme === "dark"
                          ? "text-slate-400 hover:text-white"
                          : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pricing Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {plans.map((plan) => {
                const Icon = plan.icon;
                const price = plan.price;

                return (
                  <div
                    key={plan.name}
                    className={`relative rounded-2xl p-6 lg:p-8 transition-all duration-300 ${plan.disabled
                      ? `${currentTheme === "dark" ? "bg-white/5 border border-white/10 opacity-50" : "bg-gray-100 border border-gray-200 opacity-60"}`
                      : plan.popular
                        ? `${currentTheme === "dark" ? "bg-indigo-500/10 border-2 border-indigo-500/50" : "bg-indigo-50 border-2 border-indigo-500"} shadow-xl shadow-indigo-500/10 hover:scale-[1.02]`
                        : `${currentTheme === "dark" ? "bg-white/5 border border-white/10" : "bg-white border border-gray-200"} hover:shadow-lg hover:scale-[1.02]`
                      }`}
                  >


                    {/* Popular Badge */}
                    {plan.popular && !plan.disabled && (
                      <div className="absolute -top-px left-1/2 -translate-x-1/2">
                        <div className="bg-indigo-600 text-white text-[10px] font-extrabold px-4 py-1 rounded-b-lg uppercase tracking-widest">
                          Best Value
                        </div>
                      </div>
                    )}

                    {/* Plan Header */}
                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-2">
                        <div className={`p-2 rounded-lg ${plan.popular ? "bg-indigo-500/20" : currentTheme === "dark" ? "bg-white/10" : "bg-gray-100"}`}>
                          <Icon size={20} className={plan.popular ? "text-indigo-500" : currentTheme === "dark" ? "text-slate-400" : "text-gray-600"} />
                        </div>
                        <h3 className="text-xl font-bold">{plan.name}</h3>
                        {plan.comingSoon && (
                          <span
                            className={`ml-1 inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                              currentTheme === "dark"
                                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                : "bg-amber-100 text-amber-700 border border-amber-300"
                            }`}
                          >
                            Coming Soon
                          </span>
                        )}
                      </div>
                      <p className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                        {plan.description}
                      </p>
                    </div>

                    {/* Price */}
                    <div className="mb-6">
                      {price !== null ? (
                        <>
                          <div className="flex items-baseline gap-1">
                            <span className="text-sm font-medium text-slate-500">$</span>
                            <span className="text-4xl lg:text-5xl font-extrabold">{price.toLocaleString("en-US")}</span>
                            <span className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-500"}`}>
                              {plan.priceSuffix}
                            </span>
                          </div>
                          {plan.priceNote && (
                            <p className={`mt-1.5 text-xs ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>
                              {plan.priceNote}
                            </p>
                          )}
                        </>
                      ) : (
                        <div className="text-3xl lg:text-4xl font-extrabold tracking-tight">
                          Custom
                        </div>
                      )}

                    </div>

                    {/* Features */}
                    <ul className="space-y-3 mb-8">
                      {plan.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-3">
                          <div className={`mt-0.5 shrink-0 ${plan.popular ? "text-indigo-500" : "text-emerald-500"}`}>
                            <Check size={18} strokeWidth={2.5} />
                          </div>
                          <span className={`text-sm ${currentTheme === "dark" ? "text-slate-300" : "text-gray-600"}`}>
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {/* CTA Button */}
                    <button
                      type="button"
                      onClick={plan.comingSoon ? undefined : plan.ctaAction}
                      disabled={plan.disabled || plan.comingSoon || checkoutLoading}
                      aria-disabled={plan.disabled || plan.comingSoon}
                      className={`w-full py-3.5 rounded-xl font-bold text-sm transition-all duration-200 ${
                        plan.disabled || plan.comingSoon
                          ? currentTheme === "dark"
                            ? "bg-white/5 text-slate-500 border border-white/10 cursor-not-allowed"
                            : "bg-gray-200 text-gray-400 border border-gray-300 cursor-not-allowed"
                          : plan.popular
                            ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40"
                            : currentTheme === "dark"
                              ? "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                              : "bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200"
                      }`}
                    >
                      {checkoutLoading && checkoutPlan === plan.name.toLowerCase() ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 size={18} className="animate-spin" />
                          Redirecting...
                        </span>
                      ) : (
                        plan.cta
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Trust Footer */}
            <div className="mt-16 text-center">
              
                <div className={`max-w-2xl mx-auto mb-6 p-4 rounded-xl border ${currentTheme === "dark" ? "bg-white/5 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                  <p className={`text-sm text-left ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                    Paid plans renew automatically each billing period at the displayed price until cancelled. You can cancel at any time. By subscribing, you agree to our{" "}
                    <a href="/terms-of-service" target="_blank" rel="noopener noreferrer" className="underline text-indigo-400 hover:text-indigo-300">
                      Terms of Service
                    </a>
                    {" "}and{" "}
                    <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="underline text-indigo-400 hover:text-indigo-300">
                      Privacy Policy
                    </a>.
                    For assistance, contact{" "}
                    <a href="mailto:contact@rezlens.app" className="underline text-indigo-400 hover:text-indigo-300">
                      contact@rezlens.app
                    </a>.
                  </p>
                </div>

              <div className={`flex justify-center items-center gap-8 mb-6 ${currentTheme === "dark" ? "text-slate-600" : "text-gray-400"}`}>
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z" />
                </svg>
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                </svg>
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                </svg>
              </div>
              <p className={`text-xs ${currentTheme === "dark" ? "text-slate-500" : "text-gray-500"}`}>
                All plans include a 30-day money-back guarantee. Cancel anytime.
              </p>
            </div>

            {/* Core Services */}
            <div className="mt-20">
              <div className="text-center mb-12">
                <h2 className="text-2xl lg:text-3xl font-bold mb-4">Core Services</h2>
                <p className={`text-base sm:text-lg max-w-2xl mx-auto ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>
                  Everything you need to build, analyze, and share professional resumes
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                {[
                  { icon: Search, title: "AI Resume Analysis", description: "Get detailed AI-powered feedback on your resume content and structure" },
                  { icon: Target, title: "ATS Resume Score Checker", description: "Check how well your resume passes Applicant Tracking Systems" },
                  { icon: Wand2, title: "AI Resume Improvement", description: "Let AI rewrite and optimize each section of your resume" },
                  { icon: FileEdit, title: "Resume Builder", description: "Build a professional resume step-by-step with guided inputs" },
                  { icon: Layout, title: "Professional Templates", description: "Choose from beautifully designed ATS-friendly templates" },
                  { icon: FileText, title: "AI Cover Letter Generator", description: "Generate tailored cover letters powered by AI" },
                  { icon: Download, title: "Export PDF", description: "Export your resume as a PDF instantly" },
                ].map((service, idx) => {
                  const ServiceIcon = service.icon;
                  return (
                    <div
                      key={idx}
                      className={`p-5 lg:p-6 rounded-xl transition-all duration-200 hover:scale-[1.02] ${currentTheme === "dark" ? "bg-white/5 border border-white/10 hover:bg-white/10" : "bg-white border border-gray-200 hover:shadow-md"}`}
                    >
                      <div className={`p-2.5 rounded-lg w-fit mb-4 ${currentTheme === "dark" ? "bg-indigo-500/10" : "bg-indigo-50"}`}>
                        <ServiceIcon size={22} className="text-indigo-500" />
                      </div>
                      <h3 className="font-bold text-sm lg:text-base mb-1.5">{service.title}</h3>
                      <p className={`text-xs lg:text-sm leading-relaxed ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>{service.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* FAQ Section */}
            <div className="mt-20">
              <h2 className="text-2xl lg:text-3xl font-bold text-center mb-12">Frequently Asked Questions</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                {[
                  {
                    q: "Is beta access free?",
                    a: "Yes! The free plan includes 3 AI credits per day with no subscription required."
                  },
                  {
                    q: "How do subscriptions work?",
                    a: "Paid plans will bill monthly or annually and renew automatically unless cancelled. Pro and Premium subscriptions are not available yet. You can cancel by contacting us at contact@rezlens.app."
                  },
                  {
                    q: "How do I contact you?",
                    a: "We'd love to hear from you! Use our Contact Us page to share your thoughts, questions, or feedback and help us improve."
                  },
                  {
                    q: "Can I invite others to try the beta?",
                    a: "Absolutely! Share the app with your network. Each user gets full beta access during this period."
                  },
                ].map((faq, idx) => (
                  <div
                    key={idx}
                    className={`p-6 rounded-xl ${currentTheme === "dark" ? "bg-white/5 border border-white/10" : "bg-white border border-gray-200"}`}
                  >
                    <h3 className="font-bold mb-2">{faq.q}</h3>
                    <p className={`text-sm ${currentTheme === "dark" ? "text-slate-400" : "text-gray-600"}`}>{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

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
                className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-slate-400 hover:text-white" : "text-gray-500 hover:text-gray-900"
                  }`}
              >
                <Layout size={20} />
                <span className="text-[10px] font-medium">Templates</span>
              </Link>

              <Link
                href="/pricing"
                className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors flex-shrink-0 ${currentTheme === "dark" ? "text-indigo-400" : "text-indigo-600"
                  }`}
              >
                <CreditCard size={20} />
                <span className="text-[10px] font-medium">Pricing</span>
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
        <BottomBar />

        {checkoutError && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-xl bg-red-500/90 text-white text-sm font-medium shadow-lg">
            {checkoutError}
            <button onClick={() => setCheckoutError("")} className="ml-3 text-white/70 hover:text-white">&times;</button>
          </div>
        )}
      </div>
    </>
  );
}

export default function PricingPage() {
  return <PricingContent />;
}
