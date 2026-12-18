import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy | RezLens",
  description:
    "How RezLens collects, uses, and protects your information: what we gather, how we use it, data access and deletion, security, and cookies.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return <PageClient />;
}
