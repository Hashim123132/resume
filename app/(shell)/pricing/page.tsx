import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Pricing & Plans | RezLens",
  description:
    "See what's included with RezLens. Start free with daily AI resume analyses and ATS scoring, and preview the premium features coming next.",
  path: "/pricing",
});

export default function PricingPage() {
  return <PageClient />;
}
