import { useState, useEffect } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown, Sparkles, ChevronUp, ChevronDown } from "lucide-react";
import { cn } from "~/lib/utils";
import { useTheme } from "next-themes";
import type { ResumeState, FontOption, Publication } from "~/templates/types";
import { FONT_OPTIONS, DEFAULT_FONT } from "~/templates/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "~/components/ui/select";
import { AIRewriteModal, type ResumeSection } from "./AIRewriteModal";
import { supabase } from "~/lib/supabaseClient";

interface ResumeFormProps {
    resumeState: ResumeState;
    setResumeState: React.Dispatch<React.SetStateAction<ResumeState>>;
    sectionOrder: string[];
    activeTemplate: any;
    onMoveSectionUp: (sectionId: string) => void;
    onMoveSectionDown: (sectionId: string) => void;
    user?: any;
}

const personalFields = [
    { label: "Full Name", key: "fullName" },
    { label: "Job Title", key: "jobTitle" },
    { label: "Email Address", key: "email" },
    { label: "Phone Number", key: "phone" },
    { label: "Location", key: "location", colSpan: true }
];

export function ResumeForm({
    resumeState,
    setResumeState,
    sectionOrder,
    activeTemplate,
    onMoveSectionUp,
    onMoveSectionDown,
    user,
}: ResumeFormProps) {
    const { theme, systemTheme } = useTheme();
    const currentTheme = theme === "system" ? systemTheme : theme;

    const [improveSection, setImproveSection] = useState<ResumeSection | null>(null);
    const [improveItem, setImproveItem] = useState<Record<string, any> | string>("");
    const [improveIndex, setImproveIndex] = useState<number | undefined>();
    const [accessToken, setAccessToken] = useState<string | null>(null);

    useEffect(() => {
        if (user) {
            supabase.auth.getSession().then(({ data }) => {
                setAccessToken(data.session?.access_token || null);
            });
        } else {
            setAccessToken(null);
        }
    }, [user]);

    const improveContext = {
      summary: resumeState.summary,
      skills: Array.isArray(resumeState.skills) ? resumeState.skills : Object.values(resumeState.skills).flat(),
      targetRole: resumeState.personalDetails.jobTitle,
    };

    const openImproveModal = (section: ResumeSection, item: Record<string, any> | string, index?: number) => {
      setImproveSection(section);
      setImproveItem(item);
      setImproveIndex(index);
    };

    const closeImproveModal = () => {
      setImproveSection(null);
      setImproveItem("");
      setImproveIndex(undefined);
    };

    const handleImproveAccept = (improvedText: string) => {
      if (!improveSection) return;
      switch (improveSection) {
        case "summary":
          setResumeState(prev => ({ ...prev, summary: improvedText }));
          break;
        case "experience":
          if (improveIndex !== undefined) {
            setResumeState(prev => {
              const newExps = [...prev.experiences];
              newExps[improveIndex] = { ...newExps[improveIndex], description: improvedText };
              return { ...prev, experiences: newExps };
            });
          }
          break;
        case "education":
          if (improveIndex !== undefined) {
            setResumeState(prev => {
              const newEdus = [...prev.education];
              newEdus[improveIndex] = { ...newEdus[improveIndex], description: improvedText };
              return { ...prev, education: newEdus };
            });
          }
          break;
        case "projects":
          if (improveIndex !== undefined) {
            setResumeState(prev => {
              const newProjects = [...prev.projects];
              newProjects[improveIndex] = { ...newProjects[improveIndex], description: improvedText };
              return { ...prev, projects: newProjects };
            });
          }
          break;
        case "skills":
          setResumeState(prev => ({ ...prev, skills: improvedText.split(",").map(s => s.trim()).filter(Boolean) }));
          break;
      }
    };

    const updatePersonalDetails = (field: string, value: string) => {
        setResumeState(prev => ({
            ...prev,
            personalDetails: { ...prev.personalDetails, [field]: value }
        }));
    };

    const addSocial = () => {
        setResumeState(prev => ({
            ...prev,
            personalDetails: {
                ...prev.personalDetails,
                socials: [...(prev.personalDetails.socials || []), { platform: "", url: "" }]
            }
        }));
    };

    const updateSocial = (index: number, field: 'platform' | 'url', value: string) => {
        setResumeState(prev => {
            const newSocials = [...(prev.personalDetails.socials || [])];
            newSocials[index] = { ...newSocials[index], [field]: value };
            return {
                ...prev,
                personalDetails: { ...prev.personalDetails, socials: newSocials }
            };
        });
    };

    const deleteSocial = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            personalDetails: {
                ...prev.personalDetails,
                socials: (prev.personalDetails.socials || []).filter((_, i) => i !== index)
            }
        }));
    };

    const moveSocialUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newSocials = [...(prev.personalDetails.socials || [])];
            [newSocials[index], newSocials[index - 1]] = [newSocials[index - 1], newSocials[index]];
            return {
                ...prev,
                personalDetails: { ...prev.personalDetails, socials: newSocials }
            };
        });
    };

    const moveSocialDown = (index: number) => {
        setResumeState(prev => {
            const socials = prev.personalDetails.socials || [];
            if (index === socials.length - 1) return prev;
            const newSocials = [...socials];
            [newSocials[index], newSocials[index + 1]] = [newSocials[index + 1], newSocials[index]];
            return {
                ...prev,
                personalDetails: { ...prev.personalDetails, socials: newSocials }
            };
        });
    };

    const addExperience = () => {
        setResumeState(prev => ({
            ...prev,
            experiences: [...prev.experiences, { company: "", title: "", startDate: "", endDate: "", description: "" }]
        }));
    };

    const updateExperience = (index: number, field: string, value: string) => {
        setResumeState(prev => {
            const newExps = [...prev.experiences];
            (newExps as any)[index][field] = value;
            return { ...prev, experiences: newExps };
        });
    };

    const deleteExperience = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            experiences: prev.experiences.filter((_, i) => i !== index)
        }));
    };

    const moveExperienceUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newExps = [...prev.experiences];
            [newExps[index], newExps[index - 1]] = [newExps[index - 1], newExps[index]];
            return { ...prev, experiences: newExps };
        });
    };

    const moveExperienceDown = (index: number) => {
        setResumeState(prev => {
            if (index === prev.experiences.length - 1) return prev;
            const newExps = [...prev.experiences];
            [newExps[index], newExps[index + 1]] = [newExps[index + 1], newExps[index]];
            return { ...prev, experiences: newExps };
        });
    };

    const addEducation = () => {
        setResumeState(prev => ({
            ...prev,
            education: [...prev.education, { school: "", degree: "", location: "", startDate: "", endDate: "", description: "", gpa: "", coursework: "", honors: "", advisor: "", researchArea: "", rank: "" }]
        }));
    };

    const updateEducation = (index: number, field: string, value: string) => {
        setResumeState(prev => {
            const newEdus = [...prev.education];
            (newEdus as any)[index][field] = value;
            return { ...prev, education: newEdus };
        });
    };

    const deleteEducation = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            education: prev.education.filter((_, i) => i !== index)
        }));
    };

    const moveEducationUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newEdus = [...prev.education];
            [newEdus[index], newEdus[index - 1]] = [newEdus[index - 1], newEdus[index]];
            return { ...prev, education: newEdus };
        });
    };

    const moveEducationDown = (index: number) => {
        setResumeState(prev => {
            if (index === prev.education.length - 1) return prev;
            const newEdus = [...prev.education];
            [newEdus[index], newEdus[index + 1]] = [newEdus[index + 1], newEdus[index]];
            return { ...prev, education: newEdus };
        });
    };

    const addProject = () => {
        setResumeState(prev => ({
            ...prev,
            projects: [...prev.projects, { name: "", technologies: "", link: "", startDate: "", endDate: "", description: [] }]
        }));
    };

    const updateProject = (index: number, field: string, value: string | string[]) => {
        setResumeState(prev => {
            const newProjects = [...prev.projects];
            (newProjects as any)[index][field] = value;
            return { ...prev, projects: newProjects };
        });
    };

    const deleteProject = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            projects: prev.projects.filter((_, i) => i !== index)
        }));
    };

    const moveProjectUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newProjects = [...prev.projects];
            [newProjects[index], newProjects[index - 1]] = [newProjects[index - 1], newProjects[index]];
            return { ...prev, projects: newProjects };
        });
    };

    const moveProjectDown = (index: number) => {
        setResumeState(prev => {
            if (index === prev.projects.length - 1) return prev;
            const newProjects = [...prev.projects];
            [newProjects[index], newProjects[index + 1]] = [newProjects[index + 1], newProjects[index]];
            return { ...prev, projects: newProjects };
        });
    };

    const addPublication = () => {
        setResumeState(prev => ({
            ...prev,
            publications: [...(prev.publications || []), { authors: "", title: "", venue: "", year: "" }]
        }));
    };

    const updatePublication = (index: number, field: keyof Publication, value: string) => {
        setResumeState(prev => {
            const newPubs = [...(prev.publications || [])];
            (newPubs as any)[index][field] = value;
            return { ...prev, publications: newPubs };
        });
    };

    const deletePublication = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            publications: (prev.publications || []).filter((_, i) => i !== index)
        }));
    };

    const movePublicationUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newPubs = [...(prev.publications || [])];
            [newPubs[index], newPubs[index - 1]] = [newPubs[index - 1], newPubs[index]];
            return { ...prev, publications: newPubs };
        });
    };

    const movePublicationDown = (index: number) => {
        setResumeState(prev => {
            const pubs = prev.publications || [];
            if (index === pubs.length - 1) return prev;
            const newPubs = [...pubs];
            [newPubs[index], newPubs[index + 1]] = [newPubs[index + 1], newPubs[index]];
            return { ...prev, publications: newPubs };
        });
    };

    // Awards and Honors are stored in `certifications` (name = award title,
    // issuer = issuing organization) to stay compatible with existing drafts
    // and the Yuan template's certifications fallback.
    const addAward = () => {
        setResumeState(prev => ({
            ...prev,
            certifications: [...(prev.certifications || []), { name: "", issuer: "", date: "", description: "" }]
        }));
    };

    const updateAward = (index: number, field: string, value: string) => {
        setResumeState(prev => {
            const newAwards = [...(prev.certifications || [])];
            (newAwards as any)[index][field] = value;
            return { ...prev, certifications: newAwards };
        });
    };

    const deleteAward = (index: number) => {
        setResumeState(prev => ({
            ...prev,
            certifications: (prev.certifications || []).filter((_, i) => i !== index)
        }));
    };

    const moveAwardUp = (index: number) => {
        if (index === 0) return;
        setResumeState(prev => {
            const newAwards = [...(prev.certifications || [])];
            [newAwards[index], newAwards[index - 1]] = [newAwards[index - 1], newAwards[index]];
            return { ...prev, certifications: newAwards };
        });
    };

    const moveAwardDown = (index: number) => {
        setResumeState(prev => {
            const awards = prev.certifications || [];
            if (index === awards.length - 1) return prev;
            const newAwards = [...awards];
            [newAwards[index], newAwards[index + 1]] = [newAwards[index + 1], newAwards[index]];
            return { ...prev, certifications: newAwards };
        });
    };

    const sectionLabels: Record<string, string> = {
        summary: 'Summary',
        experience: activeTemplate.config.labels?.experience || 'Work Experience',
        education: activeTemplate.config.labels?.education || 'Education',
        projects: activeTemplate.config.labels?.projects || 'Projects',
        skills: activeTemplate.config.labels?.skills || 'Skills',
        publications: activeTemplate.config.labels?.publications || 'Publications',
        awards: activeTemplate.config.labels?.awards || 'Awards and Honors'
    };

    const updateStyle = (field: 'fontSize' | 'spacing' | 'font', value: any) => {
        setResumeState(prev => ({ ...prev, [field]: value }));
    };

    const styleOptions = [
        { value: 'xs', label: 'XS' },
        { value: 's', label: 'S' },
        { value: 'm', label: 'M' },
        { value: 'l', label: 'L' },
        { value: 'xl', label: 'XL' },
    ] as const;

    return (
        <div className="max-w-xl mx-auto space-y-12 pb-20">
            {/* Style Settings */}
            <div className={`space-y-4 group p-6 rounded-2xl transition-all border ${currentTheme === "dark" ? "hover:bg-white/[0.02] border-white/5" : "hover:bg-gray-50 border-gray-200"}`}>
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-black text-sm border border-indigo-500/20">S</div>
                    <h2 className={`text-xl font-bold tracking-tight ${currentTheme === "dark" ? "text-white" : "text-black"}`}>Style Settings</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Font Size</label>
                        <div className="flex gap-1">
                            {styleOptions.map(opt => (
                                <Button
                                    key={opt.value}
                                    onClick={() => updateStyle('fontSize', opt.value)}
                                    variant={(resumeState.fontSize ?? 's') === opt.value ? "default" : "outline"}
                                    size="sm"
                                    className="flex-1 text-xs font-bold"
                                >{opt.label}</Button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Spacing</label>
                        <div className="flex gap-1">
                            {styleOptions.map(opt => (
                                <Button
                                    key={opt.value}
                                    onClick={() => updateStyle('spacing', opt.value)}
                                    variant={(resumeState.spacing ?? 's') === opt.value ? "default" : "outline"}
                                    size="sm"
                                    className="flex-1 text-xs font-bold"
                                >{opt.label}</Button>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Font Family</label>
                    <Select
                        value={resumeState.font ?? DEFAULT_FONT}
                        onValueChange={v => updateStyle('font', v)}
                    >
                        <SelectTrigger className={`w-full ${currentTheme === "dark" ? "bg-white/[0.03] text-white border-white/10" : "bg-gray-100 text-gray-800 border-gray-200"}`}>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {FONT_OPTIONS.map(font => (
                                <SelectItem key={font.value} value={font.value} style={{ fontFamily: font.fontFamily }}>
                                    {font.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Personal Details */}
            <div className="space-y-6 group p-6 rounded-2xl transition-all hover:bg-white/[0.02] border border-transparent hover:border-white/5">
                <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-black text-sm border border-indigo-500/20 group-hover:border-indigo-500/40 transition-colors">1</div>
                    <h2
                        className={`text-xl font-bold tracking-tight ${currentTheme === "dark" ? "text-white" : "text-black"
                            }`}
                    >Personal Details</h2>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    {personalFields.map((field) => (
                        <div key={field.key} className={cn("space-y-1.5", field.colSpan && "col-span-2")}>
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">{field.label}</label>
                            <Input
                                value={(resumeState.personalDetails as any)[field.key]}
                                onChange={(e) => updatePersonalDetails(field.key, e.target.value)}
                                className={currentTheme === "dark" ? "bg-white/[0.03] border-white/10 text-white placeholder:text-slate-500" : "bg-gray-100 border-gray-200 text-gray-900 placeholder:text-gray-500"}
                            />
                        </div>
                    ))}
                </div>

                {/* Social Links */}
                <div className="space-y-4 pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest ml-1">Social Links</label>
                            <Button
                                onClick={addSocial}
                                variant="ghost"
                                size="sm"
                                className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest"
                            >
                                <Plus size={14} /> ADD
                            </Button>
                    </div>
                    <div className="space-y-3">
                        {(resumeState.personalDetails.socials || []).map((social, idx) => (
                            <SocialLinkCard
                                key={idx}
                                social={social}
                                idx={idx}
                                onUpdate={updateSocial}
                                onDelete={deleteSocial}
                                onMoveUp={moveSocialUp}
                                onMoveDown={moveSocialDown}
                                isFirst={idx === 0}
                                isLast={idx === (resumeState.personalDetails.socials || []).length - 1}
                                currentTheme={currentTheme}
                            />
                        ))}
                        {(resumeState.personalDetails.socials || []).length === 0 && (
                            <div className={`text-center py-4 rounded-xl border border-dashed ${currentTheme === "dark" ? "border-white/10 text-slate-500" : "border-gray-300 text-gray-400"}`}>
                                <p className="text-xs">No social links added. Click ADD to add LinkedIn, GitHub, etc.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Dynamic Sections */}
            {sectionOrder.map((sectionId, sectionIndex) => {
                if (!activeTemplate.config.sections.includes(sectionId as any)) return null;

                const isFirstSection = sectionIndex === 0;
                const isLastSection = sectionIndex === sectionOrder.length - 1;

                return (
                    <div key={sectionId} className="space-y-6 group p-6 rounded-2xl transition-all hover:bg-white/[0.02] border border-transparent hover:border-white/5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center font-black text-sm border border-indigo-500/20">{sectionIndex + 2}</div>
                                <h2 className={`text-xl font-bold tracking-tight ${currentTheme === "dark" ? "text-white" : "text-black"
                                    }`}>{sectionLabels[sectionId]}</h2>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex gap-1">
                                    <Button
                                        onClick={() => onMoveSectionUp(sectionId)}
                                        disabled={isFirstSection}
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-slate-400"
                                    >
                                        <ChevronUp size={14} />
                                    </Button>
                                    <Button
                                        onClick={() => onMoveSectionDown(sectionId)}
                                        disabled={isLastSection}
                                        variant="ghost"
                                        size="icon-sm"
                                        className="text-slate-400"
                                    >
                                        <ChevronDown size={14} />
                                    </Button>
                                </div>
                                {sectionId === 'experience' && (
                                    <Button onClick={addExperience} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                                {sectionId === 'education' && (
                                    <Button onClick={addEducation} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                                {sectionId === 'projects' && (
                                    <Button onClick={addProject} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                                {sectionId === 'publications' && (
                                    <Button onClick={addPublication} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                                {sectionId === 'awards' && (
                                    <Button onClick={addAward} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                                {user && sectionId === 'skills' && (
                                    <Button
                                        onClick={() => openImproveModal("skills", Array.isArray(resumeState.skills) ? resumeState.skills.join(", ") : Object.values(resumeState.skills).flat().join(", "))}
                                        variant="ghost"
                                        size="sm"
                                        className="text-amber-400 hover:text-amber-300 font-black uppercase tracking-widest"
                                    >
                                        <Sparkles size={14} /> AI
                                    </Button>
                                )}
                                {sectionId === 'skills' && Array.isArray(resumeState.skills) && (
                                    <Button onClick={() => {
                                        const skillName = prompt("Enter category name for skills (e.g., Technical, Languages):");
                                        if (skillName) {
                                            const newSkills: Record<string, string[]> = { [skillName]: resumeState.skills as string[] };
                                            setResumeState(prev => ({ ...prev, skills: newSkills }));
                                        }
                                    }} variant="ghost" size="sm" className="text-indigo-400 hover:text-indigo-300 font-black uppercase tracking-widest">
                                        <Plus size={14} /> ADD
                                    </Button>
                                )}
                            </div>
                        </div>

                        {sectionId === 'summary' && (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between ml-1">
                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Professional Summary</label>
                                    {user && (
                                    <Button
                                        onClick={() => openImproveModal("summary", resumeState.summary)}
                                        variant="ghost"
                                        size="sm"
                                        className="text-amber-500 font-black uppercase tracking-widest"
                                    >
                                        <Sparkles size={12} /> AI
                                    </Button>
                                    )}
                                </div>
                                <Textarea
                                    rows={4}
                                    value={resumeState.summary}
                                    onChange={(e) => setResumeState(prev => ({ ...prev, summary: e.target.value }))}
                                    className={currentTheme === "dark" ? "bg-white/[0.03] border-white/10 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                                />
                            </div>
                        )}

                        {sectionId === 'experience' && (
                            <div className="space-y-4">
                                {resumeState.experiences.map((exp, idx) => (
                                    <ExperienceCard
                                        key={idx}
                                        exp={exp}
                                        idx={idx}
                                        onUpdate={updateExperience}
                                        onDelete={deleteExperience}
                                        onMoveUp={moveExperienceUp}
                                        onMoveDown={moveExperienceDown}
                                        isFirst={idx === 0}
                                        isLast={idx === resumeState.experiences.length - 1}
                                        currentTheme={currentTheme}
                                        onImprove={user ? (i: number) => openImproveModal("experience", resumeState.experiences[i], i) : undefined}
                                    />
                                ))}
                            </div>
                        )}

                        {sectionId === 'education' && (
                            <div className="space-y-4">
                                {resumeState.education.map((edu, idx) => (
                                    <EducationCard
                                        key={idx}
                                        edu={edu}
                                        idx={idx}
                                        onUpdate={updateEducation}
                                        onDelete={deleteEducation}
                                        onMoveUp={moveEducationUp}
                                        onMoveDown={moveEducationDown}
                                        isFirst={idx === 0}
                                        isLast={idx === resumeState.education.length - 1}
                                        currentTheme={currentTheme}
                                        onImprove={user ? (i: number) => openImproveModal("education", resumeState.education[i], i) : undefined}
                                    />
                                ))}
                            </div>
                        )}

                        {sectionId === 'projects' && (
                            <div className="space-y-4">
                                {resumeState.projects.map((proj, idx) => (
                                    <ProjectCard
                                        key={idx}
                                        proj={proj}
                                        idx={idx}
                                        onUpdate={updateProject}
                                        onDelete={deleteProject}
                                        onMoveUp={moveProjectUp}
                                        onMoveDown={moveProjectDown}
                                        isFirst={idx === 0}
                                        isLast={idx === resumeState.projects.length - 1}
                                        currentTheme={currentTheme}
                                        onImprove={user ? (i: number) => openImproveModal("projects", resumeState.projects[i], i) : undefined}
                                    />
                                ))}
                            </div>
                        )}

                        {sectionId === 'publications' && (
                            <div className="space-y-4">
                                {(resumeState.publications || []).map((pub, idx) => (
                                    <PublicationCard
                                        key={idx}
                                        pub={pub}
                                        idx={idx}
                                        onUpdate={updatePublication}
                                        onDelete={deletePublication}
                                        onMoveUp={movePublicationUp}
                                        onMoveDown={movePublicationDown}
                                        isFirst={idx === 0}
                                        isLast={idx === (resumeState.publications || []).length - 1}
                                        currentTheme={currentTheme}
                                    />
                                ))}
                                {(resumeState.publications || []).length === 0 && (
                                    <div className={`text-center py-4 rounded-xl border border-dashed ${currentTheme === "dark" ? "border-white/10 text-slate-500" : "border-gray-300 text-gray-400"}`}>
                                        <p className="text-xs">No publications added yet. Older drafts may still store publication text in the Summary field — the template keeps rendering it until structured entries are added here.</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {sectionId === 'awards' && (
                            <div className="space-y-4">
                                {(resumeState.certifications || []).map((award, idx) => (
                                    <AwardCard
                                        key={idx}
                                        award={award}
                                        idx={idx}
                                        onUpdate={updateAward}
                                        onDelete={deleteAward}
                                        onMoveUp={moveAwardUp}
                                        onMoveDown={moveAwardDown}
                                        isFirst={idx === 0}
                                        isLast={idx === (resumeState.certifications || []).length - 1}
                                        currentTheme={currentTheme}
                                    />
                                ))}
                                {(resumeState.certifications || []).length === 0 && (
                                    <div className={`text-center py-4 rounded-xl border border-dashed ${currentTheme === "dark" ? "border-white/10 text-slate-500" : "border-gray-300 text-gray-400"}`}>
                                        <p className="text-xs">No awards added. Click ADD to include scholarships, honors, or competition awards.</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {sectionId === 'skills' && (
                            <SkillsSection
                                skills={resumeState.skills}
                                onUpdate={(skills) => setResumeState(prev => ({ ...prev, skills }))}
                                currentTheme={currentTheme}
                            />
                        )}
                    </div>
                );
            })}

            {improveSection && (
                <AIRewriteModal
                    isOpen={true}
                    onClose={closeImproveModal}
                    section={improveSection}
                    item={improveItem}
                    context={improveContext}
                    onAccept={handleImproveAccept}
                    accessToken={accessToken}
                />
            )}
        </div>
    );
}

// Experience Card Component
function ExperienceCard({ exp, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme, onImprove }: any) {
    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 group/item relative hover:border-indigo-500/30 transition-all hover:translate-x-1 hover:bg-white/[0.04] shadow-lg hover:shadow-indigo-500/5">
            <div className="absolute top-4 right-4 flex gap-1">
                {onImprove && (
                    <Button onClick={() => onImprove(idx)} variant="ghost" size="icon-sm" className="text-amber-500 hover:text-amber-400" title="Improve with AI">
                        <Sparkles size={14} />
                    </Button>
                )}
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Company Name</label>
                    <Input
                        value={exp.company}
                        onChange={(e) => onUpdate(idx, 'company', e.target.value)}
                        placeholder="Google"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Job Title</label>
                    <Input
                        value={exp.title}
                        onChange={(e) => onUpdate(idx, 'title', e.target.value)}
                        placeholder="Software Engineer"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Location</label>
                    <Input
                        value={exp.location || ''}
                        onChange={(e) => onUpdate(idx, 'location', e.target.value)}
                        placeholder="Mountain View, CA"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Start</label>
                        <Input
                            value={exp.startDate}
                            onChange={(e) => onUpdate(idx, 'startDate', e.target.value)}
                            placeholder="MM/YY"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">End</label>
                        <Input
                            value={exp.endDate}
                            onChange={(e) => onUpdate(idx, 'endDate', e.target.value)}
                            placeholder="Present"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                </div>
            </div>
            <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Description</label>
                <Textarea
                    rows={3}
                    value={exp.description}
                    onChange={(e) => onUpdate(idx, 'description', e.target.value)}
                    placeholder="Describe your achievements..."
                    className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                />
            </div>
        </div>
    );
}

// Education Card Component
function EducationCard({ edu, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme, onImprove }: any) {
    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 group/item relative hover:border-indigo-500/30 transition-all hover:translate-x-1 hover:bg-white/[0.04] shadow-lg hover:shadow-indigo-500/5">
            <div className="absolute top-4 right-4 flex gap-1">
                {onImprove && (
                    <Button onClick={() => onImprove(idx)} variant="ghost" size="icon-sm" className="text-amber-500 hover:text-amber-400" title="Improve with AI">
                        <Sparkles size={14} />
                    </Button>
                )}
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">School/University</label>
                    <Input
                        value={edu.school}
                        onChange={(e) => onUpdate(idx, 'school', e.target.value)}
                        placeholder="Stanford University"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Degree & Concentration</label>
                    <Input
                        value={edu.degree}
                        onChange={(e) => onUpdate(idx, 'degree', e.target.value)}
                        placeholder="B.S. in Computer Science"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Institution Location</label>
                    <Input
                        value={edu.location || ''}
                        onChange={(e) => onUpdate(idx, 'location', e.target.value)}
                        placeholder="Stanford, CA"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Start Date</label>
                        <Input
                            value={edu.startDate}
                            onChange={(e) => onUpdate(idx, 'startDate', e.target.value)}
                            placeholder="Sep. 2018"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">End / Graduation Date</label>
                        <Input
                            value={edu.endDate}
                            onChange={(e) => onUpdate(idx, 'endDate', e.target.value)}
                            placeholder="May 2022"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">GPA (optional)</label>
                        <Input
                            value={edu.gpa || ''}
                            onChange={(e) => onUpdate(idx, 'gpa', e.target.value)}
                            placeholder="3.85/4.00"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Academic Rank (optional)</label>
                        <Input
                            value={edu.rank || ''}
                            onChange={(e) => onUpdate(idx, 'rank', e.target.value)}
                            placeholder="2/45"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Relevant Coursework (optional)</label>
                    <Input
                        value={edu.coursework || ''}
                        onChange={(e) => onUpdate(idx, 'coursework', e.target.value)}
                        placeholder="Data Structures, Machine Learning, Algorithms"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Academic Awards / Honors (optional)</label>
                    <Input
                        value={edu.honors || ''}
                        onChange={(e) => onUpdate(idx, 'honors', e.target.value)}
                        placeholder="Summa Cum Laude, Dean's List"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Advisor (optional)</label>
                    <Input
                        value={edu.advisor || ''}
                        onChange={(e) => onUpdate(idx, 'advisor', e.target.value)}
                        placeholder="Prof. Jane Smith"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Research Area (optional)</label>
                    <Input
                        value={edu.researchArea || ''}
                        onChange={(e) => onUpdate(idx, 'researchArea', e.target.value)}
                        placeholder="Operations Research and Machine Learning"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Description (optional)</label>
                    <Textarea
                        rows={2}
                        value={edu.description || ''}
                        onChange={(e) => onUpdate(idx, 'description', e.target.value)}
                        placeholder="Additional details, one line per bullet..."
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
            </div>
        </div>
    );
}

// Project Card Component
function ProjectCard({ proj, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme, onImprove }: any) {
    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 group/item relative hover:border-indigo-500/30 transition-all hover:translate-x-1 hover:bg-white/[0.04] shadow-lg hover:shadow-indigo-500/5">
            <div className="absolute top-4 right-4 flex gap-1">
                {onImprove && (
                    <Button onClick={() => onImprove(idx)} variant="ghost" size="icon-sm" className="text-amber-500 hover:text-amber-400" title="Improve with AI">
                        <Sparkles size={14} />
                    </Button>
                )}
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Project Name</label>
                    <Input
                        value={proj.name}
                        onChange={(e) => onUpdate(idx, 'name', e.target.value)}
                        placeholder="My Awesome Project"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Technologies / Tools / Sponsor</label>
                    <Input
                        value={proj.technologies}
                        onChange={(e) => onUpdate(idx, 'technologies', e.target.value)}
                        placeholder="React, TypeScript, Node.js — or funding source (e.g., NSFC grant)"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Project URL (optional)</label>
                    <Input
                        type="url"
                        value={proj.link || ''}
                        onChange={(e) => onUpdate(idx, 'link', e.target.value)}
                        placeholder="https://github.com/you/project"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Description</label>
                    <Textarea
                        rows={3}
                        value={Array.isArray(proj.description) ? proj.description.join('\n') : (proj.description || '')}
                        onChange={(e) => onUpdate(idx, 'description', e.target.value)}
                        placeholder="Describe your project, key features, and your contributions..."
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Start</label>
                        <Input
                            value={proj.startDate}
                            onChange={(e) => onUpdate(idx, 'startDate', e.target.value)}
                            placeholder="2023"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">End</label>
                        <Input
                            value={proj.endDate}
                            onChange={(e) => onUpdate(idx, 'endDate', e.target.value)}
                            placeholder="Present"
                            className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}

// Skills Section Component
function SkillsSection({ skills, onUpdate, currentTheme }: { skills: string[] | Record<string, string[]>; onUpdate: (skills: string[] | Record<string, string[]>) => void; currentTheme?: string }) {
    const inputClass = currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900";

    if (Array.isArray(skills)) {
        const addSkill = (skill: string) => {
            if (skill && !skills.includes(skill)) {
                onUpdate([...skills, skill]);
            }
        };

        const removeSkill = (index: number) => {
            onUpdate(skills.filter((_: any, i: number) => i !== index));
        };

        return (
            <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                    {skills.map((skill: string, idx: number) => (
                        <span key={idx} className="px-3 py-1.5 bg-indigo-500/20 text-indigo-400 text-xs rounded-full flex items-center gap-2 border border-indigo-500/20">
                            {skill}
                            <button onClick={() => removeSkill(idx)} className="cursor-pointer hover:text-red-400 transition-colors">
                                <Trash2 size={12} />
                            </button>
                        </span>
                    ))}
                </div>
                <Input
                    placeholder="Add a skill and press Enter"
                    className={inputClass}
                    onKeyDown={(e: any) => {
                        if (e.key === 'Enter') {
                            addSkill(e.target.value);
                            e.target.value = '';
                        }
                    }}
                />
            </div>
        );
    }

    const skillsData = skills as Record<string, string[]>;

    const addCategory = () => {
        const newCategory = prompt("Enter category name (e.g., Languages, Frameworks):");
        if (newCategory && !skillsData[newCategory]) {
            onUpdate({ ...skillsData, [newCategory]: [] });
        }
    };

    const removeCategory = (category: string) => {
        const { [category]: _, ...rest } = skillsData;
        onUpdate(rest);
    };

    const addSkillToCategory = (category: string, skill: string) => {
        if (skill && !skillsData[category].includes(skill)) {
            onUpdate({
                ...skillsData,
                [category]: [...skillsData[category], skill]
            });
        }
    };

    const removeSkillFromCategory = (category: string, index: number) => {
        onUpdate({
            ...skillsData,
            [category]: skillsData[category].filter((_: any, i: number) => i !== index)
        });
    };

    return (
        <div className="space-y-6">
            {Object.entries(skillsData).map(([category, items]) => (
                <div key={category} className="space-y-3 p-4 rounded-xl bg-white/[0.02] border border-white/10">
                    <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{category}</label>
                        <Button onClick={() => removeCategory(category)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-400">
                            <Trash2 size={14} />
                        </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {items.map((skill: string, idx: number) => (
                            <span key={idx} className="px-3 py-1.5 bg-indigo-500/20 text-indigo-400 text-xs rounded-full flex items-center gap-2 border border-indigo-500/20">
                                {skill}
                                <button onClick={() => removeSkillFromCategory(category, idx)} className="cursor-pointer hover:text-red-400 transition-colors">
                                    <Trash2 size={12} />
                                </button>
                            </span>
                        ))}
                    </div>
                    <Input
                        placeholder={`Add ${category.toLowerCase()} skill and press Enter`}
                        className={inputClass}
                        onKeyDown={(e: any) => {
                            if (e.key === 'Enter') {
                                addSkillToCategory(category, e.target.value);
                                e.target.value = '';
                            }
                        }}
                    />
                </div>
            ))}

            <Button onClick={addCategory} variant="outline" className="w-full border-dashed text-slate-400 uppercase tracking-widest">
                <Plus size={14} /> Add Category
            </Button>
        </div>
    );
}

// Social Link Card Component
function SocialLinkCard({ social, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme }: any) {
    const platformIcons: Record<string, string> = {
        linkedin: "LinkedIn",
        github: "GitHub",
        twitter: "Twitter",
        portfolio: "Portfolio",
        website: "Website",
        dribbble: "Dribbble",
        behance: "Behance"
    };

    const inputClass = currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-white border-gray-200 text-gray-900";

    return (
        <div className={`p-4 rounded-xl border space-y-3 relative group/item transition-all hover:translate-x-1 ${currentTheme === "dark" ? "bg-white/[0.03] border-white/10 hover:border-indigo-500/30" : "bg-gray-100 border-gray-200 hover:border-indigo-400"}`}>
            <div className="absolute top-3 right-3 flex gap-1">
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-300" : "text-slate-400 hover:text-indigo-500"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-300" : "text-slate-400 hover:text-indigo-500"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-400 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Platform</label>
                    <Select
                        value={social.platform}
                        onValueChange={(v) => onUpdate(idx, 'platform', v)}
                    >
                        <SelectTrigger className={`w-full ${inputClass}`}>
                            <SelectValue placeholder="Select Platform" />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(platformIcons).map(([key, label]) => (
                                <SelectItem key={key} value={key}>{label}</SelectItem>
                            ))}
                            <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">URL</label>
                    <Input
                        type="url"
                        value={social.url}
                        onChange={(e) => onUpdate(idx, 'url', e.target.value)}
                        placeholder="https://..."
                        className={inputClass}
                    />
                </div>
            </div>
            {social.platform === 'other' && (
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Custom Platform Name</label>
                    <Input
                        value={social.customName || ''}
                        onChange={(e) => onUpdate(idx, 'customName', e.target.value)}
                        placeholder="e.g., Medium, Dev.to, etc."
                        className={inputClass}
                    />
                </div>
            )}
        </div>
    );
}

// Publication Card Component
function PublicationCard({ pub, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme }: any) {
    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 group/item relative hover:border-indigo-500/30 transition-all hover:translate-x-1 hover:bg-white/[0.04] shadow-lg hover:shadow-indigo-500/5">
            <div className="absolute top-4 right-4 flex gap-1">
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Authors</label>
                    <Input
                        value={pub.authors || ''}
                        onChange={(e) => onUpdate(idx, 'authors', e.target.value)}
                        placeholder="Xiao Yuan, Hua Li"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Publication Title</label>
                    <Input
                        value={pub.title || ''}
                        onChange={(e) => onUpdate(idx, 'title', e.target.value)}
                        placeholder="The Future Urban Transportation Systems"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Venue / Journal / Conference</label>
                    <Input
                        value={pub.venue || ''}
                        onChange={(e) => onUpdate(idx, 'venue', e.target.value)}
                        placeholder="Journal of Operations Research"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Year</label>
                    <Input
                        value={pub.year || ''}
                        onChange={(e) => onUpdate(idx, 'year', e.target.value)}
                        placeholder="2024"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
            </div>
        </div>
    );
}

// Award Card Component (stored in `certifications`; issuer = issuing organization)
function AwardCard({ award, idx, onUpdate, onDelete, onMoveUp, onMoveDown, isFirst, isLast, currentTheme }: any) {
    return (
        <div className="p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4 group/item relative hover:border-indigo-500/30 transition-all hover:translate-x-1 hover:bg-white/[0.04] shadow-lg hover:shadow-indigo-500/5">
            <div className="absolute top-4 right-4 flex gap-1">
                <Button onClick={() => onMoveUp(idx)} disabled={isFirst} variant="ghost" size="icon-sm" className={isFirst ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move up">
                    <ArrowUp size={14} />
                </Button>
                <Button onClick={() => onMoveDown(idx)} disabled={isLast} variant="ghost" size="icon-sm" className={isLast ? "text-slate-700" : "text-slate-600 hover:text-indigo-400"} title="Move down">
                    <ArrowDown size={14} />
                </Button>
                <Button onClick={() => onDelete(idx)} variant="ghost" size="icon-sm" className="text-slate-600 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Award Title</label>
                    <Input
                        value={award.name}
                        onChange={(e) => onUpdate(idx, 'name', e.target.value)}
                        placeholder="First Prize, International Data Science Challenge"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Issuing Organization (optional)</label>
                    <Input
                        value={award.issuer || ''}
                        onChange={(e) => onUpdate(idx, 'issuer', e.target.value)}
                        placeholder="Tsinghua University"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
                <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Date</label>
                    <Input
                        value={award.date}
                        onChange={(e) => onUpdate(idx, 'date', e.target.value)}
                        placeholder="2023.11"
                        className={currentTheme === "dark" ? "bg-black/20 border-white/5 text-white" : "bg-gray-100 border-gray-200 text-gray-900"}
                    />
                </div>
            </div>
        </div>
    );
}
