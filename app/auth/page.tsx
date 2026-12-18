import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Sign In | RezLens",
  description: "Sign in to your RezLens account to access your resumes and analyses.",
  path: "/auth",
  noindex: true,
});

export default function AuthPage() {
  return <PageClient />;
}
