export interface SocialLink {
    platform: string;
    url: string;
    customName?: string;
}

export interface PersonalDetails {
    fullName: string;
    jobTitle: string;
    email: string;
    phone: string;
    location: string;
    socials?: SocialLink[];
}

export interface Experience {
    company: string;
    title: string;
    startDate: string;
    endDate: string;
    location?: string;
    description: string;
}

export interface Education {
    school: string;
    degree: string;
    location?: string;
    startDate: string;
    endDate: string;
    description: string;
    gpa?: string;
    coursework?: string;
    honors?: string;
    advisor?: string;
    researchArea?: string;
    rank?: string;
}

export interface Project {
    name: string;
    technologies?: string;
    link?: string;
    startDate?: string;
    endDate?: string;
    description: string | string[];
}

export interface Certification {
    name: string;
    issuer: string;
    date: string;
    description: string;
}

export interface Publication {
    authors?: string;
    title?: string;
    venue?: string;
    year?: string;
}

export interface Award {
    name: string;
    organization?: string;
    event?: string;
    date: string;
}

export type FontOption = 'computer-modern' | 'times' | 'garamond' | 'arial' | 'roboto';

export interface ResumeState {
    personalDetails: PersonalDetails;
    summary: string;
    experiences: Experience[];
    education: Education[];
    projects: Project[];
    skills: string[] | Record<string, string[]>;
    certifications?: Certification[];
    publications?: Publication[];
    awards?: Award[];
    fontSize?: 'xs' | 's' | 'm' | 'l' | 'xl';
    spacing?: 'xs' | 's' | 'm' | 'l' | 'xl';
    font?: FontOption;
}

export interface CoverLetterState {
    sender: {
        name: string;
        email: string;
        phone: string;
        location: string;
    };
    recipient: {
        name: string;
        position: string;
        organization: string;
    };
    date: string;
    greeting: string;
    body: string;
    closing: string;
}

export interface TemplateStrategy {
    id: string;
    name: string;
    config: {
        sections: ('personal' | 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'publications' | 'awards')[];
        labels?: Record<string, string>;
    };
    Preview: React.FC<{ state: ResumeState; sectionOrder?: string[] }>;
    generateLatex: (state: ResumeState) => string;
    parseLatex: (latex: string) => Partial<ResumeState>;
}

export interface CoverLetterTemplateStrategy {
    id: string;
    name: string;
    config: {
        sections: ('sender' | 'recipient' | 'body')[];
        labels?: Record<string, string>;
    };
    Preview: React.FC<{ state: CoverLetterState }>;
    generateLatex: (state: CoverLetterState) => string;
    parseLatex: (latex: string) => Partial<CoverLetterState>;
}

export const FONT_OPTIONS: { value: FontOption; label: string; fontFamily: string; latexPackage: string }[] = [
    { value: 'computer-modern', label: 'Computer Modern Serif', fontFamily: '"CMU Serif", Georgia, serif', latexPackage: '' },
    { value: 'times', label: 'Times New Roman', fontFamily: '"Times New Roman", Times, serif', latexPackage: '\\usepackage{mathptmx}' },
    { value: 'garamond', label: 'EB Garamond', fontFamily: '"EB Garamond", Garamond, serif', latexPackage: '\\usepackage{ebgaramond}' },
    { value: 'arial', label: 'Arial', fontFamily: 'Arial, Helvetica, sans-serif', latexPackage: '\\usepackage{helvet}\\renewcommand{\\familydefault}{\\sfdefault}' },
    { value: 'roboto', label: 'Roboto', fontFamily: '"Roboto", sans-serif', latexPackage: '\\usepackage{roboto}' },
];

export const FONT_IMPORTS = `@import url('https://cdn.jsdelivr.net/npm/computer-modern@0.1.3/cmu-serif.css');
@import url('https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,700;1,400&family=Roboto:ital,wght@0,400;0,700;1,400&display=swap');`;

export const DEFAULT_FONT: FontOption = 'computer-modern';
