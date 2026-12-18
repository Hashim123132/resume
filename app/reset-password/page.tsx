import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Reset Password | RezLens",
  description: "Choose a new password for your RezLens account.",
  path: "/reset-password",
  noindex: true,
});

export default function ResetPasswordPage() {
  return <PageClient />;
}
