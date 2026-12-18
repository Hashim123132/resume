# RezLens

**Free AI Resume Score & ATS Checker**

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Netlify-00C7B7?logo=netlify&logoColor=white" alt="Netlify" />
  <img src="https://img.shields.io/badge/GSAP-88CE02?logo=greensock&logoColor=white" alt="GSAP" />
  <img src="https://img.shields.io/badge/Groq-F36F00?logo=groq&logoColor=white" alt="Groq" />
</p>

RezLens is an all-in-one AI-powered career toolkit built for Pakistani students and fresh graduates in software engineering. Upload your resume to receive an instant ATS compatibility score, detailed keyword analysis, and actionable feedback powered by Google Gemini and Groq AI. Use the built-in resume and cover letter builders with professional LaTeX templates to create polished application materials — all free, end to end.

---

## Features

- **AI Resume Analysis** — Upload a PDF and receive a detailed ATS score (0–100) with category badges (Strong / Good Start / Needs Work) and specific suggestions for improvement, tailored to a target job description.
- **Dual AI Providers** — Analysis backed by Google Gemini 2.0 Flash and Groq Llama 3.1 for comprehensive, reliable feedback.
- **Resume Builder** — Interactive WYSIWYG editor with multiple LaTeX templates (Jake's Resume, Harvard, Yuan, Modern). Save drafts, preview in real time, and export to PDF.
- **Cover Letter Builder** — Dedicated builder with academic and corporate cover letter templates, save/export support.
- **Template Gallery** — Browse and select from professionally designed resume and cover letter templates.
- **AI Section Rewriting** — Take the Analyzer's feedback and improve specific resume sections using AI, directly within the same template — no need to start over.
- **User Dashboard** — Central hub to view past analyses, resume scores, and saved drafts.
- **Authentication** — Email/password and Google OAuth via Supabase Auth.
- **Dark / Light Mode** — Theme toggle powered by `next-themes`.
- **Daily Credit System** — Free tier includes 10 analyses per day, tracked server-side.
- **Scroll Animations** — Landing page features GSAP-powered scroll-triggered animations with Lenis smooth scrolling.
- **Mobile Responsive** — Fully responsive design optimized for all screen sizes.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5.8 |
| Build | Turbopack |
| Styling | Tailwind CSS 4, Radix UI, `class-variance-authority`, `tailwind-merge` |
| Animations | GSAP 3, ScrollTrigger, Lenis 1 |
| Font | Geist Sans (`@fontsource/geist-sans`) |
| AI | Google Generative AI (Gemini 2.0 Flash), Groq (Llama 3.1-8B-Instant) |
| Backend / Database | Supabase (Auth, Storage, PostgreSQL) |
| Serverless | Netlify Functions, Netlify Edge Functions |
| PDF | `pdfjs-dist`, `pdf-parse`, `jspdf`, `html2canvas`, `mammoth` |
| File Upload | `react-dropzone` |
| Notifications | `sonner` |
| Icons | `lucide-react`, `react-icons` |

## Background — Why RezLens Exists

Before building RezLens, I went through the resume-writing process myself. I watched videos, followed advice from social media, and still spent far too much time on one thing: choosing a template. Resumes that looked good visually often performed poorly against Applicant Tracking Systems (ATS) — the software companies use to filter resumes before a human ever sees them. There was no easy way to know which was which until it was too late.

I built RezLens to close that gap: a tool that lets someone build a resume using templates chosen for ATS compatibility, and separately, score any resume against a specific job description before they apply.

Existing tools like Teal and Rezi exist, but the gap I saw was access: many strong tools sit behind a paywall in dollars, which is a real barrier for students in Pakistan. That shaped the entire product decision from day one — RezLens had to be free, end to end.

### Why "Free" Was the Hardest Engineering Constraint

The most difficult technical decision on this project wasn't a specific bug — it was designing the entire stack around a single non-negotiable requirement: it had to cost nothing to run, for me and for the user.

That constraint shaped every major choice:

- **Groq** for AI inference — chosen because it offers free API access, a direct trade-off against using a higher-tier model like GPT-4 or Claude.
- **Supabase** for authentication and database — on its free tier.
- **Netlify serverless functions** instead of a traditional backend server — running a persistent Node/Express server has an ongoing cost; serverless functions don't, at least in the early stages.
- **React 19, Next.js 16, Tailwind CSS 4, and Radix UI** on the frontend.

This isn't the MERN stack I usually work in — no MongoDB, no Express server. It's a deliberate departure from my default stack, made because the product's core requirement (free, forever, from day one) ruled out a traditional backend.

## Getting Started

### Prerequisites

- Node.js 20+
- npm
- A Supabase project
- Google Generative AI API key (or Groq API key)

### Installation

```bash
git clone <repo-url>
cd RESUME-ANALYZER
npm install
```

### Environment Variables

Create a `.env` file in the project root (see `.env.example`):

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# AI Providers
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key
NEXT_PUBLIC_GOOGLE_AI_API_KEY=your_google_ai_api_key

# Netlify Functions
ALLOWED_ORIGINS=http://localhost:3000,https://rezlens.app
NEXT_PUBLIC_API_URL=http://localhost:3000/api

# API key encryption — server-side only, never NEXT_PUBLIC_*.
# Base64 of exactly 32 random bytes: openssl rand -base64 32
API_KEY_ENCRYPTION_KEY=your_base64_32_byte_encryption_key

# Resend (contact form)
RESEND_API_KEY=your_resend_api_key

# Google Tag Manager
NEXT_PUBLIC_GTM_ID=your_gtm_id

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Safepay (Production)
SAFEPAY_API_KEY=your_production_api_key
SAFEPAY_WEBHOOK_SECRET=your_production_webhook_secret
FRONTEND_URL=https://rezlens.app

# Lemon Squeezy (subscriptions) — server-side only, never NEXT_PUBLIC_*
LEMONSQUEEZY_API_KEY=your_lemonsqueezy_api_key
LEMONSQUEEZY_STORE_ID=your_lemonsqueezy_store_id
LEMONSQUEEZY_WEBHOOK_SECRET=your_lemonsqueezy_webhook_signing_secret
LEMONSQUEEZY_CHECKOUT_ENABLED=false
LEMONSQUEEZY_VARIANT_PRO_MONTHLY=2241973
LEMONSQUEEZY_VARIANT_PRO_ANNUAL=2231353
LEMONSQUEEZY_VARIANT_PREMIUM_MONTHLY=2242047
LEMONSQUEEZY_VARIANT_PREMIUM_ANNUAL=2231415
```

### Development

```bash
npm run dev
```

The app is available at `http://localhost:3000`. Netlify Functions can be run locally via `npm run netlify`.

### Production Build

```bash
npm run build
```

Output is written to `.next/` (Next.js static export + server bundle).

## Project Structure

```
.
├── app/                              # Next.js App Router pages and components
│   ├── aboutus/                      # About page
│   ├── accessibility/                # Accessibility statement
│   ├── auth/                         # Sign in page
│   ├── blog/                         # Blog listing + [slug] post
│   ├── components/                   # Reusable UI components
│   │   ├── ui/                       # Primitive UI (button, dialog, select, etc.)
│   │   ├── resume-builder/          # Resume builder (form, preview, editor, toolbar)
│   │   ├── cover-letter-builder/    # Cover letter builder (form, preview, toolbar)
│   │   ├── BottomBar.tsx            # Site-wide footer
│   │   ├── Navbar.tsx               # Main navigation bar
│   │   ├── Sidebar.tsx              # Dashboard sidebar
│   │   └── ...                      # ATS display, file uploader, score components, etc.
│   ├── contactus/                    # Contact form page
│   ├── cover-letter-builder/         # Cover letter builder page
│   ├── cover-letter-templates/       # Cover letter template gallery
│   ├── dashboard/                    # User dashboard
│   ├── data/                         # Static data (templates, blog posts)
│   ├── faq/                          # FAQ page
│   ├── forgot-password/              # Password reset request
│   ├── hooks/                        # Custom React hooks
│   ├── lib/                          # Utilities (supabase client, PDF helpers, etc.)
│   ├── page.tsx                      # Landing page
│   ├── payment-status/               # Payment confirmation page
│   ├── pricing/                      # Pricing plans page
│   ├── privacy-policy/               # Privacy policy page
│   ├── providers.tsx                 # Client-side providers (theme, toast, etc.)
│   ├── providers/                    # Server-side providers
│   ├── reset-password/               # Password reset action
│   ├── resume-builder/               # Resume builder page
│   ├── resume/                       # Resume analysis results ([id] dynamic route)
│   ├── signup/                       # Registration page
│   ├── templates/                    # Resume template gallery
│   ├── templates/                    # LaTeX template renderers (jake, aline, yuan, modern)
│   ├── terms-of-service/             # Terms of service page
│   └── upload/                       # Resume upload and analysis page
├── netlify/                          # Netlify deployment
│   ├── edge-functions/               # Edge-side API (signup rate limiting)
│   ├── functions/                    # Serverless API endpoints (analyze, improve, export, etc.)
│   └── netlify.toml
├── public/                           # Static assets (fonts, icons, images, robots.txt, sitemap)
├── supabase/                         # Database migrations
├── types/                            # TypeScript declarations
├── lib/                              # Shared utilities (used by functions)
├── package.json
├── next.config.ts
├── tsconfig.json
├── postcss.config.mjs
└── .env.example
```

## Deployment

The project is configured for deployment on **Netlify**.

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod
```

The `netlify.toml` handles build commands, function directories, redirects, and headers automatically. Edge Functions for signup rate limiting run on Netlify's global edge network.

## Lemon Squeezy Subscriptions (implemented, not launched)

Pro and Premium are integrated end-to-end but **intentionally inert**: the
pricing page buttons are disabled and labelled "Coming Soon", and checkout
creation returns `503` unless `LEMONSQUEEZY_CHECKOUT_ENABLED=true`. Nothing has
been deployed or activated by this work.

### Environment variables

| Variable | Purpose | Secret? |
|---|---|---|
| `LEMONSQUEEZY_API_KEY` | Server-side API key used to create checkouts | **Yes** |
| `LEMONSQUEEZY_STORE_ID` | Store that owns the four variants | No |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | HMAC secret for verifying webhook signatures | **Yes** |
| `LEMONSQUEEZY_CHECKOUT_ENABLED` | Kill switch; must be exactly `true` to allow checkout | No |
| `LEMONSQUEEZY_VARIANT_PRO_MONTHLY` | Variant `2241973` — Pro $10/month | No |
| `LEMONSQUEEZY_VARIANT_PRO_ANNUAL` | Variant `2231353` — Pro $84/year | No |
| `LEMONSQUEEZY_VARIANT_PREMIUM_MONTHLY` | Variant `2242047` — Premium $30/month | No |
| `LEMONSQUEEZY_VARIANT_PREMIUM_ANNUAL` | Variant `2231415` — Premium $180/year | No |

The four variant IDs have working defaults in code, so only the first three
variables are strictly required. None of these are exposed to the browser —
they are read inside Netlify Functions at runtime.

### Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/.netlify/functions/lemonsqueezy-create-checkout` (also `/api/lemonsqueezy-create-checkout`) | POST | Creates a checkout for an authenticated user |
| `/.netlify/functions/lemonsqueezy-webhook` (also `/api/lemonsqueezy-webhook`) | POST | Receives signed subscription events |

### Manual setup steps (in order)

1. **Run the migration** `supabase/migrations/0002_lemonsqueezy_subscriptions.sql`
   in the Supabase SQL editor. It only creates two new tables
   (`lemonsqueezy_subscriptions`, `lemonsqueezy_webhook_events`), a
   service-role-only helper function, and RLS policies — no existing table,
   column, or row is modified.
2. **Create the Netlify environment variables** listed above (Site settings →
   Environment variables). Keep the API key and webhook secret as protected
   variables; never commit their values.
3. **Register the webhook** in Lemon Squeezy (Store → Settings → Webhooks):
   - URL: `https://rezlens.app/.netlify/functions/lemonsqueezy-webhook`
   - Secret: same value as `LEMONSQUEEZY_WEBHOOK_SECRET`
   - Events: `subscription_created`, `subscription_updated`,
     `subscription_resumed`, `subscription_paused`, `subscription_unpaused`,
     `subscription_cancelled`, `subscription_expired`,
     `subscription_payment_success`, `subscription_payment_failed`,
     `subscription_payment_recovered`, `subscription_trial_will_end`
4. **Run a test delivery** from the Lemon Squeezy dashboard and confirm the
   function logs show `[ls:webhook] processed: ...` and that a row appears in
   `lemonsqueezy_subscriptions`.
5. **Only when you are ready to sell:** set
   `LEMONSQUEEZY_CHECKOUT_ENABLED=true` and remove the `Coming Soon` state from
   the pricing page buttons (that step is deliberately not done).

### How access is enforced

- `netlify/functions/lib/access.ts` derives the tier from the verified
  subscription rows written by the signed webhook. It is the source of truth
  used by `usage.ts` and the AI functions' daily-limit checks.
- Lemon Squeezy data wins as soon as a row exists for the user; users with no
  Lemon Squeezy rows keep their existing server-maintained tier (e.g. Safepay
  orders), so no current access is removed.
- The webhook writes only `rate_limits.tier` on a user's existing row — it
  never touches resumes, drafts, API keys, or counters.
- Idempotency: `lemonsqueezy_webhook_events` (primary key `event_id`) plus
  upsert-on-`ls_subscription_id` writes make repeated deliveries harmless; a
  failed delivery releases its claim and returns `500` so Lemon Squeezy's retry
  is processed.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run netlify` | Start local Netlify dev environment |
| `npm run typecheck` | Run TypeScript type checking |

## Case Study — Lessons Learned

The core lesson wasn't a specific framework or library — it was that making something genuinely free, from signup through AI usage, is one of the harder constraints to design for as a solo developer. It's easy to build something powerful with unlimited budget. It's a different problem to build something that works well while staying inside free tiers across every service it depends on.

### A Real Technical Problem: Broken PDF Exports

Early on, users downloading resumes from the Builder ran into formatting problems — text would render with font sizes too small or too large, or content would get cut off across the page. This defeated the purpose of the tool: a resume that doesn't render correctly is worse than the time saved building it.

The export process itself splits by device:
- **Desktop:** uses the browser's native `window.print` for reliable, accurate output.
- **Mobile:** uses `html2canvas` to capture the rendered resume, then `jsPDF` to slice it across pages, since mobile browsers don't support native print-to-PDF the same way.

I adjusted how the templates rendered to handle text overflow and fix the sizing issues users were hitting. This is the kind of problem that's easy to overlook in early builds but directly affects whether people trust and reuse the tool.

### Where It Stands

RezLens is in beta with 20+ signed-up users. Some are people I know personally; others found it after I shared it in student WhatsApp groups and don't know me directly. Feedback so far has been informal and mostly positive.

### What's Next

The next major feature is a career roadmap section — not just resume feedback, but a broader starting point for software engineering students who don't know where to begin in their career preparation, with relevant learning material built into the site.

## License

MIT
