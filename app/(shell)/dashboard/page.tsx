import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Dashboard | RezLens",
  description: "Your RezLens dashboard: manage resumes, analyses, and account activity.",
  path: "/dashboard",
  noindex: true,
});

export default function DashboardPage() {
  return <PageClient />;
}
