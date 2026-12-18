"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Navbar from "~/components/Navbar";
import BottomBar from "~/components/BottomBar";

const Accessibility = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [user, setUser] = useState<any>(null);
  useEffect(() => {
    import("~/lib/supabaseClient").then(({ supabase }) => {
      supabase.auth.getUser().then(({ data }) => setUser(data.user));
    });
  }, []);


  return (
    <>
      <Navbar user={user} handleLogout={() => { }} />
      <main className={`transition-colors duration-500 pt-16 ${currentTheme === "dark" ? "bg-black text-gray-200" : "bg-white text-gray-800"} bg-dot-pattern`}>

      <div className="max-w-3xl mx-auto p-8 space-y-6">
        <h1 className="text-3xl font-bold mb-2">Accessibility Statement</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Last updated: July 27, 2026</p>

        <p>RezLens is committed to ensuring digital accessibility for all users, including those with disabilities. We aim to make our website and tools usable by everyone, regardless of ability or assistive technology.</p>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">Standards and Compliance</h2>
          <p>We strive to conform to the <strong>Web Content Accessibility Guidelines (WCAG) 2.1 Level AA</strong>. These guidelines define the standards we use to measure and improve our accessibility, covering:</p>
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Perceivable</strong> &mdash; Text alternatives for non-text content, captions for multimedia, and content adaptable to different presentation modes.</li>
            <li><strong>Operable</strong> &mdash; Full keyboard navigation, sufficient time to read and use content, and navigation that is consistent and predictable.</li>
            <li><strong>Understandable</strong> &mdash; Readable text, predictable behavior, and input assistance to help users avoid and correct mistakes.</li>
            <li><strong>Robust</strong> &mdash; Compatibility with current and future assistive technologies, including screen readers.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">What We Have Implemented</h2>
          <ul className="list-disc list-inside space-y-1">
            <li>Semantic HTML structure using landmark elements (<code>&lt;nav&gt;</code>, <code>&lt;main&gt;</code>, <code>&lt;footer&gt;</code>).</li>
            <li>Meaningful alt text on all images.</li>
            <li>Full keyboard navigation with visible focus indicators.</li>
            <li>Properly associated form labels and descriptive error messages.</li>
            <li>Sufficient color contrast across light and dark themes.</li>
            <li>Support for screen readers and other assistive technologies.</li>
            <li>Responsive design that adapts to different viewport sizes and zoom levels.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">Known Limitations</h2>
          <p>We are actively working to address the following areas:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Some third-party widgets (e.g., embedded content) may not be fully accessible.</li>
            <li>AI-generated resume analysis results may not follow structured heading hierarchies in all cases.</li>
            <li>PDF uploads and previews may have accessibility gaps depending on the source file.</li>
          </ul>
          <p className="mt-2">We are committed to improving these areas and welcome feedback to guide our prioritization.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">Feedback and Contact</h2>
          <p>If you encounter any accessibility barriers or have suggestions for improvement, please contact us:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Email: <a href="mailto:contact@rezlens.app" className="underline hover:text-indigo-500">contact@rezlens.app</a></li>
            <li>Phone: 03298406074</li>
          </ul>
          <p className="mt-2">We aim to respond to accessibility feedback within 5 business days.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">Ongoing Efforts</h2>
          <p>Accessibility is an ongoing commitment. We regularly review our pages and features against WCAG 2.1 AA criteria and address issues as part of our development cycle. This statement will be updated as we make progress.</p>
        </section>
      </div>
      <BottomBar />
    </main>
    </>
  );
}
export default Accessibility
