import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import ConsentScripts from "./components/ConsentScripts";
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from "./lib/seo";
import Script from "next/script";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "RezLens | Free AI Resume Score & ATS Checker",
  description:
    "Analyze your resume with AI. Get instant ATS scores, keyword optimization tips, and expert feedback to land your dream job.",
  keywords: [
    "resume analyzer",
    "ATS checker",
    "resume score",
    "AI resume review",
  ],
  openGraph: {
    title: "RezLens | Free AI Resume Score & ATS Checker",
    description:
      "Analyze your resume with AI. Get instant ATS scores and expert feedback.",
    url: "/",
    siteName: SITE_NAME,
    type: "website",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "RezLens | Free AI Resume Score & ATS Checker",
    description:
      "Analyze your resume with AI. Get instant ATS scores and expert feedback.",
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
      <Script
        id="adsense-script"
        src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5666590715302794"
        strategy="beforeInteractive"
        crossOrigin="anonymous"
      />
        <meta
          name="google-site-verification"
          content="-wrEiFx17QF78Lo7-SMJEq-m35YcLaiEJru2-U4h-gI"
        />

        <link rel="icon" href="/RezLens.png" type="image/png" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM Context" />
      </head>

      <body>
        <Providers>{children}</Providers>
        <ConsentScripts />
      </body>
    </html>
  );
}