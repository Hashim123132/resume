import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "About Us | RezLens",
  description:
    "Learn about RezLens, the free AI-powered resume analyzer that helps job seekers beat ATS filters, sharpen their resumes, and land more interviews.",
  path: "/aboutus",
});

export default function AboutUsPage() {
  return <PageClient />;
}
