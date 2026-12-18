import type { Metadata } from "next";
import { Suspense } from "react";
import PageClient from "./PageClient";

export const metadata: Metadata = {
  title: "Verification - RezLens",
  robots: { index: false, follow: false },
};

export default function TurnstileChallengePage() {
  return (
    <Suspense fallback={null}>
      <PageClient />
    </Suspense>
  );
}
