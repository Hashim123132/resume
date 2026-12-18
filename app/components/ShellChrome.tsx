"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";
import { supabase } from "~/lib/supabaseClient";

/**
 * One persistent chrome for every route under app/(shell): the navbar, the sidebar
 * and the content column are mounted once per session instead of once per page, so
 * the sidebar no longer remounts (and re-animate) on navigation.
 */
export default function ShellChrome({ children }: { children: ReactNode }) {
    const router = useRouter();
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const [user, setUser] = useState<any>(null);

    useEffect(() => {
        let active = true;

        supabase.auth.getSession().then(({ data }) => {
            if (active) setUser(data.session?.user ?? null);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(session?.user ?? null);
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push("/");
    };

    return (
        <>
            <Navbar user={user} handleLogout={handleLogout} />

            <div className={`flex pt-16 min-h-[calc(100vh-4rem)] font-sans ${
                currentTheme === "dark" ? "bg-black text-white" : "bg-gray-50 text-gray-900"
            }`}>
                <Sidebar user={user} handleLogout={handleLogout} />

                <main className="shell-main relative flex-1 min-w-0 flex flex-col">
                    {children}
                </main>
            </div>
        </>
    );
}
