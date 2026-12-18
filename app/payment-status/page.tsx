import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Payment Status | RezLens",
  description: "Check the status of your RezLens payment or subscription checkout.",
  path: "/payment-status",
  noindex: true,
});

export default function PaymentStatusPage() {
  return <PageClient />;
}
