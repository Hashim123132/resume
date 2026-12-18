import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Cover Letter Templates | RezLens",
  description:
    "Free, professional cover letter templates for RezLens, ready to customize in the RezLens cover letter builder and export as a polished PDF.",
  path: "/cover-letter-templates",
});

export default function CoverLetterTemplatesPage() {
  return <PageClient />;
}
