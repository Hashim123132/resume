export interface ParsedResume {
    personalDetails: {
        fullName?: string;
        jobTitle?: string;
        email?: string;
        phone?: string;
        location?: string;
        socials?: { platform: string; url: string }[];
    };
    summary: string;
    experiences: any[];
    education: any[];
    skills: string[];
    projects: any[];
    certifications: any[];
}

// Parse resume text into structured data
export const parseResumeText = (text: string): ParsedResume => {

    // Normalize text: handle PDF extraction artifacts
    // Keep pipe symbols for now - they're used as separators in projects and skills
    let normalizedText = text
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{3,}/g, '\n')  // Only replace 3+ spaces/tabs with newlines
        .replace(/\n[ \t]+/g, '\n')   // Remove leading whitespace after newlines
        .replace(/[ \t]+\n/g, '\n');  // Remove trailing whitespace before newlines

    // Split on newlines and clean up
    let lines = normalizedText.split('\n').map(l => l.trim()).filter(l => l.length > 0);


    // Extract personal details
    const personalDetails: any = {};

    // Email extraction
    const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) personalDetails.email = emailMatch[0];

    // Phone extraction
    const phoneMatch = text.match(/(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/);
    if (phoneMatch) personalDetails.phone = phoneMatch[0];

    // Location extraction
    const locationMatch = text.match(/([A-Z][a-zA-Z\s]+,\s*[A-Z]{2}[\s\d]*|[A-Z][a-zA-Z\s]+,\s*[A-Z][a-zA-Z]+)/);
    if (locationMatch) personalDetails.location = locationMatch[0].trim();

    // Find name - first non-header line without special characters
    const skipKeywords = ['resume', 'cv', 'curriculum', 'vitae', 'name', 'contact', 'profile', 'objective', 'summary', 'email', 'phone', 'address'];
    for (let i = 0; i < Math.min(lines.length, 8); i++) {
        const line = lines[i];
        const lower = line.toLowerCase();
        if (line.length > 2 && line.length < 50 &&
            !skipKeywords.some(k => lower.includes(k)) &&
            !line.includes('@') &&
            !/\d/.test(line) &&
            /^[A-Za-z\s\.\-]+$/.test(line)) {
            personalDetails.fullName = line.substring(0, 50);
            break;
        }
    }

    // Job title - next few lines
    const titleKeywords = ['engineer', 'developer', 'manager', 'designer', 'analyst', 'director', 'consultant', 'specialist', 'coordinator', 'lead', 'senior', 'architect', 'executive', 'officer', 'head', 'chief', 'president', 'ceo', 'cto', 'cfo', 'product', 'marketing', 'sales', 'operations', 'data', 'software'];
    for (let i = 0; i < Math.min(lines.length, 10); i++) {
        const lowerLine = lines[i].toLowerCase();
        if (lines[i].length <= 60 && titleKeywords.some(kw => lowerLine.includes(kw)) && lines[i].length < 80) {
            personalDetails.jobTitle = lines[i].substring(0, 100);
            break;
        }
    }

    // Find section boundaries
    const sectionHeaders = findSectionHeaders(lines);

    // Extract summary - more flexible
    let summary = '';
    const summaryHeader = sectionHeaders.find(h => ['summary', 'objective', 'profile', 'about'].includes(h.name));
    if (summaryHeader) {
        const nextHeader = sectionHeaders.find(h => h.index > summaryHeader.index);
        const endIndex = nextHeader ? nextHeader.index : Math.min(summaryHeader.index + 10, lines.length);
        summary = lines.slice(summaryHeader.index + 1, endIndex)
            .filter(l => l.length > 10 && l.length < 500 && !l.match(/^[A-Z\s]+$/))
            .join(' ')
            .substring(0, 800);
    }

    // If no summary section found, look for text between contact info and first section
    if (!summary && sectionHeaders.length > 0) {
        const firstSectionIdx = sectionHeaders[0].index;
        // Start after contact info (usually first 5-8 lines)
        const startIdx = Math.min(8, firstSectionIdx - 1);
        const potentialSummary = lines.slice(startIdx, firstSectionIdx)
            .filter(l => l.length > 30 && l.length < 500 && !l.match(/^[A-Z\s]+$/))
            .join(' ');
        if (potentialSummary.length > 40) {
            summary = potentialSummary.substring(0, 800);
        }
    }

    // Fallback: look for a long descriptive paragraph early in the document
    if (!summary) {
        for (let i = 3; i < Math.min(lines.length, 15); i++) {
            const line = lines[i];
            if (line.length > 80 && line.length < 500 && !line.match(/^[A-Z\s]+$/)) {
                summary = line.substring(0, 800);
                break;
            }
        }
    }

    // Extract experience
    const experiences = extractExperience(lines, sectionHeaders);

    // Extract education
    const education = extractEducation(lines, sectionHeaders);

    // Extract skills
    const skills = extractSkills(lines, sectionHeaders);

    // Extract projects
    const projects = extractProjects(lines, sectionHeaders);

    // Extract certifications
    const certifications = extractCertifications(lines, sectionHeaders);


    return {
        personalDetails,
        summary,
        experiences,
        education,
        skills,
        projects,
        certifications
    };
};

// Find section headers in the resume
const findSectionHeaders = (lines: string[]): { name: string; index: number }[] => {
    const headers: { name: string; index: number }[] = [];
    const foundSections = new Set<string>();

    const sectionKeywords: { [key: string]: string[] } = {
        'summary': ['summary', 'professional summary', 'career summary', 'profile', 'about', 'about me'],
        'objective': ['objective', 'career objective', 'professional objective'],
        'experience': ['experience', 'work experience', 'professional experience', 'employment', 'work history', 'career history', 'employment history', 'professional background'],
        'education': ['education', 'academic', 'qualifications', 'academic background', 'academic history', 'educational background'],
        'skills': ['skills', 'technical skills', 'core competencies', 'expertise', 'proficiencies', 'technologies', 'technical expertise', 'key skills'],
        'projects': ['projects', 'personal projects', 'key projects', 'project experience'],
        'certifications': ['certifications', 'certificates', 'licenses', 'certification'],
        'languages': ['languages', 'language proficiency'],
        'interests': ['interests', 'hobbies'],
        'references': ['references', 'referees']
    };

    lines.forEach((line, index) => {
        const lowerLine = line.toLowerCase().trim();

        // Skip very long lines (not headers)
        if (lowerLine.length > 50 || lowerLine.length < 3) return;

        for (const [section, keywords] of Object.entries(sectionKeywords)) {
            // Skip if we already found this section
            if (foundSections.has(section)) continue;

            for (const kw of keywords) {
                // Match exact keyword or line containing keyword (more lenient)
                if (lowerLine === kw ||
                    lowerLine.startsWith(kw) ||
                    lowerLine.includes(' ' + kw + ' ') ||
                    lowerLine.includes(kw + ' ') ||
                    lowerLine.includes(' ' + kw)) {
                    headers.push({ name: section, index });
                    foundSections.add(section);
                    break;
                }
            }
        }
    });

    return headers.sort((a, b) => a.index - b.index);
};

// Extract a section's content
const extractSection = (lines: string[], headers: { name: string; index: number }[], targetHeaders: string[]): string => {
    for (const target of targetHeaders) {
        const header = headers.find(h => h.name === target);
        if (header) {
            const nextHeader = headers.find(h => h.index > header.index);
            const endIndex = nextHeader ? nextHeader.index : lines.length;
            const sectionLines = lines.slice(header.index + 1, endIndex);


            // Join lines that look like continuous text
            const content = sectionLines
                .filter(l => l.length > 5 && !l.match(/^[A-Z\s]+$/)) // Filter out headers
                .join(' ')
                .substring(0, 800);

            return content;
        }
    }
    return '';
};

// Extract experience entries
const extractExperience = (lines: string[], headers: { name: string; index: number }[]): any[] => {
    const experiences: any[] = [];
    const expHeader = headers.find(h => h.name === 'experience');
    if (!expHeader) return experiences;

    const nextHeader = headers.find(h => h.index > expHeader.index && h.name !== 'experience');
    const endIndex = nextHeader ? nextHeader.index : Math.min(expHeader.index + 80, lines.length);
    const expLines = lines.slice(expHeader.index + 1, endIndex);


    const yearPattern = /\b(19|20)\d{2}\b/;
    const presentKeywords = ['present', 'current', 'currently working', 'currently', 'working', 'ongoing'];
    const titleKeywords = ['developer', 'engineer', 'manager', 'designer', 'analyst', 'consultant', 'lead', 'senior', 'architect', 'specialist', 'coordinator', 'full stack', 'frontend', 'backend', 'web', 'software'];

    let currentExp: any = null;
    let lineIndex = 0;

    const isNewEntry = (line: string, prevLine?: string): boolean => {
        const lowerLine = line.toLowerCase();
        const hasYear = yearPattern.test(line);
        const hasPresent = presentKeywords.some(kw => lowerLine.includes(kw));
        const hasJobTitle = titleKeywords.some(kw => lowerLine.includes(kw));
        const hasSlash = line.includes(' / ');
        const isShortNonBullet = line.length > 5 && line.length < 80 && !line.startsWith('•') && !line.startsWith('-') && !line.startsWith('*');

        // Check if line looks like a job title (has keywords, is short, or has slash separator)
        const looksLikeJobTitle = hasSlash || (hasJobTitle && isShortNonBullet) || (isShortNonBullet && /^[A-Z]/.test(line));

        return looksLikeJobTitle || hasYear || hasPresent;
    };

    while (lineIndex < expLines.length) {
        const line = expLines[lineIndex];

        // Skip empty lines or obvious section headers
        if (line.length === 0 || line.match(/^[A-Z\s]+$/)) {
            lineIndex++;
            continue;
        }

        // Start new entry if we find a job title, date, or "present/current"
        if (isNewEntry(line)) {

            // Save previous entry
            if (currentExp && (currentExp.title || currentExp.company)) {
                experiences.push(currentExp);
            }

            currentExp = {
                title: '',
                company: '',
                startDate: '',
                endDate: '',
                location: '',
                description: ''
            };

            // Parse dates first
            const dates = line.match(/\b(19|20)\d{2}\b/g);
            const lowerLine = line.toLowerCase();
            const hasPresent = presentKeywords.some(kw => lowerLine.includes(kw));

            if (dates) {
                currentExp.startDate = dates[0] || '';
                currentExp.endDate = hasPresent ? 'Present' : (dates[dates.length - 1] || '');
            } else if (hasPresent) {
                currentExp.endDate = 'Present';
            }

            // If line has " / " separator, it's likely "Title / Company" or "Title / Location"
            if (line.includes(' / ')) {
                const parts = line.split(' / ').map(p => p.trim());
                // Remove dates from parts
                const cleanParts = parts.map(p => p.replace(/\b(19|20)\d{2}\b/g, '').replace(/present|current|currently/gi, '').trim());

                if (cleanParts[0]) {
                    currentExp.title = cleanParts[0];
                }
                if (cleanParts[1]) {
                    // Second part could be subtitle, company, or location
                    currentExp.company = cleanParts[1];
                }
            } else {
                // Extract title by removing dates and present keywords
                currentExp.title = line.replace(/\b(19|20)\d{2}\b/g, '').replace(/present|current|currently/gi, '').trim();
            }

            lineIndex++;

            // Look ahead for company, location, and dates if not found yet
            while (lineIndex < expLines.length && !expLines[lineIndex].startsWith('•') && !expLines[lineIndex].startsWith('-') && !expLines[lineIndex].startsWith('*')) {
                const nextLine = expLines[lineIndex];
                const lowerNextLine = nextLine.toLowerCase();

                // Check if this is a new entry
                if (isNewEntry(nextLine)) {
                    break;
                }

                // Check for location (common patterns: City, ST or Remote)
                if (!currentExp.location && (nextLine.match(/[A-Z][a-z]+,\s*[A-Z]{2}/) ||
                    lowerNextLine.includes('remote') ||
                    lowerNextLine.includes('onsite') ||
                    lowerNextLine.includes('hybrid'))) {
                    currentExp.location = nextLine;
                }
                // Check for company name (not a bullet point, reasonable length)
                else if (!currentExp.company && nextLine.length > 2 && nextLine.length < 60 &&
                    !nextLine.match(/^\d/) &&
                    !lowerNextLine.includes('present') &&
                    !lowerNextLine.includes('current')) {
                    currentExp.company = nextLine;
                }
                // Check for dates
                else if (!currentExp.startDate) {
                    const lineDates = nextLine.match(/\b(19|20)\d{2}\b/g);
                    if (lineDates) {
                        currentExp.startDate = lineDates[0] || '';
                        const lineHasPresent = presentKeywords.some(kw => lowerNextLine.includes(kw));
                        currentExp.endDate = lineHasPresent ? 'Present' : (lineDates[lineDates.length - 1] || '');
                    }
                }

                lineIndex++;
            }

            // Collect bullet points for description
            const descriptionLines: string[] = [];

            while (lineIndex < expLines.length) {
                const nextLine = expLines[lineIndex];

                // Check if this is a new entry - if so, break
                if (isNewEntry(nextLine) && !nextLine.startsWith('•') && !nextLine.startsWith('-') && !nextLine.startsWith('*')) {
                    break;
                }

                // Collect bullet points and description lines
                if (nextLine.startsWith('•') || nextLine.startsWith('-') || nextLine.startsWith('*')) {
                    descriptionLines.push(nextLine.substring(1).trim());
                    lineIndex++;
                } else if (nextLine.length > 3 && !isNewEntry(nextLine)) {
                    // Could be continuation of previous bullet or additional description
                    descriptionLines.push(nextLine);
                    lineIndex++;
                } else {
                    break;
                }
            }

            // Build description from collected lines
            if (descriptionLines.length > 0) {
                currentExp.description = descriptionLines.join('\n');
            }
        } else {
            lineIndex++;
        }
    }

    // Don't forget the last entry
    if (currentExp && (currentExp.title || currentExp.company)) {
        experiences.push(currentExp);
    }

    return experiences.filter(e => e.title || e.company);
};

// Extract education entries
const extractEducation = (lines: string[], headers: { name: string; index: number }[]): any[] => {
    const education: any[] = [];
    const eduHeader = headers.find(h => h.name === 'education');
    if (!eduHeader) {
        return education;
    }


    const nextHeader = headers.find(h => h.index > eduHeader.index && h.name !== 'education');
    const endIndex = nextHeader ? nextHeader.index : Math.min(eduHeader.index + 25, lines.length);
    const eduLines = lines.slice(eduHeader.index + 1, endIndex);


    const degreeKeywords = ['bachelor', 'master', 'bs', 'ba', 'ms', 'ma', 'mba', 'phd', 'doctorate', 'b.sc', 'm.sc', 'b.tech', 'm.tech', 'associate', 'diploma', 'certificate', 'degree'];
    const yearPattern = /\b(19|20)\d{2}\b/g;

    let currentEdu: any = null;

    for (let i = 0; i < eduLines.length; i++) {
        const line = eduLines[i];
        const lowerLine = line.toLowerCase();
        const hasDegree = degreeKeywords.some(kw => lowerLine.includes(kw));
        const years = line.match(yearPattern);

        // New education entry - look for degree keywords, years, or school-like lines
        const looksLikeSchool = /university|college|institute|academy|school/i.test(line);

        if (hasDegree || years || looksLikeSchool) {
            // Save previous
            if (currentEdu && (currentEdu.school || currentEdu.degree)) {
                education.push(currentEdu);
            }

            currentEdu = {
                school: '',
                degree: '',
                startDate: '',
                endDate: '',
                description: ''
            };

            // Extract degree
            if (hasDegree) {
                for (const kw of degreeKeywords) {
                    if (lowerLine.includes(kw)) {
                        const idx = lowerLine.indexOf(kw);
                        const endIdx = Math.min(idx + 60, line.length);
                        currentEdu.degree = line.substring(idx, endIdx).trim();
                        break;
                    }
                }
            }

            // Extract years
            if (years) {
                currentEdu.startDate = years[0];
                currentEdu.endDate = years.length > 1 ? years[years.length - 1] : '';
            }

            // Extract school name
            if (looksLikeSchool) {
                currentEdu.school = line.replace(/\d{4}/, '').replace(/[,|]/g, '').trim();
            } else {
                // Try to find school in the line or next lines
                const parts = line.split(/[,|]/).map(p => p.trim()).filter(p => p.length > 2);
                for (const part of parts) {
                    const lowerPart = part.toLowerCase();
                    if (!degreeKeywords.some(kw => lowerPart.includes(kw)) &&
                        !/\d{4}/.test(part) &&
                        part.length < 80) {
                        if (!currentEdu.school) {
                            currentEdu.school = part;
                        }
                    }
                }
            }

            // Look ahead for school name if not found
            if (!currentEdu.school && i + 1 < eduLines.length) {
                const nextLine = eduLines[i + 1];
                if (nextLine.length > 3 && nextLine.length < 80 &&
                    !yearPattern.test(nextLine) &&
                    !nextLine.startsWith('•')) {
                    currentEdu.school = nextLine;
                }
            }
        } else if (currentEdu && line.length > 5 && line.length < 200) {
            currentEdu.description += (currentEdu.description ? ' ' : '') + line;
        }
    }

    // Save last entry
    if (currentEdu && (currentEdu.school || currentEdu.degree)) {
        education.push(currentEdu);
    }

    return education.filter(e => e.school || e.degree);
};

// Extract skills - handles categorized skills (Languages, Frontend, Backend, etc.)
const extractSkills = (lines: string[], headers: { name: string; index: number }[]): string[] => {
    const skillsHeader = headers.find(h => h.name === 'skills');
    if (!skillsHeader) return [];

    const nextHeader = headers.find(h => h.index > skillsHeader.index);
    const endIndex = nextHeader ? nextHeader.index : Math.min(skillsHeader.index + 20, lines.length);
    const skillsLines = lines.slice(skillsHeader.index + 1, endIndex);


    const allSkills: string[] = [];

    // Category keywords that might precede skills
    const categoryKeywords = ['languages', 'frontend', 'backend', 'databases', 'state management', 'tools', 'deployment', 'frameworks', 'libraries'];

    for (const line of skillsLines) {
        const cleanLine = line.replace(/^[\s•\-\*]+/, '').trim();

        // Skip category headers
        if (categoryKeywords.some(kw => cleanLine.toLowerCase().startsWith(kw + ':'))) {
            // Extract skills after the colon
            const parts = cleanLine.split(':');
            if (parts[1]) {
                const skills = parts[1].split(/[,;|]/).map(s => s.trim()).filter(s => s.length > 0);
                allSkills.push(...skills);
            }
            continue;
        }

        // Check if line has category: skills format
        if (cleanLine.includes(':')) {
            const parts = cleanLine.split(':');
            if (parts[1] && parts[1].length > 0) {
                const skills = parts[1].split(/[,;|]/).map(s => s.trim()).filter(s => s.length > 0);
                allSkills.push(...skills);
                continue;
            }
        }

        // For lines without categories, split by common delimiters
        const separators = /[,;|•·\-]+/;
        const parts = cleanLine.split(separators);
        for (const part of parts) {
            const skill = part.trim();
            // Filter reasonable skill names (not just numbers, not too long)
            if (skill.length > 1 && skill.length < 50 && !skill.match(/^\d+$/) && !categoryKeywords.includes(skill.toLowerCase())) {
                allSkills.push(skill);
            }
        }
    }

    const uniqueSkills = [...new Set(allSkills)].slice(0, 30);
    return uniqueSkills;
};

// Extract certifications
const extractCertifications = (lines: string[], headers: { name: string; index: number }[]): any[] => {
    const certifications: any[] = [];
    const certHeader = headers.find(h => h.name === 'certifications');
    if (!certHeader) return certifications;

    const nextHeader = headers.find(h => h.index > certHeader.index && h.name !== 'certifications');
    const endIndex = nextHeader ? nextHeader.index : Math.min(certHeader.index + 20, lines.length);
    const certLines = lines.slice(certHeader.index + 1, endIndex);


    for (const line of certLines) {
        const cleanLine = line.replace(/^[\s•\-\*]+/, '').trim();
        if (cleanLine.length < 3) continue;

        // Look for year patterns
        const yearPattern = /\b(19|20)\d{2}\b/g;
        const years = cleanLine.match(yearPattern);

        // Split by common separators
        const parts = cleanLine.split(/[,|]/).map(p => p.trim()).filter(p => p.length > 0);

        if (parts.length >= 1) {
            const cert: any = {
                name: parts[0],
                issuer: parts[1] || '',
                date: years ? years[0] : '',
                description: cleanLine
            };
            certifications.push(cert);
        }
    }

    return certifications;
};

// Extract projects
const extractProjects = (lines: string[], headers: { name: string; index: number }[]): any[] => {
    const projects: any[] = [];
    const projHeader = headers.find(h => h.name === 'projects');
    if (!projHeader) return projects;

    const nextHeader = headers.find(h => h.index > projHeader.index && h.name !== 'projects');
    const endIndex = nextHeader ? nextHeader.index : Math.min(projHeader.index + 50, lines.length);
    const projLines = lines.slice(projHeader.index + 1, endIndex);


    let currentProj: any = null;
    let lineIndex = 0;

    const isNewProject = (line: string): boolean => {
        // Project name often followed by tech stack: "Project Name | Tech1, Tech2, Tech3"
        const hasPipe = line.includes('|');
        const isBulletStart = (line.startsWith('•') || line.startsWith('-') || line.startsWith('*')) && line.length < 80;
        const looksLikeTitle = line.length > 3 && line.length < 80 && /^[A-Z]/.test(line) &&
            !line.match(/\b(19|20)\d{2}\b/); // No years
        return hasPipe || isBulletStart || (looksLikeTitle && !line.startsWith('•') && !line.startsWith('-') && !line.startsWith('*'));
    };

    while (lineIndex < projLines.length) {
        const line = projLines[lineIndex];

        // Skip empty lines
        if (line.length === 0) {
            lineIndex++;
            continue;
        }

        if (isNewProject(line)) {
            // Save previous project
            if (currentProj && currentProj.name) {
                projects.push(currentProj);
            }

            currentProj = {
                name: '',
                technologies: '',
                description: '',
                link: ''
            };

            // Parse project name and technologies
            if (line.includes('|')) {
                const parts = line.split('|').map(p => p.trim());
                // Remove bullet marker if present
                currentProj.name = parts[0].replace(/^[•\-*\s]+/, '').trim();
                if (parts[1]) {
                    currentProj.technologies = parts[1];
                }
            } else {
                currentProj.name = line.replace(/^[•\-*\s]+/, '').trim();
            }

            lineIndex++;

            // Collect bullet points for description
            const descriptionLines: string[] = [];

            while (lineIndex < projLines.length) {
                const nextLine = projLines[lineIndex];

                // Check if this is a new project entry
                if (isNewProject(nextLine) && !nextLine.startsWith('•') && !nextLine.startsWith('-') && !nextLine.startsWith('*')) {
                    break;
                }

                // Collect bullet points and description lines
                if (nextLine.startsWith('•') || nextLine.startsWith('-') || nextLine.startsWith('*')) {
                    descriptionLines.push(nextLine.substring(1).trim());
                    lineIndex++;
                } else if (nextLine.length > 3 && !isNewProject(nextLine)) {
                    // Could be continuation of previous bullet
                    descriptionLines.push(nextLine);
                    lineIndex++;
                } else {
                    break;
                }
            }

            // Build description from collected lines
            if (descriptionLines.length > 0) {
                currentProj.description = descriptionLines.join('\n');
            }

            // Look for URL in description
            if (currentProj.description) {
                const urlMatch = currentProj.description.match(/https?:\/\/[^\s]+/);
                if (urlMatch) {
                    currentProj.link = urlMatch[0];
                }
            }
        } else {
            lineIndex++;
        }
    }

    // Save last project
    if (currentProj && currentProj.name) {
        projects.push(currentProj);
    }

    return projects.filter(p => p.name);
};
