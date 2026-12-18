import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Forgot Password | RezLens",
  description: "Reset your RezLens account password via a secure email link.",
  path: "/forgot-password",
  noindex: true,
});

export default function ForgotPasswordPage() {
  return <PageClient />;
}
