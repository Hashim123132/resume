import Link from "next/link";
import DarkModeToggle from "./DarkModeToggle";
import { useTheme } from "next-themes";
import { Menu, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface NavbarProps {
  user: any;
  handleLogout: () => void;
}

const Navbar = ({ user, handleLogout }: NavbarProps) => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
          currentTheme === "dark"
            ? "bg-zinc-900/40 backdrop-blur-xl border-b border-white/5"
            : "bg-white/70 backdrop-blur-xl border-b border-gray-200/50"
        }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center h-16">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img src="/RezLens.png" alt="RezLens" className="w-7 h-7 object-contain" />
            <span className={`text-xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>RezLens</span>
          </Link>

          <div className="hidden md:flex items-center gap-6 ml-auto">
            <Link href="/#features" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              Features
            </Link>
            <Link href="/#how-it-works" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              How It Works
            </Link>
            <Link href="/templates" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              Templates
            </Link>
            <Link href="/pricing" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              Pricing
            </Link>
            <Link href="/case-studies" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              Case Studies
            </Link>
            <Link href="/blog" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              Blog
            </Link>
            <Link href="/whats-new" className={`text-sm transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}>
              What's New?
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-3 ml-4">
            <DarkModeToggle />
            {user ? (
              <>
                <Button
                  onClick={() => router.push("/dashboard")}
                  variant="outline"
                  className={currentTheme === "dark" ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-gray-300 text-gray-700 hover:bg-gray-100"}
                >
                  Dashboard
                </Button>
              </>
            ) : (
              <>
                <Link href="/auth">
                  <Button variant="ghost" className={currentTheme === "dark" ? "text-zinc-300 hover:text-white" : "text-gray-600 hover:text-gray-900"}>
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth">
                  <Button className="bg-indigo-600 hover:bg-indigo-500 text-white">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            className={`md:hidden ml-auto transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`}
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {open && (
        <div className={`md:hidden border-t px-4 py-4 space-y-3 ${currentTheme === "dark" ? "bg-zinc-900/95 backdrop-blur-xl border-zinc-800" : "bg-white/95 backdrop-blur-xl border-gray-200"}`}>
          <Link href="/#features" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            Features
          </Link>
          <Link href="/#how-it-works" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            How It Works
          </Link>
          <Link href="/templates" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            Templates
          </Link>
          <Link href="/pricing" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            Pricing
          </Link>
          <Link href="/case-studies" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            Case Studies
          </Link>
          <Link href="/blog" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            Blog
          </Link>
          <Link href="/whats-new" className={`block py-2 transition-colors ${currentTheme === "dark" ? "text-zinc-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}`} onClick={() => setOpen(false)}>
            What's New?
          </Link>
          <hr className={currentTheme === "dark" ? "border-zinc-800" : "border-gray-200"} />
          {user ? (
            <div className="flex flex-col gap-2 pt-2">
              <Button onClick={() => { router.push("/dashboard"); setOpen(false); }} variant="outline" className="w-full">Dashboard</Button>
              <Button onClick={() => { handleLogout(); setOpen(false); }} className="w-full bg-red-600 hover:bg-red-500 text-white">Log Out</Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2 pt-2">
              <Link href="/auth" onClick={() => setOpen(false)}>
                <Button variant="outline" className={`w-full ${currentTheme === "dark" ? "border-zinc-700" : "border-gray-300"}`}>Sign In</Button>
              </Link>
              <Link href="/auth" onClick={() => setOpen(false)}>
                <Button className="w-full bg-indigo-600 hover:bg-indigo-500 text-white">Get Started</Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
