import type { TemplateStrategy, ResumeState } from "./types";
import { FONT_OPTIONS, FONT_IMPORTS, DEFAULT_FONT } from "./types";
import { cn } from "~/lib/utils";

export const modernTemplate: TemplateStrategy = {
    id: "modern",
    name: "Modern Professional",
    config: {
        sections: ['personal', 'summary', 'experience', 'education', 'skills']
    },
    Preview: ({ state }) => {
        const currentFont = FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT)) ?? FONT_OPTIONS[0];
        return (
        <div className="bg-white w-full h-full p-12 text-slate-900" style={{ fontFamily: currentFont.fontFamily }}>
            <style>{`${FONT_IMPORTS}`}</style>
            <div className="border-b-2 border-indigo-600 pb-6 mb-8">
                <h1 className="text-3xl font-black text-slate-900 mb-1 uppercase tracking-tight">{state.personalDetails.fullName || "YOUR NAME"}</h1>
                <p className="text-indigo-600 font-bold tracking-widest text-[11px] mb-4 uppercase">{state.personalDetails.jobTitle || "Job Title"}</p>
                <div className="flex flex-wrap gap-4 text-[10px] text-slate-500 font-bold">
                    <span className="flex items-center gap-1.5">{state.personalDetails.email}</span>
                    <span className="flex items-center gap-1.5">{state.personalDetails.phone}</span>
                    <span className="flex items-center gap-1.5">{state.personalDetails.location}</span>
                    {state.personalDetails.socials?.map((social, idx) => (
                        <span key={idx} className="flex items-center gap-1.5">{social.url.replace(/^https?:\/\//, '')}</span>
                    ))}
                </div>
            </div>

            <div className="space-y-8">
                {state.summary && (
                    <div>
                        <h3 className="text-[10px] font-black text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-[0.2em]">Professional Summary</h3>
                        <p className="text-[10.5px] leading-relaxed text-slate-600 font-medium">{state.summary}</p>
                    </div>
                )}
                <div>
                    <h3 className="text-[10px] font-black text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-[0.2em]">Experience</h3>
                    <div className="space-y-6">
                        {state.experiences.map((exp, i) => (
                            <div key={i}>
                                <div className="flex justify-between items-start mb-1">
                                    <h4 className="text-[11px] font-extrabold text-slate-800">{exp.company}</h4>
                                    <span className="text-[9px] font-bold text-slate-400 uppercase">{exp.startDate}</span>
                                </div>
                                <p className="text-[10px] font-bold text-indigo-600 mb-1.5 uppercase tracking-wider">{exp.title}</p>
                                <ul className="text-[10px] text-slate-600" style={{ paddingLeft: '16px', margin: '4px 0', listStyleType: 'none' }}>
                                    {(Array.isArray(exp.description) ? exp.description : (exp.description || '').split('\n').filter(d => d.trim())).map((desc, idx) => (
                                        <li key={idx}>{`\u2022 ${desc.replace(/^[•\-]\s*/, '')}`}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-8">
                    <div>
                        <h3 className="text-[10px] font-black text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-[0.2em]">Education</h3>
                        {state.education.map((edu, i) => (
                            <div key={i} className="mb-4">
                                <h4 className="text-[10px] font-extrabold text-slate-800">{edu.school}</h4>
                                <p className="text-[10px] font-bold text-indigo-600 uppercase">{edu.degree}</p>
                                <p className="text-[9px] font-bold text-slate-400 mt-0.5 mb-1.5">{edu.startDate}</p>
                                {edu.description && <p className="text-[9px] text-slate-500 leading-tight">{edu.description}</p>}
                            </div>
                        ))}
                    </div>
                    <div>
                        <h3 className="text-[10px] font-black text-slate-900 border-b border-slate-200 pb-2 mb-4 uppercase tracking-[0.2em]">Skills</h3>
                        <div className="flex flex-wrap gap-1.5">
                            {Array.isArray(state.skills) && state.skills.map((skill: string, i: number) => (
                                <span key={i} className="bg-slate-100 px-2 py-1 rounded-sm text-[9px] font-bold text-slate-700 uppercase">{skill}</span>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
    },
    generateLatex: (state) => {
        const escapeLatex = (str: string) => {
            if (!str) return "";
            return str
                .replace(/\\/g, '\\textbackslash ')
                .replace(/([&%$#_{}])/g, '\\$1')
                .replace(/~/g, '\\textasciitilde ')
                .replace(/\^/g, '\\textasciicircum ');
        };

        const currentFont = FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT)) ?? FONT_OPTIONS[0];

        return `\\documentclass[10pt,letterpaper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[T1]{fontenc}
\\usepackage[left=0.75in,top=0.6in,right=0.75in,bottom=0.6in]{geometry}
${currentFont.latexPackage}
\\usepackage[hidelinks]{hyperref}
\\usepackage{titlesec}
\\usepackage{enumitem}

\\titleformat{\\section}{\\large\\bfseries\\scshape}{}{0em}{}[\\titlerule]
\\titlespacing{\\section}{0pt}{10pt}{5pt}

\\begin{document}

{\\Huge\\bfseries ${escapeLatex(state.personalDetails.fullName)}} \\\\[2pt]
{\\color{blue}\\textbf{${escapeLatex(state.personalDetails.jobTitle)}}} \\\\[5pt]
${escapeLatex(state.personalDetails.email)} $|$ ${escapeLatex(state.personalDetails.phone)} $|$ ${escapeLatex(state.personalDetails.location)}

\\section{Professional Summary}
${escapeLatex(state.summary)}

\\section{Experience}
${state.experiences.map(exp => `
\\noindent \\textbf{${escapeLatex(exp.company)}} \\hfill ${escapeLatex(exp.startDate)} \\\\
\\textit{${escapeLatex(exp.title)}}
\\begin{itemize}[leftmargin=*,noitemsep,topsep=0pt]
${(exp.description || "").split('\n').filter(d => d.trim()).map(d => `  \\item ${escapeLatex(d)}`).join('\n')}
\\end{itemize}
`).join('\n')}

\\section{Education}
${state.education.map(edu => `
\\noindent \\textbf{${escapeLatex(edu.school)}} \\hfill ${escapeLatex(edu.startDate)} \\\\
${escapeLatex(edu.degree)}
`).join('\n')}

\\section{Skills}
${Array.isArray(state.skills) ? state.skills.map(s => escapeLatex(s)).join(', ') : ''}

\\end{document}`;
    },
    parseLatex: (latex) => {
        const details: any = {};

        // Try custom command format first (\name{...})
        let nameMatch = latex.match(/\\name\{([^}]*)\}/);
        let emailMatch = latex.match(/\\email\{([^}]*)\}/);
        let phoneMatch = latex.match(/\\phone\{([^}]*)\}/);
        let locationMatch = latex.match(/\\location\{([^}]*)\}/);
        let jobMatch = latex.match(/\\jobtitle\{([^}]*)\}/);

        // If not found, try to extract from document content
        if (!nameMatch) {
            // Look for name in \textbf{\Huge ...} or similar header formats
            const headerMatch = latex.match(/\\textbf\{\\[Hh]uge\s*\\scshape\s*([^}]+)\}/);
            if (headerMatch) details.fullName = headerMatch[1].trim();
        } else {
            details.fullName = nameMatch[1];
        }

        if (!emailMatch) {
            // Look for email pattern in document
            const emailPattern = latex.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
            if (emailPattern) details.email = emailPattern[1];
        } else {
            details.email = emailMatch[1];
        }

        if (!details.fullName) {
            // Try to find name in center environment or header
            const centerNameMatch = latex.match(/\\begin\{center\}[\s\S]*?\\textbf\{\\[Hh]uge\s*\\scshape\s*([^}]+)\}/);
            if (centerNameMatch) details.fullName = centerNameMatch[1].trim();
        }

        // Extract summary from \section{Summary}
        let summary = "";
        const summarySectionMatch = latex.match(/\\section\{Summary\}([\s\S]*?)(?=\\section\{|\\end\{document\})/);
        if (summarySectionMatch) {
            const summaryContent = summarySectionMatch[1];
            // Extract text from itemize or plain text
            const itemMatch = summaryContent.match(/\\item\{([^}]+)\}/);
            if (itemMatch) {
                summary = itemMatch[1].trim();
            } else {
                // Try to get text between itemize
                const textMatch = summaryContent.match(/\\begin\{itemize\}[^}]*\}([\s\S]*?)\\end\{itemize\}/);
                if (textMatch) {
                    const items = textMatch[1].match(/\\item\{([^}]+)\}/g);
                    if (items) {
                        summary = items.map(item => item.replace(/\\item\{([^}]+)\}/, '$1')).join(' ').trim();
                    }
                }
            }
        }

        // Also try \summary{} command
        if (!summary) {
            const summaryMatch = latex.match(/\\summary\{([\s\S]*?)\}/);
            if (summaryMatch) summary = summaryMatch[1].trim();
        }

        // Extract experiences from \section{Experience}
        const experiences: any[] = [];
        const expSectionMatch = latex.match(/\\section\{Experience\}([\s\S]*?)(?=\\section\{|\\end\{document\})/);
        if (expSectionMatch) {
            const expContent = expSectionMatch[1];
            // Look for \resumeSubheading patterns
            const subheadingRegex = /\\resumeSubheading\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}/g;
            let match;
            while ((match = subheadingRegex.exec(expContent)) !== null) {
                const company = match[3].trim();
                const title = match[1].trim();
                const dates = match[2].trim();
                const location = match[4].trim();

                // Find description items after this subheading
                const afterSubheading = expContent.substring(match.index + match[0].length);
                const itemsMatch = afterSubheading.match(/\\resumeItemListStart([\s\S]*?)\\resumeItemListEnd/);
                let description = "";
                if (itemsMatch) {
                    const items = itemsMatch[1].match(/\\resumeItem\{([^}]+)\}/g);
                    if (items) {
                        description = items.map(item => item.replace(/\\resumeItem\{([^}]+)\}/, '$1')).join('\n');
                    }
                }

                experiences.push({
                    company: company,
                    title: title,
                    startDate: dates,
                    endDate: "",
                    description: description
                });
            }
        }

        // Also try \experience{} command format
        if (experiences.length === 0) {
            const expRegex = /\\experience\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}\{([\s\S]*?)\}/g;
            let match;
            while ((match = expRegex.exec(latex)) !== null) {
                experiences.push({
                    company: match[1],
                    title: match[2],
                    startDate: match[3],
                    endDate: "",
                    description: match[4].trim()
                });
            }
        }

        // Extract education from \section{Education}
        const education: any[] = [];
        const eduSectionMatch = latex.match(/\\section\{Education\}([\s\S]*?)(?=\\section\{|\\end\{document\})/);
        if (eduSectionMatch) {
            const eduContent = eduSectionMatch[1];
            // Look for \resumeSubheading patterns in education
            const subheadingRegex = /\\resumeSubheading\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}\{([^}]*)\}/g;
            let match;
            while ((match = subheadingRegex.exec(eduContent)) !== null) {
                education.push({
                    school: match[1].trim(),
                    degree: match[3].trim(),
                    startDate: match[2].trim(),
                    endDate: match[4].trim(),
                    description: ""
                });
            }
        }

        // Also try \education{} command format
        if (education.length === 0) {
            const eduRegex = /\\education\{([^}]*)\}\{([^}]*)\}\{([^}]*)\}/g;
            let match;
            while ((match = eduRegex.exec(latex)) !== null) {
                education.push({
                    school: match[1],
                    degree: match[2],
                    startDate: match[3],
                    endDate: "",
                    description: ""
                });
            }
        }

        // Extract skills from \section{Technical Skills}
        let skills: string[] = [];
        const skillsSectionMatch = latex.match(/\\section\{(?:Technical\s*)?Skills\}([\s\S]*?)(?=\\section\{|\\end\{document\})/);
        if (skillsSectionMatch) {
            const skillsContent = skillsSectionMatch[1];
            // Try to extract from itemize
            const itemizeMatch = skillsContent.match(/\\begin\{itemize\}[^}]*\}([\s\S]*?)\\end\{itemize\}/);
            if (itemizeMatch) {
                const content = itemizeMatch[1];
                // Look for \textbf{Category}: value patterns
                const categoryMatches = content.match(/\\textbf\{([^}]+)\}:\s*([^\\]+)/g);
                if (categoryMatches) {
                    categoryMatches.forEach(cat => {
                        const match = cat.match(/\\textbf\{([^}]+)\}:\s*([^\\]+)/);
                        if (match) {
                            const categorySkills = match[2].split(',').map(s => s.trim()).filter(s => s);
                            skills = [...skills, ...categorySkills];
                        }
                    });
                }
            }
        }

        // Also try \skills{} command format
        if (skills.length === 0) {
            const skillsMatch = latex.match(/\\skills\{([^}]*)\}/);
            if (skillsMatch) {
                skills = skillsMatch[1].split(',').map((s: string) => s.trim()).filter(s => s);
            }
        }

        // Extract projects from \section{Projects}
        const projects: any[] = [];
        const projSectionMatch = latex.match(/\\section\{Projects\}([\s\S]*?)(?=\\section\{|\\end\{document\})/);
        if (projSectionMatch) {
            const projContent = projSectionMatch[1];
            // Look for \resumeProjectHeading patterns
            const projRegex = /\\resumeProjectHeading\{([^}]+)\}\{([^}]*)\}/g;
            let match;
            while ((match = projRegex.exec(projContent)) !== null) {
                const projHeading = match[1];
                const dates = match[2].trim();

                // Extract project name and technologies from heading
                const nameTechMatch = projHeading.match(/\\href\{[^}]+\}\{([^}]+)\}\s*\$\|\$\s*([^\\]+)/);
                const name = nameTechMatch ? nameTechMatch[1].trim() : projHeading;
                const technologies = nameTechMatch ? nameTechMatch[2].trim() : "";

                // Find description items after this heading
                const afterHeading = projContent.substring(match.index + match[0].length);
                const itemsMatch = afterHeading.match(/\\resumeItemListStart([\s\S]*?)\\resumeItemListEnd/);
                const description: string[] = [];
                if (itemsMatch) {
                    const items = itemsMatch[1].match(/\\resumeItem\{([^}]+)\}/g);
                    if (items) {
                        items.forEach(item => {
                            description.push(item.replace(/\\resumeItem\{([^}]+)\}/, '$1'));
                        });
                    }
                }

                projects.push({
                    name: name,
                    technologies: technologies,
                    startDate: dates,
                    endDate: "",
                    description: description
                });
            }
        }

        return {
            personalDetails: {
                ...details,
                socials: []
            },
            summary,
            experiences,
            education,
            projects,
            skills
        };
    }
};
