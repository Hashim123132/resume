import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Resume Tips & Career Advice Blog | RezLens",
  description:
    "Practical resume writing tips, ATS advice, cover letter guides, interview prep, and career strategies from the RezLens blog.",
  path: "/blog",
});

export default function BlogIndexPage() {
  return <PageClient />;
}
