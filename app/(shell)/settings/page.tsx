import type { Metadata } from "next";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Account Settings | RezLens",
  description: "Manage your RezLens account settings, profile, and preferences.",
  path: "/settings",
  noindex: true,
});

export default function SettingsPage() {
  return <PageClient />;
}
