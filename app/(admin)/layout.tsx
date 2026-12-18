import type { Metadata } from "next";
import AdminChrome from "./AdminChrome";

// The console is private; keep it out of search results and referrer leaks.
export const metadata: Metadata = {
  title: "RezLens Admin",
  robots: { index: false, follow: false, noarchive: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminChrome>{children}</AdminChrome>;
}
