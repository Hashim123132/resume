import Link from "next/link";
import {
    LayoutDashboard,
    FileText,
    UserCircle,
    Layout,
    Settings,
    LogOut,
    LogIn,
    CreditCard,
    Zap,
    Info,
    Play,
    Mail,
    HelpCircle,
    BookOpen,
    PanelLeftClose,
    PanelLeft,
    Star,
    ShieldCheck
} from "lucide-react";
import { FaGithub, FaLinkedin, FaInstagram, FaYoutube, FaTiktok } from "react-icons/fa";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "~/lib/utils";
import { useTheme } from "next-themes";
import { useUserUsage } from "~/hooks/useUserUsage";
import { useIsAdmin } from "~/hooks/useIsAdmin";
import { Button } from "~/components/ui/button";
import { usePathname } from "next/navigation";
import ProfileAvatar from "./ProfileAvatar";

interface SidebarProps {
    user?: any;
    handleLogout?: () => void;
}

const COLLAPSE_KEY = "sidebarCollapsed";

/**
 * Module-level so the value outlives a page change: every route mounts its own
 * Sidebar, and reading this during the first render is what stops the saved
 * preference from visibly animating in on each navigation.
 */
const collapseListeners = new Set<() => void>();
let cachedCollapsed: boolean | null = null;

function readCollapsed(): boolean {
    if (cachedCollapsed === null) {
        cachedCollapsed = typeof window !== "undefined" && localStorage.getItem(COLLAPSE_KEY) === "true";
    }
    return cachedCollapsed;
}

function writeCollapsed(next: boolean) {
    cachedCollapsed = next;
    try { localStorage.setItem(COLLAPSE_KEY, String(next)); } catch {}
    collapseListeners.forEach(listener => listener());
}

function subscribeCollapsed(listener: () => void) {
    collapseListeners.add(listener);
    return () => { collapseListeners.delete(listener) };
}

const SidebarItem = ({
    icon: Icon,
    label,
    to,
    isActive,
    currentTheme,
    disabled,
    disabledTooltip,
    collapsed,
    external
}: {
    icon: any;
    label: string;
    to: string;
    isActive: boolean;
    currentTheme: string;
    disabled?: boolean;
    disabledTooltip?: string;
    collapsed?: boolean;
    external?: boolean;
}) => (
    <div className="relative group">
        <Link
            href={disabled ? "#" : to}
            target={external ? "_blank" : undefined}
            rel={external ? "noopener noreferrer" : undefined}
            onClick={(e) => disabled && e.preventDefault()}
            aria-current={isActive ? "page" : undefined}
            aria-disabled={disabled}
            className={cn(
                "flex items-center gap-3 px-6 py-4 transition-all duration-200 cursor-pointer group",
                collapsed && "justify-center px-0 mx-2 rounded-xl",
                disabled
                    ? currentTheme === "dark"
                        ? "text-slate-600 cursor-not-allowed"
                        : "text-gray-400 cursor-not-allowed"
                    : isActive
                        ? currentTheme === "dark" ? "sidebar-item-active text-white" : "bg-indigo-50 text-indigo-900"
                        : currentTheme === "dark"
                            ? "text-slate-400 hover:text-white hover:bg-white/5"
                            : "text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            )}
        >
            <Icon size={20} className={cn(isActive ? "text-indigo-500" : "group-hover:text-indigo-400", collapsed && "shrink-0")} aria-hidden="true" />
            {!collapsed && (
                <span className={cn("text-sm transition-all", isActive ? "font-semibold" : "font-medium")}>
                    {label}
                </span>
            )}
        </Link>
        {collapsed && (
            <div className={cn(
                "absolute left-full ml-2 px-2.5 py-1.5 rounded-lg text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg",
                currentTheme === "dark" ? "bg-zinc-800 text-slate-200" : "bg-gray-900 text-white"
            )}>
                {disabled && disabledTooltip ? `${label} - ${disabledTooltip}` : label}
            </div>
        )}
        {!collapsed && disabled && disabledTooltip && (
            <div className={cn(
                "absolute left-full ml-2 px-2 py-1 rounded-md text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50",
                currentTheme === "dark" ? "bg-zinc-800 text-slate-300" : "bg-gray-800 text-white"
            )}>
                {disabledTooltip}
            </div>
        )}
    </div>
);

export default function Sidebar({ user, handleLogout }: SidebarProps) {
    const currentPath = usePathname();
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const { usage, loading } = useUserUsage();
    // "checking" renders nothing at all, so the entry is never shown before
    // the server has confirmed this email is on the admin allowlist.
    const isAdmin = useIsAdmin(user) === "admin";

    const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

    // The server HTML always renders the expanded sidebar, so on a hard load the
    // stored preference lands one commit later. Keeping the width transition off
    // until a frame after that correction means it is never animated in front of
    // the user here either.
    const [preferenceApplied, setPreferenceApplied] = useState(false);

    useEffect(() => {
        readCollapsed();
        const nextFrame = requestAnimationFrame(() => setPreferenceApplied(true));
        return () => cancelAnimationFrame(nextFrame);
    }, []);

    const toggleCollapsed = () => writeCollapsed(!collapsed);

    const [showProPlan, setShowProPlan] = useState(true);

    const dismissProPlan = () => {
        setShowProPlan(false);
        try { localStorage.setItem("hideProPlan", "true"); } catch {}
    };

    const loggedInNavItems = [
        { icon: LayoutDashboard, label: "Dashboard", to: "/dashboard" },
        { icon: UserCircle, label: "Resume Builder", to: "/resume-builder" },
        { icon: FileText, label: "Cover Letter Builder", to: "/cover-letter-builder" },
        { icon: Layout, label: "Templates", to: "/templates" },
        { icon: CreditCard, label: "Pricing", to: "/pricing" },
    ];

    const loggedOutNavItems = [
        { icon: Layout, label: "Templates", to: "/templates" },
        { icon: UserCircle, label: "Resume Builder", to: "/resume-builder" },
        { icon: FileText, label: "Cover Letter Builder", to: "/cover-letter-builder" },
        { icon: CreditCard, label: "Pricing", to: "/pricing" },
    ];

    const navItems = user ? loggedInNavItems : loggedOutNavItems;

    const infoItems = [
        { icon: BookOpen, label: "Blog", to: "/blog" },
        { icon: FileText, label: "Case Studies", to: "/case-studies" },
        { icon: Play, label: "Watch Tutorial", to: "https://www.youtube.com/watch?v=WgFbQljsUl4", external: true },
        { icon: HelpCircle, label: "About Us", to: "/aboutus" },
        { icon: Mail, label: "Contact Us", to: "/contactus" },
    ];

    const socialLinks = [
        { href: "https://github.com/Hashim123132", icon: FaGithub, hover: "hover:text-gray-400", label: "GitHub" },
        { href: "https://www.linkedin.com/in/hashimumar/", icon: FaLinkedin, hover: "hover:text-indigo-500", label: "LinkedIn" },
        { href: "https://www.instagram.com/hashimcodes/", icon: FaInstagram, hover: "hover:text-pink-500", label: "Instagram" },
        { href: "https://www.youtube.com/@HashimUmar-q1c", icon: FaYoutube, hover: "hover:text-red-500", label: "YouTube" },
        { href: "https://www.tiktok.com/@hashim.umar13", icon: FaTiktok, hover: "hover:text-black dark:hover:text-white", label: "TikTok" },
    ];

    const disabledNavItems: typeof loggedInNavItems = [];

    const tier = usage?.tier || "free";
    const credits = usage?.credits;

    return (
        <aside className={cn(
            "hidden lg:flex lg:sticky lg:top-16 flex-col z-40 shrink-0 h-[calc(100vh-4rem)] border-r transition-all duration-300",
            collapsed ? "w-16" : "w-72",
            !preferenceApplied && "transition-none",
            currentTheme === "dark" ? "border-white/5 bg-black" : "border-gray-200 bg-white"
        )}>
            {/* Collapse toggle */}
            <div className={cn(
                "flex items-center",
                collapsed ? "p-4 justify-center" : "p-4 justify-end"
            )}>
                <button
                    onClick={toggleCollapsed}
                    className={cn(
                        "p-1.5 rounded-lg transition-colors cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10",
                        collapsed ? "rotate-180" : "",
                        currentTheme === "dark" ? "hover:bg-white/10 text-slate-500 hover:text-slate-300" : "hover:bg-gray-100 text-gray-500 hover:text-gray-700"
                    )}
                    title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                    <PanelLeftClose size={18} />
                </button>
            </div>

            <nav className={cn(
                "flex-grow overflow-y-auto overflow-x-hidden custom-scrollbar",
                collapsed ? "space-y-1" : ""
            )}>
                {navItems.map((item) => (
                    <SidebarItem
                        key={item.to}
                        icon={item.icon}
                        label={item.label}
                        to={item.to}
                        isActive={currentPath === item.to}
                        currentTheme={currentTheme || "light"}
                        collapsed={collapsed}
                    />
                ))}

                {disabledNavItems.map((item: any) => (
                    <SidebarItem
                        key={item.to}
                        icon={item.icon}
                        label={item.label}
                        to={item.to}
                        isActive={currentPath === item.to}
                        currentTheme={currentTheme || "light"}
                        disabled
                        disabledTooltip={item.tooltip}
                        collapsed={collapsed}
                    />
                ))}

                {collapsed ? (
                    <div className={cn("mt-4 mx-4 border-t", currentTheme === "dark" ? "border-white/10" : "border-gray-200")} />
                ) : (
                    <div className={cn("mt-6 px-6 text-[10px] font-bold uppercase tracking-widest mb-2", currentTheme === "dark" ? "text-slate-500" : "text-gray-400")}>
                        Information
                    </div>
                )}

                {infoItems.map((item) => (
                    <SidebarItem
                        key={item.to}
                        icon={item.icon}
                        label={item.label}
                        to={item.to}
                        external={item.external}
                        isActive={currentPath === item.to}
                        currentTheme={currentTheme || "light"}
                        collapsed={collapsed}
                    />
                ))}

                <div className={cn(
                    "flex mt-2",
                    collapsed ? "flex-col items-center gap-3 py-3" : "flex-row items-center gap-4 px-6 py-3",
                    currentTheme === "dark" ? "text-slate-500" : "text-gray-400"
                )}>
                    {socialLinks.map((social) => (
                        <a
                            key={social.href}
                            href={social.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={social.label}
                            title={social.label}
                            className={cn("transition-colors", social.hover)}
                        >
                            <social.icon size={18} />
                        </a>
                    ))}
                </div>

                {user && !collapsed && (
                    <div className={cn("mt-6 px-6 text-[10px] font-bold uppercase tracking-widest mb-2", currentTheme === "dark" ? "text-slate-500" : "text-gray-400")}>
                        Account
                    </div>
                )}

                {user && (
                    <SidebarItem
                        icon={Settings}
                        label="Settings"
                        to="/settings"
                        isActive={currentPath === "/settings"}
                        currentTheme={currentTheme || "light"}
                        collapsed={collapsed}
                    />
                )}

                {user && isAdmin && (
                    <SidebarItem
                        icon={ShieldCheck}
                        label="Admin Dashboard"
                        to="/admin"
                        isActive={currentPath === "/admin" || currentPath.startsWith("/admin/")}
                        currentTheme={currentTheme || "light"}
                        collapsed={collapsed}
                    />
                )}

            </nav>

            <div className={cn("border-t", collapsed ? "p-3" : "p-6", currentTheme === "dark" ? "border-white/5" : "border-gray-200")}>
                {user && credits && !collapsed && (
                    <div className={cn("rounded-xl p-3 mb-4", currentTheme === "dark" ? "bg-white/5" : "bg-gray-50")}>
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1.5">
                                <Zap size={12} className={usage?.hasApiKey ? "text-emerald-500" : "text-indigo-500"} />
                                <span className={cn("text-[10px] font-bold uppercase tracking-wider", currentTheme === "dark" ? "text-slate-400" : "text-gray-500")}>
                                    {usage?.hasApiKey ? "Your Key" : "Credits"}
                                </span>
                            </div>
                            <span className={cn("text-[10px] font-bold",
                                usage?.hasApiKey ? "text-emerald-400" :
                                credits.percentRemaining < 20 ? "text-red-400" : credits.percentRemaining < 50 ? "text-amber-400" : currentTheme === "dark" ? "text-slate-300" : "text-gray-700"
                            )}>
                                {usage?.hasApiKey ? "Unlimited" : `${credits.remaining} / ${credits.total} left`}
                            </span>
                        </div>
                        {usage?.hasApiKey ? (
                            <div className={cn("h-2 rounded-full overflow-hidden", currentTheme === "dark" ? "bg-white/10" : "bg-gray-200")}>
                                <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: "100%" }} />
                            </div>
                        ) : (
                            <div className={cn("h-2 rounded-full overflow-hidden", currentTheme === "dark" ? "bg-white/10" : "bg-gray-200")}>
                                <div className={cn("h-full rounded-full transition-all duration-500",
                                    credits.percentRemaining < 20 ? "bg-red-500" : credits.percentRemaining < 50 ? "bg-amber-500" : "bg-indigo-500"
                                )} style={{ width: `${Math.max(0, credits.percentRemaining)}%` }} />
                            </div>
                        )}
                        {credits.remaining === 0 && !usage?.hasApiKey && (
                            <Link
                                href="/pricing"
                                className={cn("mt-2 block text-center text-[10px] font-bold transition-colors", currentTheme === "dark" ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-700")}
                            >
                                <Star size={10} className="inline-block align-middle mr-0.5" /> Upgrade to Pro
                            </Link>
                        )}
                    </div>
                )}

                {user && loading && !credits && !collapsed && (
                    <div className={cn("rounded-xl p-3 mb-4 animate-pulse", currentTheme === "dark" ? "bg-white/5" : "bg-gray-50")}>
                        <div className="h-8 bg-gray-200 rounded-lg"></div>
                    </div>
                )}

                {user ? (
                    <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between")}>
                        {!collapsed ? (
                            <>
                                <div className="flex items-center gap-2">
                                    <ProfileAvatar
                                        user={user}
                                        size={36}
                                        className="ring-2 ring-transparent hover:ring-indigo-500/30 transition-all"
                                    />
                                    <div className="max-w-[120px]">
                                        <p className={cn("text-[11px] font-bold truncate", currentTheme === "dark" ? "text-white" : "text-gray-900")}>{user?.email?.split('@')[0] || "John Doe"}</p>
                                        <p className={cn("text-[10px]", currentTheme === "dark" ? "text-slate-500" : "text-gray-500")}>{tier === "premium" ? "Pro Account" : "Beta Account"}</p>
                                    </div>
                                </div>
                                <Button variant="ghost" size="icon" onClick={handleLogout}
                                    className={currentTheme === "dark" ? "text-slate-500 hover:text-red-400 hover:bg-white/5" : "text-gray-500 hover:text-red-500 hover:bg-gray-100"}
                                    title="Logout">
                                    <LogOut size={20} className="-ml-0.5" />
                                </Button>
                            </>
                        ) : (
                            <Button variant="ghost" size="icon" onClick={handleLogout}
                                className={currentTheme === "dark" ? "text-slate-500 hover:text-red-400 hover:bg-white/5" : "text-gray-500 hover:text-red-500 hover:bg-gray-100"}
                                title="Logout">
                                <LogOut size={20} />
                            </Button>
                        )}
                    </div>
                ) : (
                    <Button asChild className={collapsed ? "p-2 px-0 w-full" : "w-full"}>
                        <Link href="/auth" className={collapsed ? "flex justify-center" : ""}>
                            <LogIn size={18} className={collapsed ? "" : "mr-2"} />
                            {!collapsed && "Sign In to Save"}
                        </Link>
                    </Button>
                )}
            </div>
        </aside>
    );
}
