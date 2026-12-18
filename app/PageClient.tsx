"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "~/lib/supabaseClient";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import BottomBar from "~/components/BottomBar";
import {
  ArrowRight,
  Sparkles,
  FileText,
  UploadCloud,
  Activity,
  CheckCircle2,
  Menu,
  X,
  Star,
} from "lucide-react";
import FeaturesAnimation from "~/components/FeaturesAnimation";
import TutorialSection from "~/components/TutorialSection";
import { useTheme } from "next-themes";
import DarkModeToggle from "~/components/DarkModeToggle";
import {
  SiGithub, SiMeta, SiApple,
  SiTesla, SiAirbnb,
  SiFigma, SiStripe, SiClaude,
} from "react-icons/si";
import { FcGoogle } from "react-icons/fc";
import { FaAmazon, FaLinkedin, FaXTwitter } from "react-icons/fa6";

function Navbar({ user }: { user: any }) {
  const { theme, systemTheme } = useTheme()
  const currentTheme = theme === "system" ? systemTheme : theme
  const [open, setOpen] = useState(false)
  const router = useRouter()

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 ${currentTheme === "dark" ? "bg-zinc-900/40 backdrop-blur-xl border-b border-white/5" : "bg-white/70 backdrop-blur-xl border-b border-gray-200/50"}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className={`text-xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>RezLens</span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            <a
              href="#features"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              How It Works
            </a>
            <Link
              href="/templates"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              Templates
            </Link>
            <Link
              href="/pricing"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              Pricing
            </Link>
            <Link
              href="/case-studies"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              Case Studies
            </Link>
            <Link
              href="/blog"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              Blog
            </Link>
            <Link
              href="/whats-new"
              className={`text-sm ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            >
              What's New?
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <DarkModeToggle />
            {user ? (
              <Button onClick={() => router.push("/dashboard")}>Dashboard</Button>
            ) : (
              <>
                <Link href="/auth">
                  <Button
                    variant="ghost"
                    className={`${currentTheme === "dark" ? "text-zinc-300 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}
                  >
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth">
                  <Button className="bg-indigo-600 hover:bg-indigo-500 text-white">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            className={`md:hidden ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} transition-colors`}
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {open && (
        <div className={`md:hidden ${currentTheme === "dark" ? "bg-zinc-900/95 backdrop-blur-xl border-t border-zinc-800" : "bg-white/95 backdrop-blur-xl border-t border-gray-200"} px-4 py-4 space-y-3`}>
          <a
            href="#features"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            How It Works
          </a>
          <Link
            href="/templates"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            Templates
          </Link>
          <Link
            href="/pricing"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            Pricing
          </Link>
          <Link
            href="/case-studies"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            Case Studies
          </Link>
          <Link
            href="/blog"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            Blog
          </Link>
          <Link
            href="/whats-new"
            className={`block ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"} py-2 transition-colors`}
            onClick={() => setOpen(false)}
          >
            What's New?
          </Link>
          <div className="pt-2 flex flex-col gap-2">
            {user ? (
              <Button
                onClick={() => {
                  router.push("/dashboard")
                  setOpen(false)
                }}
                className="w-full"
              >
                Dashboard
              </Button>
            ) : (
              <>
                <Link href="/auth" onClick={() => setOpen(false)}>
                  <Button variant="outline" className={`w-full ${currentTheme === "dark" ? "border-zinc-700" : "border-gray-300"}`}>
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth" onClick={() => setOpen(false)}>
                  <Button className="w-full bg-indigo-600 hover:bg-indigo-500 text-white">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}

const brandIcons = [
  { Icon: SiGithub, color: "#fff", size: 32, x: "8%", y: "18%", delay: 0, mobile: true },
  { Icon: FcGoogle, size: 40, x: "78%", y: "12%", delay: 0.3, mobile: true },
  { Icon: SiMeta, color: "#1877F2", size: 36, x: "12%", y: "55%", delay: 0.6, mobile: true },
  { Icon: SiApple, color: "#fff", size: 38, x: "82%", y: "48%", delay: 0.9, mobile: false },
  { Icon: FaAmazon, color: "#FF9900", size: 34, x: "5%", y: "72%", delay: 1.2, mobile: false },
  { Icon: FaXTwitter, color: "#fff", size: 28, x: "50%", y: "8%", delay: 0.4, mobile: true },
  { Icon: SiTesla, color: "#E82127", size: 26, x: "50%", y: "52%", delay: 0.7, mobile: true },
  { Icon: FaLinkedin, color: "#0A66C2", size: 32, x: "20%", y: "38%", delay: 1.0, mobile: false },
  { Icon: SiFigma, color: "#F24E1E", size: 28, x: "72%", y: "62%", delay: 1.3, mobile: false },
  { Icon: SiStripe, color: "#635BFF", size: 30, x: "22%", y: "78%", delay: 0.8, mobile: false },
  { Icon: SiClaude, color: "#D97757", size: 30, x: "86%", y: "86%", delay: 1.1, mobile: false },
]

function HeroSection({ user, currentTheme }: { user: any; currentTheme?: string }) {
  const router = useRouter()
  const contentRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const iconRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from(contentRef.current, {
        y: 60,
        opacity: 0,
        duration: 1,
        ease: "power3.out",
      })

      iconRefs.current.forEach((el, i) => {
        if (!el) return
        gsap.to(el, {
          y: () => gsap.utils.random(-18, 18),
          x: () => gsap.utils.random(-10, 10),
          rotate: () => gsap.utils.random(-12, 12),
          duration: () => gsap.utils.random(2.5, 4),
          delay: brandIcons[i]?.delay ?? 0,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        })
      })
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      className="relative min-h-screen flex items-center pt-20 overflow-hidden"
    >
      <div className="absolute inset-0 hero-glow" />
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.08]" />

      {/* Scattered brand icons */}
      {brandIcons.map(({ Icon, color, size, x, y, mobile }, i) => (
        <div
          key={i}
          ref={(el) => { iconRefs.current[i] = el }}
          aria-hidden="true"
          className={`absolute z-[5] pointer-events-none ${mobile ? "block sm:block" : "hidden sm:block"}`}
          style={{ left: x, top: y }}
        >
          <Icon size={size} color={color} className="drop-shadow-lg" />
        </div>
      ))}

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div ref={contentRef} className="w-full text-center">
          <h1 className={`text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight leading-tight ${currentTheme === "dark" ? "text-white" : "text-gray-900"} mb-6`}>
            Know Your ATS Score.
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-indigo-400 to-indigo-300 bg-clip-text text-transparent">
              Land More Interviews.
            </span>
          </h1>
          <p className={`text-lg sm:text-xl ${currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"} max-w-3xl mx-auto mb-8 leading-relaxed`}>
           RezLens analyzes your resume, uncovers ATS issues, and rewrites every section with AI. Build stronger resumes that get more interviews.            <br /><br />
            
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-base px-8 py-6 h-auto"
              onClick={() => router.push(user ? "/dashboard" : "/auth")}
            >
              {user ? "Go to Dashboard" : "Start Analyzing Now"}
              <ArrowRight size={18} />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className={`${currentTheme === "dark" ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-gray-300 text-gray-700 hover:bg-gray-100"} text-base px-8 py-6 h-auto`}
              onClick={() => router.push("/templates")}
            >
              Browse Templates
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-[75wehpx] gap-y-4">
            <a
              href="https://www.saashub.com/rezlens-app?utm_source=badge&utm_campaign=badge&utm_content=rezlens-app&badge_variant=color&badge_kind=approved"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="https://cdn-b.saashub.com/img/badges/approved-color.png?v=1"
                alt="RezLens.app badge"
                className="block h-auto"
                style={{ maxWidth: "150px" }}
              />
            </a>
            <a
              href="https://nicklaunches.com/products/rezlens/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  currentTheme === "dark"
                    ? "https://nicklaunches.com/badges/featured-dark.png"
                    : "https://nicklaunches.com/badges/featured.png"
                }
                alt="RezLens on Nick Launches"
                width={244}
                height={56}
                className="block h-auto w-[180px] sm:w-[210px] max-w-full"
              />
            </a>
          </div>
          <div className={`mt-6 flex flex-wrap items-center gap-4 justify-center text-sm ${currentTheme === "dark" ? "text-zinc-400" : "text-gray-500"}`}>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              Free Templates
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              No Credit Card Needed
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-emerald-500" />
              Fast Results  
            </span>
          </div>
        </div>
      </div>
      <div className={`absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-b from-transparent pointer-events-none ${
        currentTheme === "dark" ? "to-zinc-950" : "to-white"
      }`} />
    </section>
  )
}

function FeaturesSection({ currentTheme }: { currentTheme?: string }) {
  return (
    <section
      id="features"
      className="relative py-24 lg:py-32 overflow-hidden scroll-mt-16"
    >
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <Badge
            variant="outline"
            className="border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 px-3 py-1 mb-4"
          >
            Features
          </Badge>
          <h2 className={`text-3xl sm:text-4xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"} mb-4`}>
            Everything You Need to Land the Job
          </h2>
          <p className={`${currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"} max-w-2xl mx-auto`}>
            From ATS scoring to detailed content analysis, RezLens gives you
            the tools to optimize your resume like never before.
          </p>
        </div>

        <FeaturesAnimation />
      </div>
    </section>
  )
}

const steps = [
  {
    icon: UploadCloud,
    title: "Upload Your Resume",
    description:
      "Upload your resume in PDF or DOCX format. It takes seconds and works on any device.",
  },
  {
    icon: Activity,
    title: "AI-Powered Analysis",
    description:
      "Our AI scans your resume for ATS compatibility, keyword density, formatting, and content quality.",
  },
  {
    icon: CheckCircle2,
    title: "Get Actionable Results",
    description:
      "Receive a detailed breakdown with scores, missing keywords, and specific recommendations to improve.",
  },
]

function HowItWorksSection({ currentTheme }: { currentTheme?: string }) {
  const sectionRef = useRef<HTMLElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils
        .toArray<HTMLElement>(".step-card")
        .forEach((el, i) => {
          gsap.from(el, {
            scrollTrigger: {
              trigger: el,
              start: "top 85%",
            },
            y: 50,
            opacity: 0,
            duration: 0.7,
            delay: i * 0.2,
            ease: "power2.out",
          })
        })

      if (lineRef.current) {
        gsap.from(lineRef.current, {
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
          },
          scaleX: 0,
          duration: 1.2,
          ease: "power2.inOut",
          transformOrigin: "left center",
        })
      }
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="relative py-24 lg:py-32 overflow-hidden scroll-mt-16"
    >
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.02]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center mb-16">
          <Badge
            variant="outline"
            className="border-indigo-500/20 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 px-3 py-1 mb-4"
          >
            How It Works
          </Badge>
          <h2 className={`text-3xl sm:text-4xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"} mb-4`}>
            Three Simple Steps
          </h2>
          <p className={`${currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"} max-w-2xl mx-auto`}>
            Getting your resume analyzed takes less than a minute.
          </p>
        </div>
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
          <div className="hidden md:block absolute top-8 left-[calc(100%/6+32px)] right-[calc(100%/6+32px)] h-[2px] overflow-hidden z-0">
            <div
              ref={lineRef}
              className="h-full w-full bg-gradient-to-r from-indigo-600/40 via-indigo-500 to-indigo-600/40 rounded-full origin-left"
            />
          </div>
          {steps.map((s, i) => (
            <div
              key={s.title}
              className="step-card flex flex-col items-center text-center relative z-10"
            >
              <div className="mb-6">
                <div className={`w-16 h-16 rounded-full ${currentTheme === "dark" ? "bg-zinc-950" : "bg-white"} border border-indigo-500/20 flex items-center justify-center`}>
                  <s.icon size={28} className="text-indigo-400" />
                </div>
              </div>
              <h3 className={`text-lg font-semibold ${currentTheme === "dark" ? "text-white" : "text-gray-900"} mb-2`}>
                {s.title}
              </h3>
              <p className={`text-sm ${currentTheme === "dark" ? "text-zinc-400" : "text-gray-600"} leading-relaxed max-w-xs`}>
                {s.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  const { theme, systemTheme } = useTheme()
  const currentTheme = theme === "system" ? systemTheme : theme
  const [user, setUser] = useState<any>(null)


  useEffect(() => {
    const checkSession = async () => {
      const { data } = await supabase.auth.getSession()
      setUser(data.session?.user ?? null)
    }
    checkSession()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    const lenis = new Lenis()
    lenis.on("scroll", ScrollTrigger.update)
    gsap.ticker.add((time) => lenis.raf(time * 1000))
    gsap.ticker.lagSmoothing(0)

    // Lenis owns scrolling here and a client-side navigation to /#features never
    // scrolls to a hash on its own, so land on the section explicitly.
    const scrollToHash = () => {
      const id = window.location.hash.slice(1)
      if (!id) return
      const target = document.getElementById(id)
      if (target) lenis.scrollTo(target, { offset: -64 })
    }
    scrollToHash()
    window.addEventListener("hashchange", scrollToHash)

    return () => {
      window.removeEventListener("hashchange", scrollToHash)
      lenis.destroy()
      ScrollTrigger.getAll().forEach((t) => t.kill())
    }
  }, [])

  return (
    <div className={`min-h-screen font-sans selection:bg-indigo-500/30 ${currentTheme === "dark" ? "bg-zinc-950 text-zinc-100" : "bg-white text-gray-900"}`}>
      <Navbar user={user} />
      <main>
        <HeroSection user={user} currentTheme={currentTheme} />
        <FeaturesSection currentTheme={currentTheme} />
        <HowItWorksSection currentTheme={currentTheme} />
        <TutorialSection theme={currentTheme} />
      </main>
      <BottomBar />
    </div>
  )
}
