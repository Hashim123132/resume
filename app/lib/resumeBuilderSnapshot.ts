import type { ResumeState } from "~/templates/types";

// Tab-scoped backup of an in-progress guest resume. This lets a guest travel
// through /auth and return to the builder without losing extracted or edited
// content. It intentionally contains no PDF bytes, job descriptions,
// clarification data, AI payloads, or authentication credentials.
export const RESUME_BUILDER_SNAPSHOT_KEY = "rezlens.resume-builder.guest-snapshot";
export const RESUME_BUILDER_SNAPSHOT_VERSION = 1;
export const RESUME_BUILDER_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;

export interface ResumeBuilderSnapshot {
    version: number;
    savedAt: number;
    expiresAt: number;
    resumeState: ResumeState;
    sectionOrder: string[];
    templateId: string;
    draftId: string | null;
}

export interface ResumeBuilderSnapshotInput {
    resumeState: ResumeState;
    sectionOrder: string[];
    templateId: string;
    draftId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return !!value && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(item => typeof item === "string");
}

function isResumeState(value: unknown): value is ResumeState {
    if (!isRecord(value)) return false;

    const personalDetails = value.personalDetails;
    if (!isRecord(personalDetails)) return false;

    const requiredPersonalFields = ["fullName", "jobTitle", "email", "phone", "location"] as const;
    for (const field of requiredPersonalFields) {
        if (typeof personalDetails[field] !== "string") return false;
    }
    if (personalDetails.socials !== undefined && !Array.isArray(personalDetails.socials)) {
        return false;
    }

    if (typeof value.summary !== "string") return false;
    if (!Array.isArray(value.experiences) || !value.experiences.every(isRecord)) return false;
    if (!Array.isArray(value.education) || !value.education.every(isRecord)) return false;
    if (!Array.isArray(value.projects) || !value.projects.every(isRecord)) return false;

    const skills = value.skills;
    if (Array.isArray(skills)) {
        if (!skills.every(skill => typeof skill === "string")) return false;
    } else if (isRecord(skills)) {
        if (!Object.values(skills).every(isStringArray)) return false;
    } else {
        return false;
    }

    if (value.certifications !== undefined && !Array.isArray(value.certifications)) return false;
    if (value.publications !== undefined && !Array.isArray(value.publications)) return false;
    if (value.awards !== undefined && !Array.isArray(value.awards)) return false;
    if (value.font !== undefined && typeof value.font !== "string") return false;
    if (value.fontSize !== undefined && typeof value.fontSize !== "string") return false;
    if (value.spacing !== undefined && typeof value.spacing !== "string") return false;

    return true;
}

function parseSnapshot(raw: string): ResumeBuilderSnapshot | null {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        return null;
    }

    if (!isRecord(parsed)) return null;
    if (parsed.version !== RESUME_BUILDER_SNAPSHOT_VERSION) return null;

    const savedAt = parsed.savedAt;
    if (typeof savedAt !== "number" || !Number.isFinite(savedAt)) return null;

    const expiresAt = parsed.expiresAt;
    if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) return null;
    if (expiresAt <= Date.now()) return null;

    const resumeState = parsed.resumeState;
    if (!isResumeState(resumeState)) return null;

    const sectionOrder = parsed.sectionOrder;
    if (!isStringArray(sectionOrder)) return null;

    const templateId = parsed.templateId;
    if (typeof templateId !== "string" || templateId.length === 0) return null;

    const draftId = parsed.draftId;
    if (draftId !== null && typeof draftId !== "string") return null;

    return {
        version: RESUME_BUILDER_SNAPSHOT_VERSION,
        savedAt,
        expiresAt,
        resumeState,
        sectionOrder,
        templateId,
        draftId,
    };
}

export function readGuestResumeSnapshot(): ResumeBuilderSnapshot | null {
    if (typeof window === "undefined") return null;

    let raw: string | null;
    try {
        raw = window.sessionStorage.getItem(RESUME_BUILDER_SNAPSHOT_KEY);
    } catch {
        return null;
    }
    if (!raw) return null;

    const snapshot = parseSnapshot(raw);
    if (!snapshot) {
        // Malformed, stale-version, or expired snapshots are safe to discard.
        try {
            window.sessionStorage.removeItem(RESUME_BUILDER_SNAPSHOT_KEY);
        } catch {
            // Storage may be unavailable; the snapshot is simply ignored.
        }
        return null;
    }

    return snapshot;
}

export function writeGuestResumeSnapshot(input: ResumeBuilderSnapshotInput): boolean {
    if (typeof window === "undefined") return false;

    const now = Date.now();
    const snapshot: ResumeBuilderSnapshot = {
        version: RESUME_BUILDER_SNAPSHOT_VERSION,
        savedAt: now,
        expiresAt: now + RESUME_BUILDER_SNAPSHOT_TTL_MS,
        resumeState: input.resumeState,
        sectionOrder: [...input.sectionOrder],
        templateId: input.templateId,
        draftId: input.draftId,
    };

    try {
        window.sessionStorage.setItem(RESUME_BUILDER_SNAPSHOT_KEY, JSON.stringify(snapshot));
        return true;
    } catch {
        return false;
    }
}

export function clearGuestResumeSnapshot(): void {
    if (typeof window === "undefined") return;

    try {
        window.sessionStorage.removeItem(RESUME_BUILDER_SNAPSHOT_KEY);
    } catch {
        // Storage may be unavailable; there is nothing else to clean up.
    }
}
