
"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Navbar from "~/components/Navbar";
import BottomBar from "~/components/BottomBar";

const TermsOfService = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    import("~/lib/supabaseClient").then(({ supabase }) => {
      supabase.auth.getUser().then(({ data }) => setUser(data.user));
    });
  }, []);


  const sectionHeading = "text-xl font-semibold mt-4 mb-2";
  const paragraph = "leading-relaxed";
  const linkClass = "underline hover:text-indigo-500";

  return (
    <>
      <Navbar user={user} handleLogout={() => {}} />

      <main
        className={`transition-colors duration-500 pt-16 ${
          currentTheme === "dark"
            ? "bg-black text-gray-200"
            : "bg-white text-gray-800"
        } bg-dot-pattern`}
      >
        <div className="max-w-3xl mx-auto p-8 space-y-6">
          <h1 className="text-3xl font-bold mb-2">
            Terms of Service
          </h1>

          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            Last updated: October 9, 2026
          </p>

          <section>
            <h2 className={sectionHeading}>
              1. Acceptance of Terms
            </h2>
            <p className={paragraph}>
              By accessing or using RezLens, you agree to these Terms
              of Service. If you do not agree with these terms, please
              do not use our service.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>2. Use of Service</h2>
            <p className={paragraph}>
              RezLens provides AI-powered resume analysis, resume-building
              tools, cover letter generation, and related career-support
              features. You agree to use the service only for lawful
              purposes and are responsible for the content you upload
              or submit.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              3. Account Responsibility
            </h2>
            <p className={paragraph}>
              You must provide accurate information when creating an
              account and take reasonable steps to keep your account
              credentials secure. You are responsible for activity
              conducted through your account.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>4. Privacy</h2>
            <p className={paragraph}>
              Our Privacy Policy explains how we collect, use, store,
              and disclose personal information. Please review our{" "}
              <a href="/privacy-policy" className={linkClass}>
                Privacy Policy
              </a>{" "}
              to understand how we handle your data.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              5. Intellectual Property
            </h2>
            <p className={paragraph}>
              RezLens, including its software, branding, design, and
              original content, is owned by us or our licensors and is
              protected by applicable intellectual property laws. You
              may not copy, redistribute, or commercially exploit our
              intellectual property without authorization. You remain
              responsible for ensuring that you have the necessary
              rights to upload the content you submit.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              6. Limitation of Liability
            </h2>
            <p className={paragraph}>
              To the extent permitted by applicable law, RezLens is
              provided on an "as available" basis. We do not guarantee
              uninterrupted service, error-free results, or that every
              feature will meet your particular requirements. To the
              extent permitted by law, we are not liable for indirect,
              incidental, or consequential losses arising from your
              use of the service. Nothing in these terms excludes or
              limits liability that cannot legally be excluded or limited.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>7. Changes to Terms</h2>
            <p className={paragraph}>
              We may update these Terms of Service as our services
              or legal obligations change. We will update the date
              above when changes are published. Where required by law,
              we will provide notice or obtain consent for material changes.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>8. Contact Us</h2>
            <p className={paragraph}>
              If you have questions about these terms, contact us at{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              or call 03298406074.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              9. AI-Generated Analysis
            </h2>
            <p className={paragraph}>
              RezLens uses artificial intelligence to analyze resumes
              and generate scores, feedback, recommendations, and other
              career-related content. Your resume content may be processed
              by third-party AI providers, including Groq and Google
              Gemini and, when you provide your own API key, OpenAI
              and/or Anthropic. AI-generated results may contain
              inaccuracies or omissions. The analysis is provided for
              informational purposes only and does not guarantee
              employment, interviews, ATS compatibility, or any particular
              hiring outcome. You are responsible for reviewing results
              and deciding whether to use the recommendations.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              10. Payment and Subscriptions
            </h2>
            <p className={paragraph}>
              RezLens may offer paid features through third-party
              payment providers, including Safepay and Paddle, depending
              on the checkout options available.
            </p>
            <p className={paragraph}>
              Prices, billing intervals, renewal terms, and available
              payment methods are displayed at checkout. Where a
              subscription is set to renew automatically, it will
              continue until cancelled according to the applicable
              cancellation terms.
            </p>
            <p className={paragraph}>
              For transactions processed through Paddle, Paddle acts
              as the Merchant of Record for the relevant transaction
              and handles payment-related responsibilities applicable
              to that role. For transactions processed through Safepay,
              Safepay processes the payment according to its applicable
              terms. The provider identified in your checkout and
              transaction receipt determines which provider handled
              your purchase.
            </p>
            <p className={paragraph}>
              You may cancel your subscription using the available
              account or billing controls. Cancellation generally
              prevents future renewals but does not automatically
              refund a payment already made. Refund eligibility is
              explained in our separate{" "}
              <a href="/refund-policy" className={linkClass}>
                Refund Policy
              </a>.
            </p>
            <p className={paragraph}>
              For account or subscription assistance, contact{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>. You may also contact the relevant payment provider
              for transaction-specific assistance.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>11. Termination</h2>
            <p className={paragraph}>
              We may suspend or terminate access to RezLens where
              reasonably necessary for security, unlawful activity,
              misuse, or a material violation of these terms, subject
              to applicable law. You may stop using RezLens and request
              deletion of your account. Any outstanding payment or
              refund matters will be handled under the applicable terms
              and policies.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>12. Governing Law</h2>
            <p className={paragraph}>
              These terms are governed by the laws of Pakistan, except
              where mandatory consumer protection laws in your
              jurisdiction require otherwise.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>13. Eligibility</h2>
            <p className={paragraph}>
              You must be at least 16 years old to use RezLens. By
              using the service, you confirm that you meet this
              requirement and are legally permitted to agree to these
              terms.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>14. Refund Policy</h2>
            <p className={paragraph}>
              Eligible new subscription purchases may qualify for a
              refund request within 30 days of the original purchase
              date, subject to the conditions in our Refund Policy
              and any mandatory consumer rights under applicable law.
            </p>
            <p className={paragraph}>
              To request a refund, contact{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              with your account email and relevant order details.
              For purchases processed by a third-party payment provider,
              you may also contact that provider for transaction-specific
              assistance.
            </p>
            <p className={paragraph}>
              Please review our separate{" "}
              <a href="/refund-policy" className={linkClass}>
                Refund Policy
              </a>{" "}
              for eligibility, exclusions, and instructions.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              15. Service Delivery Policy
            </h2>
            <p className={paragraph}>
              RezLens is a digital service. After payment confirmation,
              access to purchased features is generally provided
              electronically through your account. No physical goods
              are shipped. If your purchase is not reflected in your
              account within 24 hours, contact{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              so we can investigate.
            </p>
          </section>
        </div>

        <BottomBar />
      </main>
    </>
  );
};

export default TermsOfService;