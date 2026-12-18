import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service | RezLens",
  description:
    "The terms that govern your use of RezLens, including use of the service, privacy, liability, changes to the terms, and how to contact us.",
  path: "/terms-of-service",
});

export default function TermsOfServicePage() {
  return <PageClient />;
}
