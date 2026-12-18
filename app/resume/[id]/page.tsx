import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

type Params = { id: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { id } = await params;

  return pageMetadata({
    title: "Resume Analysis | RezLens",
    description:
      "View your AI resume analysis, ATS score, and improvement suggestions inside RezLens.",
    path: `/resume/${id}`,
    noindex: true,
  });
}

export default function ResumeAnalysisPage() {
  return <PageClient />;
}
