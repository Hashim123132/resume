import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Accessibility Statement | RezLens",
  description:
    "RezLens's commitment to accessibility: the standards we follow, what we have implemented, known limitations, and how to send us accessibility feedback.",
  path: "/accessibility",
});

export default function AccessibilityPage() {
  return <PageClient />;
}
