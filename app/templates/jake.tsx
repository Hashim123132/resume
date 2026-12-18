import type { TemplateStrategy, ResumeState } from "./types";
import { FONT_OPTIONS, FONT_IMPORTS, DEFAULT_FONT } from "./types";
import { getEducationDisplay } from "~/lib/resumeState";

export const jakeTemplate: TemplateStrategy = {
    id: "jake",
    name: "Jake Gutierrez (ATS-Optimized)",
    config: {
        sections: ['personal', 'education', 'experience', 'projects', 'skills'],
        labels: {
            experience: "Experience",
            education: "Education",
            projects: "Projects",
            skills: "Technical Skills"
        }
    },
    Preview: ({ state }) => {
        const currentFont = FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT)) ?? FONT_OPTIONS[0];
        const fontStyles = `
            ${FONT_IMPORTS}
            .no-scrollbar::-webkit-scrollbar { display: none !important; }
            .no-scrollbar { -ms-overflow-style: none !important; scrollbar-width: none !important; }
        `;

        const skillsData = typeof state.skills === 'object' && !Array.isArray(state.skills)
            ? state.skills
            : { Skills: Array.isArray(state.skills) ? state.skills : [] };

        const fScale = { xs: 0.85, s: 1, m: 1.1, l: 1.25, xl: 1.4 }[state.fontSize ?? 's'];
        const sScale = { xs: 0.5, s: 1, m: 1.3, l: 1.7, xl: 2.2 }[state.spacing ?? 's'];
        const sz = (n: number) => `${n * fScale}pt`;
        const sp = (n: number) => `${n * sScale}pt`;
        const spx = (n: number) => `${n * sScale}px`;
        const sin = (n: number) => `${n * sScale}in`;

        return (
            <div className="p-0 bg-gray-100 no-scrollbar">
                <style>{fontStyles}</style>
                <div className="bg-white mx-auto p-[0.5in] text-black no-scrollbar" style={{
                    fontFamily: currentFont.fontFamily,
                    width: '8.5in',
                    minHeight: '11in',
                    fontSize: sz(11),
                    lineHeight: 1 + 0.35 * fScale,
                    overflow: 'auto'
                }}>
                    {/* Header */}
                    <div className="text-center">
                        <h1 style={{
                            fontSize: sz(25.74),
                            fontWeight: 'bold',
                            fontVariant: 'small-caps',
                            marginBottom: sp(1)
                        }}>
                            {state.personalDetails?.fullName}
                        </h1>
                        <div style={{ fontSize: sz(10) }}>
                            {state.personalDetails?.phone} | {state.personalDetails?.email}
                            {state.personalDetails?.socials && state.personalDetails.socials.length > 0 && (
                                <>
                                    {' | '}
                                    {state.personalDetails.socials.map((social, idx) => (
                                        <span key={idx}>
                                            {social.url.replace(/^https?:\/\//, '').replace(/^www\./, '')}
                                            {idx < state.personalDetails.socials!.length - 1 ? ' | ' : ''}
                                        </span>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>

                    {/* Education */}
                    <section style={{ marginBottom: '0', pageBreakInside: 'avoid' }}>
                        <h2 style={{
                            fontSize: sz(12),
                            fontVariant: 'small-caps',
                            borderBottom: '1px solid black',
                            marginBottom: spx(2),
                            marginTop: '0'
                        }}>Education</h2>
                        {state.education?.map((edu, i) => {
                            const { location, dates } = getEducationDisplay(edu);
                            return (
                                <div key={i} style={{ marginBottom: sp(4) }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                        <span style={{ fontWeight: 'bold' }}>{edu.school}</span>
                                        <span style={{ textAlign: 'right' }}>{location}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontStyle: 'italic', fontSize: sz(10) }}>
                                        <span>{edu.degree}</span>
                                        <span style={{ textAlign: 'right' }}>{dates}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </section>

                    {/* Experience */}
                    <section style={{ marginBottom: '0', pageBreakInside: 'avoid' }}>
                        <h2 style={{
                            fontSize: sz(12),
                            fontVariant: 'small-caps',
                            borderBottom: '1px solid black',
                            marginBottom: spx(2),
                            marginTop: '0'
                        }}>Experience</h2>
                        {state.experiences?.map((exp, i) => (
                            <div key={i} style={{ marginBottom: sp(4) }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span style={{ fontWeight: 'bold' }}>{exp.title}</span>
                                    <span style={{ textAlign: 'right' }}>{exp.startDate} – {exp.endDate || 'Present'}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontStyle: 'italic', fontSize: sz(10) }}>
                                    <span>{exp.company}</span>
                                    <span style={{ textAlign: 'right' }}>{exp.location || state.personalDetails?.location || ''}</span>
                                </div>
                                <ul style={{ marginLeft: sin(0.15), marginTop: sp(2), listStyleType: 'none' }}>
                                    {(Array.isArray(exp.description) ? exp.description : (exp.description || '').split('\n')).filter(d => d.trim()).map((desc, idx) => (
                                        <li key={idx} style={{ fontSize: sz(10), marginBottom: sp(2) }}>
                                            {`\u2022 ${desc.replace(/^[•\-]\s*/, '')}`}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </section>

                    {/* Projects */}
                    <section style={{ marginBottom: '0', pageBreakInside: 'avoid' }}>
                        <h2 style={{
                            fontSize: sz(12),
                            fontVariant: 'small-caps',
                            borderBottom: '1px solid black',
                            marginBottom: spx(2),
                            marginTop: '0'
                        }}>Projects</h2>
                        {state.projects?.map((proj, i) => (
                            <div key={i} style={{ marginBottom: sp(4) }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: sz(10) }}>
                                    <span>
                                        <span style={{ fontWeight: 'bold' }}>{proj.name}</span>
                                        {proj.technologies && <span style={{ fontStyle: 'italic' }}> | {proj.technologies}</span>}
                                        {proj.link && (
                                            <span style={{ fontStyle: 'italic' }}>
                                                {' | '}
                                                <a href={proj.link} style={{ color: 'inherit' }}>{proj.link.replace(/^https?:\/\//, '').replace(/^www\./, '')}</a>
                                            </span>
                                        )}
                                    </span>
                                    {(proj.startDate || proj.endDate) && (
                                        <span style={{ fontStyle: 'italic', textAlign: 'right' }}>{proj.startDate}{(proj.startDate && proj.endDate) ? ' – ' : ''}{proj.endDate || (proj.startDate ? 'Present' : '')}</span>
                                    )}
                                </div>
                                <ul style={{ marginLeft: sin(0.15), marginTop: sp(2), listStyleType: 'none' }}>
                                    {(Array.isArray(proj.description) ? proj.description : (proj.description || '').split('\n')).filter(d => d.trim()).map((desc, idx) => (
                                        <li key={idx} style={{ fontSize: sz(10), marginBottom: sp(2) }}>{`\u2022 ${desc}`}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </section>

                    {/* Technical Skills */}
                    <section style={{ marginTop: '0', pageBreakInside: 'avoid' }}>
                        <h2 style={{
                            fontSize: sz(12),
                            fontVariant: 'small-caps',
                            borderBottom: '1px solid black',
                            marginBottom: spx(2),
                            marginTop: '0'
                        }}>Technical Skills</h2>
                        <div style={{ fontSize: sz(10) }}>
                            {Object.entries(skillsData).map(([category, items]) => (
                                <div key={category}>
                                    <span style={{ fontWeight: 'bold' }}>{category}:</span>{' '}
                                    {Array.isArray(items) ? items.join(', ') : items}
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        );
    },
    generateLatex: (state) => {
        const escapeLatex = (str: string) => (str || "").replace(/([&%$#_{}])/g, '\\$1');
        const skillsData = typeof state.skills === 'object' && !Array.isArray(state.skills) ? state.skills : { Skills: [] };

        const currentFont = FONT_OPTIONS.find(f => f.value === (state.font ?? DEFAULT_FONT)) ?? FONT_OPTIONS[0];
        const socialsLatex = state.personalDetails.socials && state.personalDetails.socials.length > 0
            ? ' $|$ ' + state.personalDetails.socials.map(social => {
                const displayUrl = social.url.replace(/^https?:\/\//, '').replace(/^www\./, '');
                return `\\href{${escapeLatex(social.url)}}{${escapeLatex(displayUrl)}}`;
            }).join(' $|$ ')
            : '';

        return `\\documentclass[letterpaper,11pt]{article}
${currentFont.latexPackage}

\\usepackage{latexsym}
\\usepackage[empty]{fullpage}
\\usepackage{titlesec}
\\usepackage{marvosym}
\\usepackage[usenames,dvipsnames]{color}
\\usepackage{verbatim}
\\usepackage{enumitem}
\\usepackage[hidelinks]{hyperref}
\\usepackage{fancyhdr}
\\usepackage[english]{babel}
\\usepackage{tabularx}
\\input{glyphtounicode}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyfoot{}
\\renewcommand{\\headrulewidth}{0pt}
\\renewcommand{\\footrulewidth}{0pt}

\\addtolength{\\oddsidemargin}{-0.5in}
\\addtolength{\\evensidemargin}{-0.5in}
\\addtolength{\\textwidth}{1in}
\\addtolength{\\topmargin}{-.5in}
\\addtolength{\\textheight}{1.0in}

\\urlstyle{same}

\\raggedbottom
\\raggedright
\\setlength{\\tabcolsep}{0in}

\\titleformat{\\section}{\\vspace{-4pt}\\scshape\\raggedright\\large}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]

\\pdfgentounicode=1

\\newcommand{\\resumeItem}[1]{
  \\item\\small{
    {#1 \\vspace{-2pt}}
  }
}

\\newcommand{\\resumeSubheading}[4]{
  \\vspace{-2pt}\\item
    \\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
      \\textbf{#1} & #2 \\\\
      \\textit{\\small#3} & \\textit{\\small #4} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeSubSubheading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\textit{\\small#1} & \\textit{\\small #2} \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeProjectHeading}[2]{
    \\item
    \\begin{tabular*}{0.97\\textwidth}{l@{\\extracolsep{\\fill}}r}
      \\small#1 & #2 \\\\
    \\end{tabular*}\\vspace{-7pt}
}

\\newcommand{\\resumeSubItem}[1]{\\resumeItem{#1}\\vspace{-4pt}}

\\renewcommand\\labelitemii{$\\vcenter{\\hbox{\\tiny$\\bullet$}}$}

\\newcommand{\\resumeSubHeadingListStart}{\\begin{itemize}[leftmargin=0.15in, label={}]}
\\newcommand{\\resumeSubHeadingListEnd}{\\end{itemize}}
\\newcommand{\\resumeItemListStart}{\\begin{itemize}}
\\newcommand{\\resumeItemListEnd}{\\end{itemize}\\vspace{-5pt}}

\\begin{document}

\\begin{center}
    \\textbf{\\Huge \\scshape ${escapeLatex(state.personalDetails.fullName)}} \\\\ \\vspace{1pt}
    \\small ${escapeLatex(state.personalDetails.phone)} $|$ \\href{mailto:${escapeLatex(state.personalDetails.email)}}{\\underline{${escapeLatex(state.personalDetails.email)}}}${socialsLatex}
\\end{center}

\\section{Education}
  \\resumeSubHeadingListStart
${state.education.map(edu => {
    const { location, dates } = getEducationDisplay(edu);
    return `    \\resumeSubheading
      {${escapeLatex(edu.school)}}{${escapeLatex(location)}}
      {${escapeLatex(edu.degree)}}{${escapeLatex(dates)}}`;
}).join('\n')}
  \\resumeSubHeadingListEnd

\\section{Experience}
  \\resumeSubHeadingListStart
${state.experiences.map(exp => `
    \\resumeSubheading
      {${escapeLatex(exp.title)}}{${escapeLatex(exp.startDate)} -- ${escapeLatex(exp.endDate || 'Present')}}
      {${escapeLatex(exp.company)}}{${escapeLatex(exp.location || state.personalDetails.location || '')}}
      \\resumeItemListStart
${(Array.isArray(exp.description) ? exp.description : (exp.description || '').split('\n')).filter(d => d.trim()).map(d => `        \\resumeItem{${escapeLatex(d)}}`).join('\n')}
      \\resumeItemListEnd`).join('\n')}
  \\resumeSubHeadingListEnd

\\section{Projects}
    \\resumeSubHeadingListStart
${state.projects.map(proj => `      \\resumeProjectHeading
          {\\textbf{${escapeLatex(proj.name)}}${proj.technologies ? ` $|$ \\emph{${escapeLatex(proj.technologies)}}` : ''}${proj.link ? ` $|$ \\href{${escapeLatex(proj.link)}}{${escapeLatex(proj.link.replace(/^https?:\/\//, '').replace(/^www\./, ''))}}` : ''}}{${escapeLatex(proj.startDate || '')}${proj.startDate && proj.endDate ? ` -- ${escapeLatex(proj.endDate)}` : escapeLatex(proj.endDate || (proj.startDate ? 'Present' : ''))}}
          \\resumeItemListStart
${(Array.isArray(proj.description) ? proj.description : (proj.description || '').split('\n')).filter(d => d.trim()).map(d => `            \\resumeItem{${escapeLatex(d)}}`).join('\n')}
          \\resumeItemListEnd`).join('\n')}
    \\resumeSubHeadingListEnd

\\section{Technical Skills}
 \\begin{itemize}[leftmargin=0.15in, label={}]
    \\small{\\item{
     ${Object.entries(skillsData).map(([cat, items]) => `\\textbf{${escapeLatex(cat)}}{: ${escapeLatex(Array.isArray(items) ? items.join(', ') : items)}}`).join(' \\\\\\\\\n     ')}
    }}
 \\end{itemize}

\\end{document}`;
    },
    parseLatex: (latex): Partial<ResumeState> => {
        return {
            personalDetails: {
                fullName: "",
                jobTitle: "",
                email: "",
                phone: "",
                location: "",
                socials: []
            },
            education: [],
            experiences: [],
            projects: [],
            skills: []
        };
    }
};

export const defaultJakeResumeData: Partial<ResumeState> = {
    personalDetails: {
        fullName: "Jake Ryan",
        jobTitle: "Software Engineer",
        email: "jake@su.edu",
        phone: "123-456-7890",
        location: "Georgetown, TX",
        socials: [
            { platform: "linkedin", url: "https://linkedin.com/in/jake" },
            { platform: "github", url: "https://github.com/jake" }
        ]
    },
    summary: "",
    education: [
        {
            school: "Southwestern University",
            degree: "Bachelor of Arts in Computer Science, Minor in Business",
            location: "Georgetown, TX",
            startDate: "Aug. 2018",
            endDate: "May 2021",
            description: ""
        },
        {
            school: "Blinn College",
            degree: "Associate's in Liberal Arts",
            location: "Bryan, TX",
            startDate: "Aug. 2014",
            endDate: "May 2018",
            description: ""
        }
    ],
    experiences: [
        {
            title: "Undergraduate Research Assistant",
            company: "Texas A&M University",
            startDate: "June 2020",
            endDate: "Present",
            location: "College Station, TX",
            description: "Developed a REST API using FastAPI and PostgreSQL to store data from learning management systems\nDeveloped a full-stack web application using Flask, React, PostgreSQL and Docker to analyze GitHub data\nExplored ways to visualize GitHub collaboration in a classroom setting"
        },
        {
            title: "Information Technology Support Specialist",
            company: "Southwestern University",
            startDate: "Sep. 2018",
            endDate: "Present",
            location: "Georgetown, TX",
            description: "Communicate with managers to set up campus computers used on campus\nAssess and troubleshoot computer problems brought by students, faculty and staff\nMaintain upkeep of computers, classroom equipment, and 200 printers across campus"
        },
        {
            title: "Artificial Intelligence Research Assistant",
            company: "Southwestern University",
            startDate: "May 2019",
            endDate: "July 2019",
            location: "Georgetown, TX",
            description: "Explored methods to generate video game dungeons based off of The Legend of Zelda\nDeveloped a game in Java to test the generated dungeons\nContributed 50K+ lines of code to an established codebase via Git\nConducted a human subject study to determine which video game dungeon generation technique is enjoyable\nWrote an 8-page paper and gave multiple presentations on-campus\nPresented virtually to the World Conference on Computational Intelligence"
        }
    ],
    projects: [
        {
            name: "Gitlytics",
            technologies: "Python, Flask, React, PostgreSQL, Docker",
            startDate: "June 2020",
            endDate: "Present",
            description: "Developed a full-stack web application using with Flask serving a REST API with React as the frontend\nImplemented GitHub OAuth to get data from user's repositories\nVisualized GitHub data to show collaboration\nUsed Celery and Redis for asynchronous tasks"
        },
        {
            name: "Simple Paintball",
            technologies: "Spigot API, Java, Maven, TravisCI, Git",
            startDate: "May 2018",
            endDate: "May 2020",
            description: "Developed a Minecraft server plugin to entertain kids during free time for a previous job\nPublished plugin to websites gaining 2K+ downloads and an average 4.5/5-star review\nImplemented continuous delivery using TravisCI to build the plugin upon new a release\nCollaborated with Minecraft server administrators to suggest features and get feedback about the plugin"
        }
    ],
    skills: {
        "Languages": ["Java", "Python", "C/C++", "SQL (Postgres)", "JavaScript", "HTML/CSS", "R"],
        "Frameworks": ["React", "Node.js", "Flask", "JUnit", "WordPress", "Material-UI", "FastAPI"],
        "Developer Tools": ["Git", "Docker", "TravisCI", "Google Cloud Platform", "VS Code", "Visual Studio", "PyCharm", "IntelliJ", "Eclipse"],
        "Libraries": ["pandas", "NumPy", "Matplotlib"]
    }
};
