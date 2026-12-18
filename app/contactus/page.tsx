import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us | RezLens",
  description:
    "Get in touch with the RezLens team. Send us a message about resume analysis, templates, billing, partnerships, or anything else.",
  path: "/contactus",
});

export default function ContactUsPage() {
  return <PageClient />;
}
