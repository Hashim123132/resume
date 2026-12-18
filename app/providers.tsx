"use client";

import { ThemeProvider } from "next-themes";
import CookieConsent from "./components/CookieConsent";
import { AnnouncementProvider } from "./components/WelcomeDialog";
import { Toaster } from "sonner";

export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
      <CookieConsent />
      <AnnouncementProvider>
        {children}
      </AnnouncementProvider>
      <Toaster richColors position="top-right" />
    </ThemeProvider>
  );
}
