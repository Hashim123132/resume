"use client";

import { useRef, useState } from "react";
import BottomBar from "~/components/BottomBar";
import { useTheme } from "next-themes";
import { Mail, MessageSquare, User, Send, CheckCircle, AlertCircle } from "lucide-react";
import {
  SiGithub, SiMeta, SiApple,
  SiTesla, SiAirbnb,
  SiFigma, SiStripe, SiClaude,
} from "react-icons/si";
import { FcGoogle } from "react-icons/fc";
import { FaXTwitter, FaLinkedinIn, FaAmazon } from "react-icons/fa6";

const brandIcons = [
  { Icon: SiGithub, color: "#fff", size: 28, x: "8%", y: "15%", delay: 0 },
  { Icon: FcGoogle, size: 32, x: "85%", y: "12%", delay: 0.3 },
  { Icon: SiMeta, color: "#1877F2", size: 30, x: "10%", y: "60%", delay: 0.6 },
  { Icon: SiApple, color: "#fff", size: 32, x: "82%", y: "50%", delay: 0.9 },
  { Icon: FaAmazon, color: "#FF9900", size: 28, x: "15%", y: "82%", delay: 1.2 },
  { Icon: FaXTwitter, color: "#fff", size: 24, x: "50%", y: "10%", delay: 0.4 },
  { Icon: SiTesla, color: "#E82127", size: 22, x: "88%", y: "75%", delay: 0.7 },
  { Icon: FaLinkedinIn, color: "#0A66C2", size: 28, x: "20%", y: "38%", delay: 1.0 },
  { Icon: SiFigma, color: "#F24E1E", size: 24, x: "72%", y: "62%", delay: 1.3 },
  { Icon: SiStripe, color: "#635BFF", size: 26, x: "75%", y: "28%", delay: 0.8 },
  { Icon: SiClaude, color: "#D97757", size: 26, x: "86%", y: "86%", delay: 1.1 },
];

const ContactUs = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;
  const formRef = useRef<HTMLFormElement>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<null | "success" | "error">(null);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    if (!formRef.current) return;

    const formData = new FormData(formRef.current);

    try {
      const res = await fetch("/.netlify/functions/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name") || "",
          email: formData.get("email") || "",
          message: formData.get("message") || "",
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to send");

      setStatus("success");
      formRef.current?.reset();
    } catch (err) {
      setStatus("error");
    } finally {
      setLoading(false);
    }
  };


  return (
    <main
      className={`relative min-h-screen overflow-hidden transition-colors duration-500 ${
        currentTheme === "dark" ? "bg-black" : "bg-cover"
      }`}
    >
      <div className="absolute inset-0 bg-grid-pattern opacity-30 pointer-events-none" />

      {brandIcons.map(({ Icon, color, size, x, y }, i) => (
        <div
          key={i}
          className="absolute z-[5] pointer-events-none hidden sm:block"
          style={{ left: x, top: y }}
        >
          <Icon size={size} color={color} className="drop-shadow-lg opacity-40" />
        </div>
      ))}

      <div className="relative z-10 min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white dark:bg-zinc-900/80 backdrop-blur-xl rounded-2xl shadow-xl p-8 sm:p-10">
            <div className="flex flex-col items-center gap-4 mb-8">
              <div className="p-4 rounded-full bg-indigo-500/10">
                <Mail className="w-8 h-8 text-indigo-400" />
              </div>
              <h1 className="text-3xl font-bold text-center">Contact Us</h1>
              <p className="text-gray-500 dark:text-gray-400 text-center max-w-md text-base">
                We'd love to hear from you. Send us your questions, suggestions, or feedback.
              </p>
            </div>

            <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col w-full space-y-6">
              <input type="hidden" name="app_name" value="RezLens" />

              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="text"
                  name="name"
                  placeholder="Your Name (optional)"
                  className="w-full py-4 pl-12 pr-4 text-base rounded-xl border dark:border-zinc-700 bg-transparent focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition-all"
                />
              </div>

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <input
                  type="email"
                  name="email"
                  placeholder="Your Email (optional)"
                  className="w-full py-4 pl-12 pr-4 text-base rounded-xl border dark:border-zinc-700 bg-transparent focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition-all"
                />
              </div>

              <div className="relative">
                <MessageSquare className="absolute left-4 top-5 w-5 h-5 text-zinc-400" />
                <textarea
                  name="message"
                  placeholder="Your Message"
                  required
                  className="w-full py-4 pl-12 pr-4 text-base rounded-xl border dark:border-zinc-700 bg-transparent focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 outline-none transition-all resize-none min-h-[180px]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 primary-button flex items-center justify-center gap-2 text-base font-medium"
              >
                {loading ? "Sending..." : <><Send className="w-5 h-5" /> Send Message</>}
              </button>
            </form>

            <div className="mt-6 pt-6 border-t dark:border-zinc-800 text-center space-y-2">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Email us at{" "}
                <a href="mailto:contact@rezlens.app" className="text-indigo-400 hover:text-indigo-300 underline">
                  contact@rezlens.app
                </a>
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Or call us at{" "}
                <a href="tel:03298406074" className="text-indigo-400 hover:text-indigo-300 underline">
                  03298406074
                </a>
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Address: Lahore, Pakistan
              </p> 
            </div>

            {status === "success" && (
              <p className="text-green-500 mt-6 text-center flex items-center justify-center gap-2 text-sm">
                <CheckCircle className="w-5 h-5" /> Message sent successfully!
              </p>
            )}
            {status === "error" && (
              <p className="text-red-500 mt-6 text-center flex items-center justify-center gap-2 text-sm">
                <AlertCircle className="w-5 h-5" /> Something went wrong. Try again later.
              </p>
            )}
        </div>
      </div>
      <BottomBar />
    </main>
  );
};

export default ContactUs;
