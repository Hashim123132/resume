import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "What's New | RezLens",
  description:
    "The latest RezLens product updates and feature releases, including new AI tools, improvements, and changes to the app.",
  path: "/whats-new",
});

export default function WhatsNewPage() {
  return <PageClient />;
}
