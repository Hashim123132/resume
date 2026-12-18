import type { Education, ResumeState } from "~/templates/types";

// True if the value looks like a date/date-range (contains a year or a
// present/expected marker) rather than a location such as "Georgetown, TX".
export function looksLikeDate(value?: string | null): boolean {
    if (!value) return false;
    return /\d{4}|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Present|Expected)\b/i.test(value);
}

// Split a legacy combined range such as "Aug. 2018 -- May 2021" or
// "2018 - 2022" into its start and end parts.
function splitDateRange(value: string): { start: string; end: string } | null {
    const parts = value.split(/\s*(?:--|–|—|\s-\s|\sto\s)\s*/).map(p => p.trim()).filter(Boolean);
    if (parts.length === 2 && looksLikeDate(parts[0]) && looksLikeDate(parts[1])) {
        return { start: parts[0], end: parts[1] };
    }
    return null;
}

// Resolve the location and date-range to display for an education entry,
// understanding both the current shape (location + startDate/endDate) and the
// legacy shape used by older drafts (location stored in startDate, full date
// range stored in endDate).
export function getEducationDisplay(edu: Education): { location: string; dates: string } {
    const location = (edu.location || '').trim();
    const startDate = (edu.startDate || '').trim();
    const endDate = (edu.endDate || '').trim();

    // Legacy shape: startDate holds a non-date (a location) and endDate holds
    // the date range, e.g. jake/yuan drafts with startDate: "Georgetown, TX".
    if (!location && startDate && !looksLikeDate(startDate)) {
        const range = looksLikeDate(endDate) ? splitDateRange(endDate) : null;
        if (range) {
            return { location: startDate, dates: `${range.start} – ${range.end}` };
        }
        // e.g. aline legacy: startDate "Graduation Date", endDate empty.
        if (!endDate) {
            return { location: '', dates: startDate };
        }
        return { location: startDate, dates: endDate };
    }

    const dates = [startDate, endDate].filter(Boolean).join(' – ');
    return { location, dates };
}

// Normalize a single education entry into the canonical shape:
// location holds the institution location; startDate/endDate hold dates.
// Preserves all other keys (spread) so no saved content is dropped.
export function normalizeEducation(edu: Education): Education {
    if (!edu || typeof edu !== 'object') return edu;
    const startDate = (edu.startDate || '').trim();
    const endDate = (edu.endDate || '').trim();

    // Already canonical (has a location, or startDate already looks like a date).
    if ((edu.location && edu.location.trim()) || looksLikeDate(startDate) || (!startDate && !endDate)) {
        return edu;
    }

    // Legacy: startDate holds a location (non-empty, non-date value).
    if (startDate && !looksLikeDate(startDate)) {
        const range = endDate ? splitDateRange(endDate) : null;
        if (range) {
            return { ...edu, location: startDate, startDate: range.start, endDate: range.end };
        }
        if (!endDate) {
            // e.g. "Graduation Date" parked in startDate — move it to endDate.
            return { ...edu, location: '', startDate: '', endDate: startDate };
        }
        return { ...edu, location: startDate, startDate: '', endDate };
    }

    return edu;
}

// Normalize a full resume state (safe for old drafts): only education entries
// are touched, every other field/key is passed through untouched.
export function normalizeResumeState<T extends Partial<ResumeState> | null | undefined>(state: T): T {
    if (!state || !Array.isArray(state.education)) return state;
    const normalizedEducation = state.education.map(normalizeEducation);
    const changed = normalizedEducation.some((edu, i) => edu !== state.education![i]);
    if (!changed) return state;
    return { ...state, education: normalizedEducation } as T;
}
