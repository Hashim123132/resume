import { useTheme } from "next-themes";
import { Info } from "lucide-react";
import type { CoverLetterState } from "~/templates/types";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";

interface CoverLetterFormProps {
    coverLetterState: CoverLetterState;
    setCoverLetterState: React.Dispatch<React.SetStateAction<CoverLetterState>>;
}

export function CoverLetterForm({ coverLetterState, setCoverLetterState }: CoverLetterFormProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;
    const isDark = currentTheme === "dark";

    const updateSender = (field: keyof CoverLetterState['sender'], value: string) => {
        setCoverLetterState(prev => ({
            ...prev,
            sender: { ...prev.sender, [field]: value }
        }));
    };

    const updateRecipient = (field: keyof CoverLetterState['recipient'], value: string) => {
        setCoverLetterState(prev => ({
            ...prev,
            recipient: { ...prev.recipient, [field]: value }
        }));
    };

    const inputClass = isDark
        ? "bg-white/[0.03] border-white/10 text-white placeholder:text-slate-500"
        : "bg-gray-100 border-gray-200 text-gray-900 placeholder:text-gray-500";

    return (
        <div className="space-y-8 lg:space-y-12 pb-20 lg:pb-0">
            {/* Sender Information */}
            <div className="space-y-4 lg:space-y-6">
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm border ${isDark ? "bg-white/10 text-slate-400 border-white/10" : "bg-gray-100 text-gray-600 border-gray-200"}`}>1</div>
                    <h2 className="text-lg lg:text-xl font-bold tracking-tight uppercase">Your Information</h2>
                </div>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">
                            Full Name
                            <span className="group relative inline-flex items-center">
                                <Info size={13} className={isDark ? "text-slate-500 hover:text-slate-300" : "text-gray-400 hover:text-gray-600"} />
                                <span className="pointer-events-none absolute left-1/2 bottom-full z-50 mb-2 hidden w-56 -translate-x-1/2 rounded-lg bg-black px-3 py-2 text-[11px] font-medium normal-case tracking-normal leading-snug text-white shadow-xl group-hover:block">
                                    Your full name also appears at the end of the cover letter.
                                </span>
                            </span>
                        </label>
                        <Input
                            value={coverLetterState.sender.name}
                            onChange={(e) => updateSender('name', e.target.value)}
                            placeholder="Your Name"
                            className={inputClass}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Email</label>
                            <Input
                                value={coverLetterState.sender.email}
                                onChange={(e) => updateSender('email', e.target.value)}
                                placeholder="email@example.com"
                                className={inputClass}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Phone</label>
                            <Input
                                value={coverLetterState.sender.phone}
                                onChange={(e) => updateSender('phone', e.target.value)}
                                placeholder="+00 000 0000000"
                                className={inputClass}
                            />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Location</label>
                        <Input
                            value={coverLetterState.sender.location}
                            onChange={(e) => updateSender('location', e.target.value)}
                            placeholder="City, Country"
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Date</label>
                        <Input
                            value={coverLetterState.date}
                            onChange={(e) => setCoverLetterState(prev => ({ ...prev, date: e.target.value }))}
                            placeholder="January 1, 2026"
                            className={inputClass}
                        />
                    </div>
                </div>
            </div>

            {/* Recipient Information */}
            <div className="space-y-4 lg:space-y-6">
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm border ${isDark ? "bg-white/10 text-slate-400 border-white/10" : "bg-gray-100 text-gray-600 border-gray-200"}`}>2</div>
                    <h2 className="text-lg lg:text-xl font-bold tracking-tight uppercase">Recipient Information</h2>
                </div>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Recipient Name</label>
                        <Input
                            value={coverLetterState.recipient.name}
                            onChange={(e) => updateRecipient('name', e.target.value)}
                            placeholder="Recipient Name"
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Position</label>
                        <Input
                            value={coverLetterState.recipient.position}
                            onChange={(e) => updateRecipient('position', e.target.value)}
                            placeholder="Position"
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Organization</label>
                        <Input
                            value={coverLetterState.recipient.organization}
                            onChange={(e) => updateRecipient('organization', e.target.value)}
                            placeholder="Organization / Journal Name"
                            className={inputClass}
                        />
                    </div>
                </div>
            </div>

            {/* Letter Content */}
            <div className="space-y-4 lg:space-y-6">
                <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm border ${isDark ? "bg-green-500/20 text-green-400 border-green-500/20" : "bg-green-50 text-green-700 border-green-200"}`}>3</div>
                    <h2 className="text-lg lg:text-xl font-bold tracking-tight uppercase">Letter Content</h2>
                </div>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Greeting</label>
                        <Input
                            value={coverLetterState.greeting}
                            onChange={(e) => setCoverLetterState(prev => ({ ...prev, greeting: e.target.value }))}
                            placeholder="Dear Sir/Madam,"
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Body</label>
                        <Textarea
                            rows={8}
                            value={coverLetterState.body}
                            onChange={(e) => setCoverLetterState(prev => ({ ...prev, body: e.target.value }))}
                            placeholder="Write your cover letter body here..."
                            className={inputClass}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Closing</label>
                        <Input
                            value={coverLetterState.closing}
                            onChange={(e) => setCoverLetterState(prev => ({ ...prev, closing: e.target.value }))}
                            placeholder="Sincerely,"
                            className={inputClass}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
