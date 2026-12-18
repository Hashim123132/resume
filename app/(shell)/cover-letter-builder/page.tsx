import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Cover Letter Builder | RezLens",
  description:
    "Write a tailored cover letter in minutes with the RezLens cover letter builder. Enter your details, choose a template, and export a polished PDF.",
  path: "/cover-letter-builder",
});

export default function CoverLetterBuilderPage() {
  return <PageClient />;
}
