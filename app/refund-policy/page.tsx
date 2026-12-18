import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Refund Policy | RezLens",
  description:
    "How to request a refund from RezLens: what information to include, how we review refund requests, and how to reach our support team.",
  path: "/refund-policy",
});

export default function RefundPolicyPage() {
  return <PageClient />;
}
