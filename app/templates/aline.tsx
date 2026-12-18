import type { TemplateStrategy, ResumeState } from "./types";
import { FONT_OPTIONS, FONT_IMPORTS, DEFAULT_FONT } from "./types";

export const alineTemplate: TemplateStrategy = {
    id: "aline",
    name: "Harvard Standard (Aline R. Antunes)",
    config: {
        sections: ['personal', 'education', 'experience', 'skills'],
        labels: {
            education: "Education",
            experience: "Experience",
            skills: "Skills & Interests"
        }
    },
    Preview: ({ state, sectionOrder = ['education', 'experience', 'skills'] }) => {
        const renderSection = (sectionId: string) => {
            switch (sectionId) {
                case 'education':
                    return (
                        <section key="education">
                            <div style={{
                                textAlign: 'center',
                                fontWeight: 'bold',
                                fontSize: '13px',
                                marginBottom: '4px',
                                marginTop: '2px',
                            }}>Education</div>
                            {state.education.map((edu, i) => (
                                <div key={i} style={{ marginBottom: '10px', fontSize: '11px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontWeight: 'bold' }}>{edu.school}</span>
                                        <span>{edu.location || state.personalDetails.location || ''}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span>{edu.degree}{edu.gpa ? ` GPA: ${edu.gpa}` : ''}</span>
                                        <span>{edu.endDate || edu.startDate || ''}</span>
                                    </div>
                                    {edu.coursework && (
                                        <div style={{ marginTop: '1px' }}>Relevant Coursework: {edu.coursework}</div>
                                    )}
                                    {edu.honors && (
                                        <div style={{ marginTop: '1px' }}>Awards and Honors: {edu.honors}</div>
                                    )}
                                    {edu.description && (
                                        <div style={{ marginTop: '1px' }}>{edu.description}</div>
                                    )}
                                </div>
                            ))}
                        </section>
                    );
                case 'experience':
                    return (
                        <section key="experience">
                            <div style={{
                                textAlign: 'center',
                                fontWeight: 'bold',
                                fontSize: '13px',
                                marginBottom: '4px',
                                marginTop: '2px',
                            }}>Experience</div>
                            {state.experiences.map((exp, i) => {
                                const descriptions = Array.isArray(exp.description)
                                    ? exp.description
                                    : (exp.description || '').split('\n').filter(d => d.trim());

                                return (
                                    <div key={i} style={{ marginBottom: '10px', fontSize: '11px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 'bold' }}>{exp.company}</span>
                                            <span>{exp.location || state.personalDetails.location || ''}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 'bold' }}>{exp.title}</span>
                                            <span>{(exp.startDate || exp.endDate) ? `${exp.startDate}${exp.startDate && exp.endDate ? ' – ' : ''}${exp.endDate || (exp.startDate ? 'Present' : '')}` : ''}</span>
                                        </div>
                                        {descriptions.length > 0 && (
                                            <ul style={{
                                                listStyleType: 'none',
                                                paddingLeft: '18px',
                                                margin: '2px 0 0 0',
                                                fontSize: '10.5px',
                                                lineHeight: '1.35',
                                            }}>
                                                {descriptions.map((desc, idx) => (
                                                    <li key={idx} style={{ marginBottom: '1px' }}>{`\u2022 ${desc}`}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                );
                            })}
                        </section>
                    );
                case 'leadership':
                    return (
                        <section key="leadership">
                            <div style={{
                                textAlign: 'center',
                                fontWeight: 'bold',
                                fontSize: '13px',
                                marginBottom: '4px',
                                marginTop: '2px',
                            }}>Leadership &amp; Activities</div>
                            {(state as any).leadership?.map((item: any, i: number) => {
                                const descriptions = Array.isArray(item.description)
                                    ? item.description
                                    : (item.description || '').split('\n').filter((d: string) => d.trim());

                                return (
                                    <div key={i} style={{ marginBottom: '10px', fontSize: '11px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 'bold' }}>{item.organization || item.company}</span>
                                            <span>{item.location || state.personalDetails.location || ''}</span>
                                        </div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                            <span style={{ fontWeight: 'bold' }}>{item.role || item.title}</span>
                                            <span>{item.startDate} – {item.endDate || 'Present'}</span>
                                        </div>
                                        {descriptions.length > 0 && descriptions[0] && (
<ul style={{
                                                listStyleType: 'none',
                                                paddingLeft: '18px',
                                                margin: '2px 0 0 0',
                                                fontSize: '10.5px',
                                                lineHeight: '1.35',
                                            }}>
                                                {descriptions.map((desc: string, idx: number) => (
                                                    <li key={idx} style={{ marginBottom: '1px' }}>{`\u2022 ${desc}`}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                );
                            }) || null}
                        </section>
                    );
                case 'skills':
                    const skillsData = typeof state.skills === 'object' && !Array.isArray(state.skills)
                        ? state.skills
                        : { Technical: Array.isArray(state.skills) ? state.skills : [] };

                    return Object.keys(skillsData).length > 0 ? (
                        <section key="skills">
                            <div style={{
                                textAlign: 'center',
                                fontWeight: 'bold',
                                fontSize: '13px',
                                marginBottom: '4px',
                                marginTop: '2px',
                            }}>Skills &amp; Interests</div>
                            <div style={{ fontSize: '11px' }}>
                                {Object.entries(skillsData).map(([category, items]) => (
                                    <div key={category} style={{ marginBottom: '2px' }}>
                                        <span style={{ fontWeight: 'bold' }}>{category}:</span>{' '}
                                        {Array.isArray(items) ? items.join(', ') : items}
                                    </div>
                                ))}
                            </div>
                        </section>
                    ) : null;
                default:
                    return null;
            }
        };

        return (
            <div style={{
                backgroundColor: 'white',
                width: '100%',
                height: '100%',
                padding: '24px 16px 8px 16px',
                color: '#000000',
                fontFamily: FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT))?.fontFamily ?? FONT_OPTIONS[0].fontFamily,
                fontSize: '11px',
                lineHeight: '1.3',
            }}>
                <style>{`${FONT_IMPORTS}`}</style>
                {/* Header - Name */}
                <div style={{ textAlign: 'center' }}>
                    <div style={{
                        fontSize: '14px',
                        fontWeight: 'bold',
                    }}>{state.personalDetails.fullName}</div>
                    <div style={{
                        borderBottom: '1px solid black',
                        margin: '3px 0',
                    }}></div>
                </div>

                {/* Contact Info */}
                <div style={{
                    textAlign: 'center',
                    fontSize: '10px',
                    marginBottom: '4px',
                }}>
                    {[
                        state.personalDetails.location,
                        state.personalDetails.email,
                        state.personalDetails.phone,
                        ...(state.personalDetails.socials || []).map(s => s.url.replace(/^https?:\/\//, ''))
                    ].filter(Boolean).join(' \u2022 ')}
                </div>

                {/* Sections */}
                <div>
                    {sectionOrder.map(sectionId => renderSection(sectionId))}
                </div>
            </div>
        );
    },
    generateLatex: (state) => {
        const escapeLatex = (str: string) => {
            if (!str) return "";
            return str
                .replace(/\\/g, '\\textbackslash ')
                .replace(/([\&%$#_{}])/g, '\\$1')
                .replace(/~/g, '\\textasciitilde ')
                .replace(/\^/g, '\\textasciicircum ');
        };

        const currentFont = FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT)) ?? FONT_OPTIONS[0];
        const skillsData = typeof state.skills === 'object' && !Array.isArray(state.skills)
            ? state.skills
            : { Technical: Array.isArray(state.skills) ? state.skills : [] };

        return `\\documentclass[11pt]{article}
${currentFont.latexPackage}
\\usepackage{graphicx}
\\setlength{\\parindent}{0pt}
\\usepackage{hyperref}
\\usepackage{enumitem}
\\usepackage[utf8]{inputenc} 
\\usepackage[T1]{fontenc}
\\usepackage[brazil]{babel}
\\usepackage[left=1.06cm,top=1.7cm,right=1.06cm,bottom=0.49cm]{geometry}

%by: Aline R. Antunes

\\begin{document}
\\begin{center}
    \\textbf{${escapeLatex(state.personalDetails.fullName)}}\\\\ 
    \\hrulefill
\\end{center}

\\begin{center}
    ${[state.personalDetails.location, state.personalDetails.email, state.personalDetails.phone].filter(Boolean).map(escapeLatex).join(' \\textbullet \\ ')}
\\end{center}

\\vspace{0.5pt}

\\begin{center}
    \\textbf{Education}
\\end{center}
${state.education.map(edu => `\\textbf{${escapeLatex(edu.school)}} \\hfill ${escapeLatex(edu.location || state.personalDetails.location || '')}

${escapeLatex(edu.degree)}${edu.gpa ? ` GPA: ${escapeLatex(edu.gpa)}` : ''} \\hfill ${escapeLatex(edu.endDate || edu.startDate || '')}${edu.coursework ? `

Relevant Coursework: ${escapeLatex(edu.coursework)}` : ''}${edu.honors ? `

Awards and Honors: ${escapeLatex(edu.honors)}` : ''}${edu.description ? `

${escapeLatex(edu.description)}` : ''}
`).join('\n\\vspace{12pt}\n')}

\\vspace{12pt}

\\begin{center}
    \\textbf{Experience}
\\end{center}
${state.experiences.map(exp => {
            const descriptions = Array.isArray(exp.description)
                ? exp.description
                : (exp.description || '').split('\\n').filter(d => d.trim());

            return `\\textbf{${escapeLatex(exp.company)}} \\hfill ${escapeLatex(exp.location || state.personalDetails.location || '')}

\\textbf{${escapeLatex(exp.title)}} \\hfill ${escapeLatex(exp.startDate)} -- ${escapeLatex(exp.endDate || 'Present')}
\\begin{itemize}[noitemsep, topsep=0pt, partopsep=0pt, parsep=0pt]
${descriptions.map(d => `    \\item ${escapeLatex(d)}`).join('\n')}
\\end{itemize}`;
        }).join('\n\\vspace{12pt}\n')}

\\vspace{12pt}

\\begin{center}
    \\textbf{Skills \\& Interests}
\\end{center}
${Object.entries(skillsData).map(([category, items]) => {
            const itemsStr = Array.isArray(items) ? items.join(', ') : (items as string);
            return `\\textbf{${escapeLatex(category)}:} ${escapeLatex(itemsStr)}`;
        }).join('\n\n')}

\\end{document}`;
    },
    parseLatex: (latex) => {
        const details: any = {};

        // Parse name from \textbf{Name} in center environment
        const nameMatch = latex.match(/\\begin\{center\}[\s\S]*?\\textbf\{([^}]+)\}/);
        if (nameMatch) details.fullName = nameMatch[1].trim();

        // Parse contact info from center environment
        const contactMatch = latex.match(/\\begin\{center\}[\s\S]*?\\hrulefill[\s\S]*?\\begin\{center\}([\s\S]*?)\\end\{center\}/);
        if (contactMatch) {
            const contactLine = contactMatch[1];
            // Look for patterns like City, State • email • phone
            const emailPattern = contactLine.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
            if (emailPattern) details.email = emailPattern[1];

            const locationPattern = contactLine.match(/([^•\\]+)\\textbullet/);
            if (locationPattern) details.location = locationPattern[1].trim();
        }

        // Parse Education section
        const education: any[] = [];
        const eduSection = latex.match(/\\begin\{center\}\s*\\textbf\{Education\}[\s\S]*?(?=\\begin\{center\}\s*\\textbf\{Experience\}|\\end\{document\})/);
        if (eduSection) {
            // Match \textbf{School} \hfill Location followed by degree line
            const eduBlocks = eduSection[0].match(/\\textbf\{([^}]+)\}\s*\\hfill\s*([^\n]+)\n\n([^\n]+)\\hfill\s*([^\n]+)/g);
            if (eduBlocks) {
                eduBlocks.forEach(block => {
                    const match = block.match(/\\textbf\{([^}]+)\}\s*\\hfill\s*([^\n]+)\n\n([^\n]+)\\hfill\s*([^\n]+)/);
                    if (match) {
                        education.push({
                            school: match[1].trim(),
                            location: match[2].trim(),
                            degree: match[3].trim(),
                            startDate: match[4].trim(),
                            endDate: "",
                            description: ""
                        });
                    }
                });
            }
        }

        // Parse Experience section
        const experiences: any[] = [];
        const expSection = latex.match(/\\begin\{center\}\s*\\textbf\{Experience\}[\s\S]*?(?=\\begin\{center\}\s*\\textbf\{(?:Skills|Leadership)|\\end\{document\})/);
        if (expSection) {
            // Split into individual experience blocks
            const expBlocks = expSection[0].split(/\\textbf\{/).slice(1);
            expBlocks.forEach(block => {
                // First line has organization \hfill location
                const orgMatch = block.match(/^([^}]+)\}\s*\\hfill\s*([^\n]+)\n\n\\textbf\{([^}]+)\}\s*\\hfill\s*([^\n]+)/);
                if (orgMatch) {
                    const company = orgMatch[1].trim();
                    const title = orgMatch[3].trim();
                    const dates = orgMatch[4].trim();

                    // Parse dates
                    const dateMatch = dates.match(/([^-]+)--\s*(.+)/);
                    const startDate = dateMatch ? dateMatch[1].trim() : dates;
                    const endDate = dateMatch ? dateMatch[2].trim() : 'Present';

                    // Extract bullet points
                    const itemMatches = [...block.matchAll(/\\item\s+(.+?)(?=\\item|\\end\{itemize\}|\\vspace|$)/gs)];
                    const descriptions = itemMatches.map(m => m[1].trim());

                    experiences.push({
                        company: company,
                        title: title,
                        startDate: startDate,
                        endDate: endDate,
                        description: descriptions.join('\n')
                    });
                }
            });
        }

        // Parse Skills & Interests
        const skills: Record<string, string[]> = {};
        const skillsSection = latex.match(/\\begin\{center\}\s*\\textbf\{Skills\s*\\&\s*Interests[^}]*\}[\s\S]*?(?=\\end\{document\})/);
        if (skillsSection) {
            const skillMatches = [...skillsSection[0].matchAll(/\\textbf\{([^}]+):\}\s*([^\n]+)/g)];
            skillMatches.forEach(match => {
                const category = match[1].trim();
                const items = match[2].trim().split(',').map(s => s.trim()).filter(s => s);
                skills[category] = items;
            });
        }

        return {
            personalDetails: {
                ...details,
                socials: []
            },
            summary: "",
            education,
            experiences,
            projects: [],
            skills: Object.keys(skills).length > 0 ? skills : []
        };
    }
};

// Default Harvard Resume Data
export const defaultAlineResumeData: Partial<ResumeState> = {
    personalDetails: {
        fullName: "Firstname Lastname",
        jobTitle: "",
        email: "youremail@college.harvard.edu",
        phone: "(617) 555-0123",
        location: "Cambridge, MA",
        socials: []
    },
    education: [
        {
            school: "Harvard University",
            degree: "B.A., Computer Science",
            location: "Cambridge, MA",
            startDate: "Sep. 2019",
            endDate: "May 2023",
            description: "",
            gpa: "3.85/4.00",
            coursework: "Data Structures, Machine Learning, Distributed Systems, Algorithms"
        },
        {
            school: "Brookline High School",
            degree: "High School Diploma",
            location: "Brookline, MA",
            startDate: "Sep. 2015",
            endDate: "Jun. 2019",
            description: "",
            honors: "National Merit Scholar, Valedictorian"
        }
    ],
    experiences: [
        {
            company: "Google",
            title: "Software Engineering Intern",
            location: "Mountain View, CA",
            startDate: "May 2022",
            endDate: "Aug. 2022",
            description: [
                "Built internal tooling in Go serving 2K+ daily users, cutting report generation time by 40%.",
                "Designed and shipped a React dashboard visualizing service-level objectives across 12 teams.",
                "Wrote integration tests that raised pipeline coverage from 71% to 93%."
            ].join('\n')
        },
        {
            company: "Harvard John A. Paulson School of Engineering",
            title: "Undergraduate Research Assistant",
            location: "Cambridge, MA",
            startDate: "Sep. 2021",
            endDate: "May 2022",
            description: [
                "Prototyped graph neural networks for traffic prediction using PyTorch on Harvard's OLCF cluster.",
                "Co-authored a workshop paper on scalable GNN training for urban mobility datasets."
            ].join('\n')
        }
    ],
    skills: {
        "Technical": ["Python", "Go", "React", "PostgreSQL", "Docker"],
        "Language": ["English (native)", "Spanish (professional working proficiency)"],
        "Laboratory": ["PCR", "Gel electrophoresis", "Microscope imaging"],
        "Interests": ["Rock climbing", "Chess", "Urban photography"]
    }
};
