import ShellChrome from "~/components/ShellChrome";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
    return <ShellChrome>{children}</ShellChrome>;
}
