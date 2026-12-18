import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Upload Resume | RezLens",
  description: "Upload your resume to RezLens and get an instant AI-powered ATS score and feedback.",
  path: "/upload",
  noindex: true,
});

export default function UploadPage() {
  return <PageClient />;
}
