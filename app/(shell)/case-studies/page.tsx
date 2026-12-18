import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Case Studies | RezLens",
  description:
    "In-depth product and engineering case studies from the maker of RezLens, covering architecture decisions, results, and lessons learned.",
  path: "/case-studies",
});

export default function CaseStudiesIndexPage() {
  return <PageClient />;
}
