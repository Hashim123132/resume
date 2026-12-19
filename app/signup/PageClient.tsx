"use client";

import { useRouter } from "next/navigation";
import MinimalNavbar from "~/components/MinimalNavbar";
import { useTheme } from "next-themes";
import { UserPlus } from "lucide-react";
import BottomBar from "~/components/BottomBar";
import { AuthSignupForm } from "~/components/auth";

const Signup = () => {
  const router = useRouter();
  const { theme } = useTheme();

  return (
    <main className={`min-h-screen font-sans selection:bg-indigo-500/30 flex flex-col transition-colors duration-300 ${theme === "dark" ? "bg-zinc-950 text-zinc-100" : "bg-gray-100 text-gray-900"}`}>
      <MinimalNavbar />

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <section
          className={`w-full max-w-md rounded-xl p-6 sm:p-8 space-y-4 transition-colors duration-300 ${
            theme === "dark" ? "bg-zinc-900/50 backdrop-blur-xl border border-zinc-800" : "bg-white border border-gray-200 text-gray-900"
          }`}
        >
          <div className="flex flex-col items-center gap-3 mb-2">
            <div className="p-3 rounded-full bg-indigo-500/10">
              <UserPlus className="w-6 h-6 text-indigo-400" />
            </div>
            <h1 className={`text-2xl font-bold text-center ${theme === "dark" ? "text-white" : "text-gray-900"}`}>Create Account</h1>
          </div>

          <AuthSignupForm onSwitchToLogin={() => router.push("/auth")} />
        </section>
      </div>
      <BottomBar />
    </main>
  );
};
export default Signup;
