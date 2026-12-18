import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Resume Builder | RezLens",
  description:
    "Build and refine your resume with AI assistance. RezLens's resume builder helps you edit sections, apply templates, and export a polished PDF.",
  path: "/resume-builder",
});

export default function ResumeBuilderPage() {
  return <PageClient />;
}
