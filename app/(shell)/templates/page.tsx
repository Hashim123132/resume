import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Resume Templates | RezLens",
  description:
    "Browse free, ATS-friendly resume templates for RezLens, including Jake's Resume, Harvard Standard, and Yuan's Resume designs that recruiters and tracking systems can parse.",
  path: "/templates",
});

export default function TemplatesPage() {
  return <PageClient />;
}
