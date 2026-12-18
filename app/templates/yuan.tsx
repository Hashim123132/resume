import type { TemplateStrategy, ResumeState } from "./types";
import { FONT_OPTIONS, FONT_IMPORTS, DEFAULT_FONT } from "./types";
import { getEducationDisplay } from "~/lib/resumeState";

export const yuanTemplate: TemplateStrategy = {
    id: "yuan",
    name: "Yuan Resume",
    config: {
        sections: ['personal', 'education', 'publications', 'projects', 'experience', 'awards', 'skills'],
        labels: {
            experience: "Internships",
            education: "Education",
            publications: "Publications",
            projects: "Projects",
            awards: "Awards and Honors",
            skills: "Skills"
        }
    },
    Preview: ({ state }) => {
        const { personalDetails, education, experiences, skills, projects } = state;

        /* --- shared inline style objects --- */
        const sectionLabelStyle: React.CSSProperties = {
            fontSize: '9pt',
            fontVariant: 'small-caps',
            letterSpacing: '0.05em',
            lineHeight: '1.3',
            paddingTop: '2px',
            textTransform: 'capitalize',
        };

        const sectionRowStyle: React.CSSProperties = {
            display: 'grid',
            gridTemplateColumns: '100px 1fr',
            gap: '16px',
            paddingTop: '6px',
            paddingBottom: '6px',
            borderTop: '0.5px solid #999',
        };

        return (
            <div style={{
                backgroundColor: 'white',
                color: '#000',
                padding: '0.55in 0.6in',
                minHeight: '297mm',
                fontSize: '10pt',
                lineHeight: '1.4',
                fontFamily: FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT))?.fontFamily ?? FONT_OPTIONS[0].fontFamily,
            }}>
                <style>{`${FONT_IMPORTS}`}</style>
                {/* ===== HEADER ===== */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0px' }}>
                    {/* Name + Title */}
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                        <span style={{
                            fontSize: '28pt',
                            fontVariant: 'small-caps',
                            letterSpacing: '0.04em',
                            fontWeight: 'normal',
                            fontFamily: FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT))?.fontFamily ?? FONT_OPTIONS[0].fontFamily,
                        }}>
                            {personalDetails.fullName}
                        </span>
                        {personalDetails.jobTitle && (
                            <span style={{
                                fontSize: '13pt',
                                fontVariant: 'small-caps',
                                letterSpacing: '0.03em',
                                fontFamily: FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT))?.fontFamily ?? FONT_OPTIONS[0].fontFamily,
                            }}>
                                {personalDetails.jobTitle}
                            </span>
                        )}
                    </div>
                    {/* Contact info - right-aligned */}
                    <div style={{ textAlign: 'right', fontSize: '9pt', lineHeight: '1.5', color: '#000', whiteSpace: 'nowrap' }}>
                        {personalDetails.phone && <div>{personalDetails.phone}</div>}
                        {personalDetails.email && <div>{personalDetails.email}</div>}
                        {personalDetails.socials && personalDetails.socials.map((social, idx) => (
                            <div key={idx}>{social.url.replace(/^https?:\/\//, '')}</div>
                        ))}
                        {/* Location; legacy drafts sometimes stored a URL here */}
                        {personalDetails.location && (
                            <div>{personalDetails.location}</div>
                        )}
                    </div>
                </div>

                {/* Horizontal rule under name */}
                <div style={{ borderTop: '0.4pt solid #000', marginBottom: '2px' }}></div>

                {/* ===== EDUCATION ===== */}
                <div style={sectionRowStyle}>
                    <div style={sectionLabelStyle}>Education</div>
                    <div>
                        {education?.map((edu, i) => {
                            const { location, dates } = getEducationDisplay(edu);
                            return (
                                <div key={i} style={{ marginBottom: i < education.length - 1 ? '8px' : '0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10pt' }}>
                                        <span style={{ fontWeight: 'bold' }}>{edu.school}</span>
                                        <span>{location}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10pt' }}>
                                        <span style={{ fontStyle: 'italic' }}>{edu.degree}</span>
                                        <span>{dates}</span>
                                    </div>
                                    {(edu.advisor || edu.researchArea || edu.gpa || edu.rank || edu.coursework || edu.honors) && (
                                        <div style={{ fontSize: '9.5pt', marginTop: '2px' }}>
                                            {edu.advisor && <div>Advisor: {edu.advisor}</div>}
                                            {edu.researchArea && <div>Research area: {edu.researchArea}</div>}
                                            {edu.gpa && <div>GPA: {edu.gpa}</div>}
                                            {edu.rank && <div>Rank: {edu.rank}</div>}
                                            {edu.coursework && <div>Relevant coursework: {edu.coursework}</div>}
                                            {edu.honors && <div>Honors: {edu.honors}</div>}
                                        </div>
                                    )}
                                    {edu.description && (
                                        <div style={{ fontSize: '9.5pt', marginTop: '2px' }}>
                                            {edu.description.split('\n').map((line, idx) => (
                                                <div key={idx} style={{ paddingLeft: '12px', textIndent: '-12px' }}>
                                                    {line.startsWith('•') ? line : `• ${line.replace(/^[•\-]\s*/, '')}`}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* ===== PUBLICATIONS (structured entries; legacy drafts stored them in summary) ===== */}
                {(() => {
                    const hasPublications = !!(state.publications && state.publications.length > 0);
                    const legacyLines = (state.summary || '').split('\n').filter(l => l.trim());
                    const showLegacy = !hasPublications && legacyLines.length > 0;
                    if (!hasPublications && !showLegacy) return null;
                    return (
                        <div style={sectionRowStyle}>
                            <div style={sectionLabelStyle}>Publications</div>
                            <div style={{ fontSize: '9.5pt', lineHeight: '1.45', textAlign: 'justify' }}>
                                {hasPublications ? (
                                    state.publications!.map((pub, idx) => {
                                        const venueYear = [pub.venue, pub.year].filter(Boolean).join(', ');
                                        const line = [pub.authors, pub.title, venueYear].filter(Boolean).join('. ');
                                        return (
                                            <div key={idx} style={{ marginBottom: '4px' }}>
                                                {idx + 1}. {line}{line.endsWith('.') ? '' : '.'}
                                            </div>
                                        );
                                    })
                                ) : (
                                    legacyLines.map((pub, idx) => (
                                        <div key={idx} style={{ marginBottom: '4px' }}>
                                            {idx + 1}. {pub.replace(/^\d+\.\s*/, '')}
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    );
                })()}

                {/* ===== PROJECTS ===== */}
                {projects && projects.length > 0 && (
                    <div style={sectionRowStyle}>
                        <div style={sectionLabelStyle}>Projects</div>
                        <div>
                            {projects.map((proj, i) => (
                                <div key={i} style={{ marginBottom: i < projects.length - 1 ? '6px' : '0' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10pt' }}>
                                        <span style={{ fontWeight: 'bold' }}>{proj.name}</span>
                                        <span>{[proj.startDate, proj.endDate].filter(Boolean).join(' - ')}</span>
                                    </div>
                                    {proj.technologies && (
                                        <div style={{ fontStyle: 'italic', fontSize: '9.5pt' }}>{proj.technologies}</div>
                                    )}
                                    {proj.link && (
                                        <div style={{ fontSize: '9.5pt' }}>
                                            <a href={proj.link} style={{ color: 'inherit' }}>{proj.link.replace(/^https?:\/\//, '')}</a>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ===== INTERNSHIPS ===== */}
                <div style={sectionRowStyle}>
                    <div style={sectionLabelStyle}>Internships</div>
                    <div>
                        {experiences?.map((exp, i) => (
                            <div key={i} style={{ marginBottom: i < (experiences?.length || 0) - 1 ? '8px' : '0' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10pt' }}>
                                    <span>
                                        <strong>{exp.company}</strong>
                                        {exp.location && <> | {exp.location}</>}
                                    </span>
                                    <span>{(exp.startDate || exp.endDate) ? `${exp.startDate}${exp.startDate && exp.endDate ? ' - ' : ''}${exp.endDate || (exp.startDate ? 'Present' : '')}` : ''}</span>
                                </div>
                                <ul style={{
                                    listStyleType: 'none',
                                    paddingLeft: '16px',
                                    margin: '2px 0 0 0',
                                    fontSize: '9.5pt',
                                }}>
                                    {(Array.isArray(exp.description)
                                        ? exp.description
                                        : (exp.description || '').split('\n').filter(d => d.trim())
                                    ).map((desc, idx) => (
                                        <li key={idx} style={{ marginBottom: '1px' }}>{`\u2022 ${typeof desc === 'string' ? desc.replace(/^[•\-]\s*/, '') : desc}`}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ===== AWARDS AND HONORS (structured awards, with certifications fallback) ===== */}
                {state.awards && state.awards.length > 0 && (
                    <div style={sectionRowStyle}>
                        <div style={{ ...sectionLabelStyle, lineHeight: '1.2' }}>
                            Awards<br />and<br />Honors
                        </div>
                        <div style={{ fontSize: '9.5pt' }}>
                            {state.awards.map((award, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                                    <span>• <em>{award.name}</em>{(award.organization || award.event) ? `, ${award.organization || award.event}` : ''}</span>
                                    <span>{award.date}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Fallback: render awards from certifications if available */}
                {!(state.awards && state.awards.length > 0) && state.certifications && state.certifications.length > 0 && (
                    <div style={sectionRowStyle}>
                        <div style={{ ...sectionLabelStyle, lineHeight: '1.2' }}>
                            Awards<br />and<br />Honors
                        </div>
                        <div style={{ fontSize: '9.5pt' }}>
                            {state.certifications.map((cert, i) => (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                                    <span>• <em>{cert.name}</em>{cert.issuer ? `, ${cert.issuer}` : ''}</span>
                                    <span>{cert.date}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* ===== SKILLS ===== */}
                <div style={sectionRowStyle}>
                    <div style={sectionLabelStyle}>Skills</div>
                    <div style={{ fontSize: '9.5pt' }}>
                        {typeof skills === 'object' && !Array.isArray(skills) ? (
                            Object.entries(skills).map(([category, items]) => (
                                <div key={category} style={{ marginBottom: '1px' }}>
                                    <em>{category}:</em>{' '}
                                    {Array.isArray(items) ? items.join(', ') : items}.
                                </div>
                            ))
                        ) : (
                            <div>
                                <em>Programming:</em>{' '}
                                {Array.isArray(skills) ? skills.join(', ') : skills}.
                            </div>
                        )}
                    </div>
                </div>

                {/* ===== ACADEMIC SERVICES (optional — rendered if data present) ===== */}
                {(state as any).academicServices && (
                    <div style={sectionRowStyle}>
                        <div style={{ ...sectionLabelStyle, lineHeight: '1.2' }}>
                            Academic<br />Services
                        </div>
                        <div style={{ fontSize: '9.5pt' }}>
                            {(state as any).academicServices}
                        </div>
                    </div>
                )}
            </div>
        );
    },
    generateLatex: (state: ResumeState) => {
        const { personalDetails, education, experiences, skills, projects } = state;

        return `%-------------------------------------
% Resume in LaTeX (XeLaTeX)
% Author: HF Yuan
% License: MIT
%-------------------------------------

\\documentclass[a4paper, 10pt]{article}
\\usepackage{myresume}

\\begin{document}

% -------------------- HEADING --------------------
\\begin{flushright}
  ${personalDetails.phone ? `\\item {\\Calluna ${personalDetails.phone}}` : ''}
  ${personalDetails.email ? `\\item {\\Calluna ${personalDetails.email}}` : ''}
  ${(personalDetails.socials?.[0]?.url || personalDetails.location) ? `\\item {\\Calluna ${personalDetails.socials?.[0]?.url || personalDetails.location}}` : ''}
\\end{flushright}\\vspace{-45pt}

\\begin{flushleft}
  {\\Calluna \\fontsize{30pt}{30pt}\\selectfont \\textsc{${personalDetails.fullName?.split(' ')[0] || ''}}} \\quad {\\Calluna \\fontsize{14.5pt}{14.5pt}\\selectfont \\textsc{${personalDetails.fullName?.split(' ').slice(1).join(' ') || ''}}}
  \\noindent\\rule{\\textwidth}{0.4pt}
\\end{flushleft}

% -------------------- EDUCATION --------------------
\\sectionBlock{
\\section{Education}
}{
${education?.map(edu => {
    const { location, dates } = getEducationDisplay(edu);
    const detailItems = [
        edu.advisor ? `Advisor: ${edu.advisor}` : '',
        edu.researchArea ? `Research area: ${edu.researchArea}` : '',
        edu.gpa ? `GPA: ${edu.gpa}` : '',
        edu.rank ? `Rank: ${edu.rank}` : '',
        edu.coursework ? `Relevant coursework: ${edu.coursework}` : '',
        edu.honors ? `Honors: ${edu.honors}` : '',
        edu.description || ''
    ].filter(Boolean);
    return `
\\eduHeading
  {${edu.school}}{${location}}
  {${edu.degree}}{${dates || 'Expected'}}
${detailItems.length > 0 ? `\\itemListStart
${detailItems.map(item => `  \\myItem{${item}}`).join('\n')}
\\itemListEnd` : ''}`;
}).join('')}
}

% -------------------- PUBLICATIONS --------------------
${(() => {
    const hasPublications = !!(state.publications && state.publications.length > 0);
    const legacyLines = (state.summary || '').split('\n').filter(l => l.trim());
    if (hasPublications) {
        return `
\\sectionBlock{
\\section{Publications}
}{
\\pubListStart
${state.publications!.map(pub => {
    const venueYear = [pub.venue, pub.year].filter(Boolean).join(', ');
    const line = [pub.authors, pub.title ? `\\textit{${pub.title}}` : '', venueYear].filter(Boolean).join('. ');
    return `\\item ${line}.`;
}).join('\n')}
\\pubListEnd
}
`;
    }
    if (legacyLines.length > 0) {
        return `
\\sectionBlock{
\\section{Publications}
}{
\\pubListStart
${legacyLines.map(line => `\\item ${line.replace(/^\d+\.\s*/, '')}`).join('\n')}
\\pubListEnd
}
`;
    }
    return '';
})()}

% -------------------- EXPERIENCE --------------------
\\sectionBlock{
\\section{Internships}
}{
${experiences?.map(exp => `
\\internHeading
  {${exp.company}}{${exp.location || ''}}{${exp.startDate} - ${exp.endDate || 'Present'}}
\\itemListStart
${Array.isArray(exp.description)
                ? exp.description.map(d => `  \\myItem{${d}}`).join('\n')
                : (exp.description || '').split('\n').filter(d => d.trim()).map(d => `  \\myItem{${d.replace(/^[•\-]\s*/, '')}}`).join('\n')
            }
\\itemListEnd
`).join('')}
}

% -------------------- PROJECTS --------------------
${projects && projects.length > 0 ? `
\\sectionBlock{
\\section{Projects}
}{
${projects.map(proj => `
\\projHeading
{\\textbf{${proj.name}}}${proj.technologies ? `{${proj.technologies}}` : ''}{${proj.startDate || ''}${proj.startDate && proj.endDate ? ' - ' : ''}${proj.endDate || ''}}
`).join('')}
}
` : ''}

% -------------------- AWARDS AND HONORS --------------------
${(() => {
    const awards = (state.awards && state.awards.length > 0)
        ? state.awards.map(a => ({ name: a.name, org: a.organization || a.event || '', date: a.date }))
        : (state.certifications || []).map(c => ({ name: c.name, org: c.issuer || '', date: c.date }));
    if (awards.length === 0) return '';
    return `
\\sectionBlock{
\\section{Awards and Honors}
}{
${awards.map(a => `\\item \\emph{${a.name}}${a.org ? `, ${a.org}` : ''} \\hfill ${a.date}`).join('\n')}
}
`;
})()}

% -------------------- SKILLS --------------------
\\sectionBlock{
\\section{Skills}
}{
\\skillListStart
\\item \\emph{Programming}: ${typeof skills === 'object' && !Array.isArray(skills) ? Object.values(skills).flat().join(', ') : (Array.isArray(skills) ? skills.join(', ') : skills)}.
\\skillListEnd
}

\\end{document}`;
    },
    parseLatex: (latex: string) => {
        // Extract name
        const nameMatch = latex.match(/\\textsc\{([^}]+)\}.*\\textsc\{([^}]+)\}/);
        const fullName = nameMatch ? `${nameMatch[1]} ${nameMatch[2]}` : '';

        // Extract contact info
        const phoneMatch = latex.match(/\\Calluna\s*\(([^)]+)\)/);
        const emailMatch = latex.match(/\\Calluna\s*([\w.-]+@[\w.-]+\.\w+)/);

        // Extract education
        const eduMatches = latex.matchAll(/\\eduHeading\s*\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}/g);
        const education = Array.from(eduMatches).map(match => ({
            school: match[1],
            location: match[2],
            degree: match[3],
            startDate: '',
            endDate: match[4],
            description: ''
        }));

        // Extract experience
        const expMatches = latex.matchAll(/\\internHeading\s*\{([^}]+)\}\{([^}]+)\}\{([^}]+)\}/g);
        const experiences = Array.from(expMatches).map(match => ({
            company: match[1],
            title: 'Intern',
            startDate: match[3]?.split(' - ')[0] || '',
            endDate: match[3]?.split(' - ')[1] || 'Present',
            location: match[2],
            description: ''
        }));

        return {
            personalDetails: {
                fullName,
                jobTitle: 'Ph.D.',
                email: emailMatch?.[1] || '',
                phone: phoneMatch?.[1] || '',
                location: '',
                socials: []
            },
            summary: '',
            education,
            experiences,
            skills: [],
            projects: []
        };
    }
};

// Default Yuan Resume Data
export const defaultYuanResumeData: Partial<ResumeState> = {
    personalDetails: {
        fullName: "Xiao Yuan",
        jobTitle: "Ph.D.",
        email: "yuanhf@example.com",
        phone: "(+00) 111-2222-3333",
        location: "",
        socials: [
            { platform: "website", url: "http://www.example.com" }
        ]
    },
    summary: "",
    publications: [
        {
            authors: "Xiao Yuan, Hua Li",
            title: "The Future Urban Transportation Systems: Innovations and Challenges",
            venue: "Journal of Operations Research and Optimization",
            year: "2024"
        },
        {
            authors: "Hua Li, Xiao Yuan, John Doe",
            title: "Optimizing Logistics and Supply Chain Networks Using Machine Learning Techniques",
            venue: "International Conference on Operations Research and Machine Learning",
            year: "2023"
        },
        {
            authors: "John Doe, Xiao Yuan, Hua Li",
            title: "Artificial Intelligence in Healthcare: Transforming Diagnostics and Treatment",
            venue: "International Conference on HealthTech Innovations",
            year: "2023"
        }
    ],
    education: [
        {
            school: "Department of Automation, Tsinghua University",
            degree: "Ph.D. in Control Science and Engineering",
            location: "Beijing, China",
            startDate: "2022",
            endDate: "2028 (expected)",
            description: "",
            advisor: "Prof. Xiao Yuan",
            researchArea: "Operations Research and Machine Learning"
        },
        {
            school: "Department of Precision Instrument, Tsinghua University",
            degree: "B.E. in Measurement and Control Technology and Instrument",
            location: "Beijing, China",
            startDate: "2018",
            endDate: "2022",
            description: "",
            gpa: "3.90/4.00",
            rank: "2/45"
        }
    ],
    experiences: [
        {
            company: "ABC Tech Ltd.",
            title: "Intern",
            startDate: "2024.01",
            endDate: "2024.06",
            location: "Shanghai, China",
            description: "Develop engaging content for social media platforms.\nPrepare reports and presentations summarizing research findings."
        },
        {
            company: "XYZ Tech Inc.",
            title: "Intern",
            startDate: "2023.07",
            endDate: "2023.12",
            location: "Shanghai, China",
            description: "Develop engaging content for social media platforms.\nPrepare reports and presentations summarizing research findings."
        }
    ],
    certifications: [
        { name: "First Prize", issuer: "International Data Science Challenge", date: "2023.11", description: "" },
        { name: "Best Innovation Award", issuer: "Tech Startup Pitch Competition", date: "2023.05", description: "" },
        { name: "Excellence in Research Award", issuer: "Annual Research Symposium", date: "2022.12", description: "" },
        { name: "Academic Scholarship", issuer: "Tsinghua University", date: "2022.09", description: "" },
    ],
    skills: {
        "Languages": ["Chinese", "English", "French"],
        "Programming": ["Python", "C++", "MATLAB"]
    },
    projects: [
        {
            name: "Advanced Optimization Techniques for Smart Grid Management",
            technologies: "National Natural Science Foundation of China (NSFC)",
            startDate: "2023.01",
            endDate: "2024.01",
            description: [""]
        },
        {
            name: "Optimizing Urban Traffic Flow Using AI-Based Predictive Models",
            technologies: "Smart Transportation Innovations Grant",
            startDate: "2021.12",
            endDate: "2022.12",
            description: [""]
        }
    ]
};
