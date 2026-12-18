import Link from "next/link";
import { useTheme } from "next-themes";
import DarkModeToggle from "./DarkModeToggle";

const MinimalNavbar = () => {
  const { theme, systemTheme } = useTheme();
  const currentTheme = theme === "system" ? systemTheme : theme;

  return (
    <nav
      className={`flex items-center justify-between p-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto transition-colors duration-300 ${
        ""
      }`}
    >
      <Link href="/" aria-label="RezLens - Home">
        <p className={`text-2xl font-bold ${currentTheme === "dark" ? "text-white" : "text-gray-900"}`}>RezLens</p>
      </Link>
      <DarkModeToggle />
    </nav>
  );
};

export default MinimalNavbar;
