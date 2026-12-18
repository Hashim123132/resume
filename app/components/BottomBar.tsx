import Link from "next/link";
import { useTheme } from "next-themes";

const BottomBar = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  return (
    <footer
      // pb-20 on <lg clears the fixed mobile tab-bar nav rendered by app-shell pages
      className={`w-full shrink-0 px-4 pt-[15px] pb-20 lg:pb-3 border-t ${
        currentTheme === "dark"
          ? "border-zinc-800 bg-zinc-950"
          : "border-gray-200 bg-gray-50"
      }`}
    >
      <div>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-gray-500 dark:text-gray-400" suppressHydrationWarning>
            &copy; {new Date().getFullYear()} RezLens. All rights reserved.
          </p>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link
              href="/accessibility"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Accessibility
            </Link>

            <Link
              href="/aboutus"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              About Us
            </Link>

            <Link
              href="/blog"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Blog
            </Link>

            <Link
              href="/contactus"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Contact Us
            </Link>

            <Link
              href="/privacy-policy"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Privacy Policy
            </Link>

            <Link
              href="/faq"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              FAQ
            </Link>

            <Link
              href="/terms-of-service"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Terms of Service
            </Link>

            <Link
              href="/refund-policy"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Refund Policy
            </Link>

            <Link
              href="/privacy-policy#california-privacy-rights"
              className="text-xs text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              Do Not Sell My Personal Info
            </Link>
          </div>

          <a
            href="https://nicklaunches.com/products/rezlens/"
            target="_blank"
            rel="noopener"
            className="inline-block shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://nicklaunches.com/badges/featured.png"
              alt="RezLens on Nick Launches"
              width={244}
              height={56}
              className="block h-auto w-[244px] max-w-full dark:hidden"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://nicklaunches.com/badges/featured-dark.png"
              alt="RezLens on Nick Launches"
              width={244}
              height={56}
              className="hidden h-auto w-[244px] max-w-full dark:block"
            />
          </a>
        </div>
      </div>
    </footer>
  );
};

export default BottomBar;