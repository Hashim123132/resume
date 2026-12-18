import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "RezLens | Free AI Resume Score & ATS Checker",
  description:
    "Analyze your resume with AI. Get instant ATS scores, keyword optimization tips, and expert feedback to land your dream job.",
  path: "/",
});

export default function HomePage() {
  return <PageClient />;
}
