import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Create Your Account | RezLens",
  description: "Create a free RezLens account to analyze resumes and track your progress.",
  path: "/signup",
  noindex: true,
});

export default function SignupPage() {
  return <PageClient />;
}
