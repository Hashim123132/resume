import type { Metadata } from "next";
import PageClient from "./PageClient";

export const metadata: Metadata = {
  title: "Gaze Detection Prototype | RezLens",
  description: "Experimental on-device webcam gaze detection prototype.",
  robots: { index: false, follow: false },
};

export default function GazePrototypePage() {
  return <PageClient />;
}
