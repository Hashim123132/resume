
"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import Navbar from "~/components/Navbar";
import BottomBar from "~/components/BottomBar";

const RefundPolicy = () => {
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
            Refund Policy
          </h1>

          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            Last updated: October 9, 2026
          </p>

          <section>
            <h2 className={sectionHeading}>1. Overview</h2>
            <p className={paragraph}>
              RezLens provides AI-powered resume analysis, resume-building
              tools, cover letter generation, and other digital services.
              This Refund Policy explains when and how you may request a
              refund for a purchase made on RezLens.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              2. 30-Day Money-Back Guarantee
            </h2>
            <p className={paragraph}>
              Eligible new subscription purchases qualify for a refund
              request within 30 days of the original purchase date. If
              your purchase is eligible, email{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              with your account email and order details, and we will
              review your request.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              3. Eligibility and Exclusions
            </h2>
            <p className={paragraph}>
              Refund requests are considered under this 30-day money-back
              guarantee, the checkout terms shown when you purchased, and
              any mandatory consumer protection laws that apply in your
              location. Whether a request is approved depends on the
              circumstances of the purchase, and we will assess each
              request individually.
            </p>
            <p className={paragraph}>
              If you are unsure whether your purchase qualifies, contact{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              and we will confirm what applies to your situation.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              4. Subscription Renewals
            </h2>
            <p className={paragraph}>
              You can cancel your subscription at any time using the
              available account or billing controls to prevent future
              renewals. Cancelling stops future charges but does not
              automatically refund a payment that has already been made.
            </p>
            <p className={paragraph}>
              The 30-day money-back guarantee applies to the original
              subscription purchase made within the guarantee period.
              Renewal payments are not automatically refundable, but we
              will still review any request under this policy and
              applicable law.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              5. Technical Issues and Incorrect Charges
            </h2>
            <p className={paragraph}>
              Please contact support if you were charged incorrectly,
              cannot access a purchase you made, or experience a
              significant technical problem with a paid feature. Email{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              and describe what happened.
            </p>
            <p className={paragraph}>
              RezLens will investigate your report and handle the request
              under this policy and applicable law.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              6. How to Request a Refund
            </h2>
            <p className={paragraph}>
              To request a refund, email{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>{" "}
              and include:
            </p>
            <ul className="list-disc pl-6 space-y-1 leading-relaxed">
              <li>Your account email</li>
              <li>Your transaction details, if available</li>
              <li>A brief explanation of your request</li>
            </ul>
            <p className={paragraph}>
              For your security, do not send full payment-card numbers
              or security codes (such as CVV values) in your email.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>
              7. Payment Providers
            </h2>
            <p className={paragraph}>
              RezLens may offer checkout through Safepay or Paddle. The
              provider that handles your purchase depends on the checkout
              option you used. The provider identified in your checkout
              and transaction receipt determines which provider processed
              your payment.
            </p>
            <p className={paragraph}>
              For transactions processed through Paddle, Paddle acts as
              the Merchant of Record for that transaction and handles the
              payment-related responsibilities applicable to that role.
              You may also contact the relevant provider directly for
              transaction-specific assistance.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>8. Consumer Rights</h2>
            <p className={paragraph}>
              Nothing in this policy removes or limits mandatory consumer
              rights you have under applicable law. Where the law provides
              you with stronger protections than this policy, those legal
              protections apply.
            </p>
          </section>

          <section>
            <h2 className={sectionHeading}>9. Contact</h2>
            <p className={paragraph}>
              Email:{" "}
              <a href="mailto:contact@rezlens.app" className={linkClass}>
                contact@rezlens.app
              </a>
            </p>
            <p className={paragraph}>
              Website:{" "}
              <a href="https://rezlens.app" className={linkClass}>
                https://rezlens.app
              </a>
            </p>
          </section>
        </div>

        <BottomBar />
      </main>
    </>
  );
};

export default RefundPolicy;
