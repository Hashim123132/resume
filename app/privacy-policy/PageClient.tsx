"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Navbar from "~/components/Navbar";
import BottomBar from "~/components/BottomBar";

const PrivacyPolicy = () => {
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
        <h1 className="text-3xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Last updated: October 16, 2026</p>

        <p>RezLens (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) respects your privacy. This Privacy Policy explains how we collect, use, and protect your information when you use our website or services.</p>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">1. Information We Collect</h2>
          <p>When you use our app, we may collect the following information:</p>
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Account Information</strong> &ndash; Your first name, last name, email address, and password (if you sign up directly) or Google account information (if you sign in via Google OAuth).</li>
            <li><strong>Resume Data</strong> &ndash; Files you upload (PDFs, documents) to analyze and provide feedback, including company name, job title, and job description you provide for tailored analysis.</li>
            <li><strong>Resume Drafts</strong> &ndash; Resume and cover letter data you create using our builder tools, stored in your account.</li>
            <li><strong>AI Processing</strong> &ndash; To analyze your resume, we send its content to third-party AI service providers (including Groq, Google Gemini, and when you provide your own API key, OpenAI and/or Anthropic). This data is used solely to generate your analysis and is not used by us to train any AI models.</li>
            <li><strong>Usage Information</strong> &ndash; Data about how you use the app, such as features accessed, actions performed, and daily usage counts for rate limiting.</li>
            <li><strong>Contact Form Submissions</strong> &ndash; If you contact us via our contact form, we collect your name, email address, and message content.</li>
            <li><strong>Security Data</strong> &ndash; IP addresses and browser User-Agent information, collected for rate limiting and abuse prevention.</li>
            <li><strong>User-Provided API Keys</strong> &ndash; If you choose to use your own AI provider API key, it is stored securely on our servers to enable your requests. We do not access or use these keys for any other purpose.</li>
            <li><strong>Local Storage</strong> &ndash; We use browser local storage to persist resume drafts, cover letter drafts, cookie consent preferences, and UI state.</li>
            <li><strong>Marketing Preference</strong> &ndash; Whether you have opted in to receive marketing emails, and the date of that choice. This is optional and stored separately from your account credentials.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">2. How We Use Your Information</h2>
          <p>We use your information to:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Provide resume analysis and feedback.</li>
            <li>Generate scores and recommendations based on your resume.</li>
            <li>Manage your account and allow you to delete your data.</li>
            <li>Improve and maintain our services.</li>
          </ul>
          <p>We do not sell, rent, or share your resumes or personal information with third parties for marketing purposes.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">3. Marketing Emails</h2>
          <p>We only send marketing emails &mdash; such as product updates, tips, and occasional promotional messages &mdash; if you have explicitly opted in. You can opt in via the optional checkbox during signup (it is unchecked by default) or later in your account settings. Accepting our Terms of Service or Privacy Policy is not treated as marketing consent.</p>
          <p>You can withdraw your consent at any time by using the unsubscribe link in any marketing email we send, or by changing your preference in account settings. Withdrawal takes effect immediately and we will not send further marketing emails. Account-related emails (such as email verification, password resets, and security notices) and transactional service emails (such as a notification that your ATS analysis is ready) are not marketing communications and are sent regardless of your marketing preference.</p>
          <p>We keep a record of your consent choice and any changes to it (including the date and how the change was made) so we can respect and demonstrate your preferences.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">4. Data Access and Deletion</h2>
          <p>You can delete your uploaded resumes at any time from your account. We retain only the information necessary to provide our services. If you want your account deleted entirely, you can contact us at contact@rezlens.app.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">5. Google OAuth</h2>
          <p>If you sign in using Google, we receive the information Google provides (email, name). We use this only for account authentication.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">6. Data Security</h2>
          <p>We store your data securely using Supabase. While we take reasonable measures to protect your information, no system is completely secure.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">7. Changes to this Policy</h2>
          <p>We may update this Privacy Policy from time to time. We will notify you of any significant changes.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">8. Contact Us</h2>
          <p>If you have questions or concerns about your privacy, please contact us at:</p>
          <p>Email: contact@rezlens.app</p>
          <p>Phone: 03298406074</p>
          <p>Address: Lahore, Pakistan</p>
        </section>


        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">9. Cookies and Tracking Technologies</h2>
          <p>We use cookies and similar tracking technologies to operate and improve our service, deliver personalized ads, and analyze usage. When you first visit RezLens, a cookie consent banner allows you to Accept All or Reject All non-essential cookies. You can change your preference at any time by clearing your browser cookies.</p>
          <p>We use the following tracking technologies:</p>
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Google Tag Manager</strong> &ndash; manages our analytics and advertising tags.</li>
            <li><strong>Google Analytics (GA4)</strong> &ndash; collects anonymized usage data (page views, session duration) to help us improve the service.</li>
            <li><strong>Google AdSense</strong> &ndash; serves personalized ads and uses cookies to measure ad performance.</li>
          </ul>
          <p>By default, analytics and ad cookies are blocked until you accept them via the consent banner. Essential cookies (functionality, security) are always active.</p>
          <p>To learn more about how Google uses data when you visit our site, visit <a href="https://www.google.com/policies/privacy/partners/" className="underline hover:text-indigo-500" target="_blank" rel="noopener noreferrer">How Google uses data when you use our partners&apos; sites or apps</a>.</p>
          <p>For users in the European Economic Area (EEA), we have implemented Consent Mode v2 and adhere to the Google Ads Data Processing Terms (<a href="https://privacy.google.com/businesses/processorterms" className="underline hover:text-indigo-500" target="_blank" rel="noopener noreferrer">DPA</a>) to ensure compliance with GDPR requirements for ads personalization and measurement.</p>
        </section>

        <section id="california-privacy-rights" className="scroll-mt-16">
          <h2 className="text-xl font-semibold mt-4 mb-2">10. Your California Privacy Rights (CCPA)</h2>
          <p>If you are a California resident, the California Consumer Privacy Act (CCPA) provides you with the right to:</p>
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Know</strong> what personal information we collect, use, and disclose about you.</li>
            <li><strong>Delete</strong> your personal information, subject to certain exceptions.</li>
            <li><strong>Opt out</strong> of the sale or sharing of your personal information.</li>
          </ul>
          <p>We do not sell your personal information as defined by the CCPA. We may share certain data with advertising partners for cross-context behavioral advertising (targeted ads), which the CCPA may define as a &ldquo;sale&rdquo; or &ldquo;sharing.&rdquo; You have the right to opt out of this.</p>
          <p>To exercise your rights, you may:</p>
          <ul className="list-disc list-inside space-y-1">
            <li>Contact us at contact@rezlens.app</li>
            <li>Use the cookie consent banner to reject non-essential cookies, which limits data used for personalized advertising</li>
          </ul>
          <p>We will not discriminate against you for exercising your CCPA rights.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">11. Third-Party Service Providers</h2>
          <p>We use the following third-party services to operate RezLens:</p>
          <ul className="list-disc list-inside space-y-1">
            <li><strong>Supabase</strong> &ndash; authentication, database, and file storage.</li>
            <li><strong>Groq</strong> &ndash; default AI provider. Processes resume content to generate analysis and feedback. By default, Groq does not retain your prompts or responses after the request is processed. Groq may temporarily retain data for up to 30 days for system reliability and abuse monitoring. Groq does not use API data for model training. See <a href="https://console.groq.com/docs/your-data" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">Groq Data Policy</a>.</li>
            <li><strong>Google Gemini</strong> &ndash; processes resume content and images for AI analysis. For paid API usage, Google does not use your prompts or responses to improve its products. Google may retain prompts and responses for a limited period for abuse monitoring. See <a href="https://ai.google.dev/gemini-api/docs/zdr" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">Gemini Data Policy</a>.</li>
            <li><strong>OpenAI</strong> &ndash; processes resume content for AI analysis (only when you provide your own API key). Since March 2023, OpenAI does not use API data to train models by default. Abuse monitoring logs may be retained for up to 30 days. See <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">OpenAI Data Policy</a>.</li>
            <li><strong>Anthropic</strong> &ndash; processes resume content for AI analysis (only when you provide your own API key). Anthropic automatically deletes inputs and outputs within 30 days. Data is not used for model training without your explicit permission. See <a href="https://platform.claude.com/docs/en/manage-claude/api-and-data-retention" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">Anthropic Data Policy</a>.</li>
            <li><strong>Safepay</strong> &ndash; payment processing (we do not store your card details).</li>
            <li><strong>Google Tag Manager</strong> &ndash; tag management for analytics and advertising.</li>
            <li><strong>Google Analytics</strong> &ndash; anonymized usage analytics.</li>
            <li><strong>Google AdSense</strong> &ndash; advertising and ad measurement.</li>
            <li><strong>Resend</strong> &ndash; delivers contact form messages to our team and transactional service emails to you (for example, a notification that your ATS analysis is ready).</li>
            <li><strong>Trustpilot</strong> &ndash; when we send you a service email after a product experience such as completing an ATS resume analysis, we blind-copy (BCC) Trustpilot&rsquo;s Automatic Feedback Service so Trustpilot may invite you to leave a verified review. Trustpilot receives your name and email address for this purpose. Whether you receive an invitation does not depend on your analysis score or any satisfaction prediction. See <a href="https://www.trustpilot.com/legal/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-indigo-500">Trustpilot&rsquo;s Privacy Policy</a>.</li>
            <li><strong>Brevo</strong> &ndash; sends marketing emails, but only if you have explicitly opted in to receive them. For opted-in users, your email address and name are shared with Brevo solely for this purpose. Users who have not opted in, or who have unsubscribed, are never added to marketing lists.</li>
            <li><strong>Netlify</strong> &ndash; hosting, serverless functions, and edge functions for our application.</li>
          </ul>
          <p>Each provider processes data under their own privacy policy and security practices. AI providers do not use data submitted through our service to train their models unless you explicitly opt in through your own account settings.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">12. Your Rights</h2>
          <p>Depending on your location, you may have the right to access, correct, export, or delete your personal data, and to object to or restrict certain processing. You can withdraw your marketing email consent at any time via the unsubscribe link in any marketing email or in your account settings; this does not affect the lawfulness of processing based on consent before its withdrawal. To exercise these rights, contact us at contact@rezlens.app. We will respond within a reasonable timeframe.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">13. Data Retention</h2>
          <p>We retain your account information and uploaded resumes for as long as your account is active, or until you request deletion. Resume content sent to AI providers is processed to generate feedback and is not retained by those providers beyond what is necessary for the request, except as described in each provider's data policy linked above. Specifically, AI providers may temporarily retain data for up to 30 days for system reliability and abuse monitoring purposes.</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mt-4 mb-2">14. Children&apos;s Privacy</h2>
          <p>RezLens is not intended for individuals under 16. We do not knowingly collect data from children under this age.</p>
        </section>
      </div>
      <BottomBar />
    </main>
    </>
  );
}
export default PrivacyPolicy
