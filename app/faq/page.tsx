import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Frequently Asked Questions | RezLens",
  description:
    "Answers to common questions about RezLens: how AI resume analysis works, what an ATS score means, free plan limits, templates, data privacy, and billing.",
  path: "/faq",
});

export default function FaqPage() {
  return <PageClient />;
}
