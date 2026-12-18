import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMetadata } from "~/lib/seo";
import PageClient from "./PageClient";

export const metadata: Metadata = pageMetadata({
  title: "Unsubscribe | RezLens",
  description: "Unsubscribe from RezLens marketing emails.",
  path: "/unsubscribe",
  noindex: true,
});

export default function UnsubscribePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <PageClient />
    </Suspense>
  );
}
