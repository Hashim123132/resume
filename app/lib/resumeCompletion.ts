import type { ResumeState } from "~/templates/types";

export function calculateResumeCompletion(state: ResumeState): number {
    let totalFields = 0;
    let filledFields = 0;

    // Personal Details (5 fields)
    const personalFields = ['fullName', 'jobTitle', 'email', 'phone', 'location'] as const;
    totalFields += personalFields.length;
    personalFields.forEach(field => {
        if (state.personalDetails[field]?.trim()) filledFields++;
    });

    // Summary (1 field)
    totalFields += 1;
    if (state.summary?.trim()) filledFields++;

    // Experience (4 fields per item: company, title, startDate, description)
    if (state.experiences.length > 0) {
        state.experiences.forEach(exp => {
            totalFields += 4;
            if (exp.company?.trim()) filledFields++;
            if (exp.title?.trim()) filledFields++;
            if (exp.startDate?.trim()) filledFields++;
            if (typeof exp.description === 'string' && exp.description.trim()) filledFields++;
            if (Array.isArray(exp.description) && exp.description.length > 0) filledFields++;
        });
    } else {
        // Count experience section as incomplete
        totalFields += 4;
    }

    // Education (3 fields per item: school, degree, dates)
    if (state.education.length > 0) {
        state.education.forEach(edu => {
            totalFields += 3; // school, degree, dates are essential
            if (edu.school?.trim()) filledFields++;
            if (edu.degree?.trim()) filledFields++;
            // Dates may live in startDate and/or endDate (graduation date);
            // legacy drafts stored a date range in endDate only.
            if ((edu.startDate && edu.startDate.trim()) || (edu.endDate && edu.endDate.trim())) filledFields++;
        });
    } else {
        totalFields += 3;
    }

    // Projects (3 fields per item: name, technologies, description)
    if (state.projects.length > 0) {
        state.projects.forEach(proj => {
            totalFields += 3;
            if (proj.name?.trim()) filledFields++;
            if (proj.technologies?.trim()) filledFields++;
            if (proj.description && proj.description.length > 0) filledFields++;
        });
    }

    // Skills (at least 1 skill)
    totalFields += 1;
    if (Array.isArray(state.skills) && state.skills.length > 0) {
        filledFields += 1;
    }

    const percentage = Math.round((filledFields / totalFields) * 100);
    return Math.min(percentage, 100);
}
