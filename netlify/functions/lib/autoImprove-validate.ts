export type Severity = "critical" | "important" | "optional";

export interface AutoImproveIssue {
  id: string;
  severity: Severity;
  section: "summary" | "experience" | "education" | "projects" | "skills";
  path: string;
  problem: string;
  whyItMatters: string;
  proposedValue: any;
}

export interface ReviewedNoChange {
  section: string;
  note: string;
}

export interface UnresolvedIssue {
  section: string;
  problem: string;
  reason: string;
}

export interface AutoImproveResult {
  issues: AutoImproveIssue[];
  reviewedNoChange: ReviewedNoChange[];
  unresolved: UnresolvedIssue[];
}

const SEVERITIES = new Set(["critical", "important", "optional"]);
const SECTIONS = new Set(["summary", "experience", "education", "projects", "skills"]);

const PATH_PATTERNS: { regex: RegExp; kind: "text" | "date" | "skills" }[] = [
  { regex: /^summary$/, kind: "text" },
  { regex: /^skills$/, kind: "skills" },
  { regex: /^experiences\[(\d+)\]\.description$/, kind: "text" },
  { regex: /^projects\[(\d+)\]\.description$/, kind: "text" },
  { regex: /^education\[(\d+)\]\.description$/, kind: "text" },
  { regex: /^experiences\[(\d+)\]\.(startDate|endDate)$/, kind: "date" },
  { regex: /^education\[(\d+)\]\.(startDate|endDate)$/, kind: "date" },
];

const MAX_ISSUES = 12;
const MAX_TEXT = 2500;
const MAX_SUMMARY = 1500;
const MAX_SKILL_ITEM = 80;
const MAX_SKILLS = 80;
const MAX_PROBLEM = 500;

function getYears(value: string): string[] {
  return value.match(/\b(19|20)\d{2}\b/g) || [];
}

function pathExists(resume: Record<string, any>, path: string): { exists: boolean; kind: string; current: any } {
  for (const { regex, kind } of PATH_PATTERNS) {
    const m = path.match(regex);
    if (!m) continue;

    if (path === "summary") {
      return { exists: typeof resume.summary === "string", kind, current: resume.summary };
    }
    if (path === "skills") {
      const s = resume.skills;
      return { exists: Array.isArray(s) || (s && typeof s === "object"), kind, current: s };
    }

    const listName = m[1] !== undefined ? path.split(/[.[]/)[0] : "";
    const idx = parseInt(m[1] ?? m[2] ?? "-1", 10);
    const list = resume[listName];
    if (!Array.isArray(list) || isNaN(idx) || idx < 0 || idx >= list.length) {
      return { exists: false, kind, current: undefined };
    }
    const field = path.split(".")[1];
    const entry = list[idx];
    return { exists: entry && typeof entry === "object" && field in entry, kind, current: entry?.[field] };
  }
  return { exists: false, kind: "", current: undefined };
}

function validProposedValue(kind: string, proposed: any, current: any, path: string): boolean {
  if (kind === "skills") {
    if (Array.isArray(current)) {
      if (!Array.isArray(proposed)) return false;
      if (proposed.length === 0 || proposed.length > MAX_SKILLS) return false;
      return proposed.every(
        (s: any) => typeof s === "string" && s.trim().length > 0 && s.length <= MAX_SKILL_ITEM
      );
    }
    if (current && typeof current === "object") {
      if (!proposed || typeof proposed !== "object" || Array.isArray(proposed)) return false;
      const keys = Object.keys(current);
      if (keys.length === 0) return false;
      if (Object.keys(proposed).length !== keys.length) return false;
      return keys.every((k) => {
        const arr = proposed[k];
        return (
          Array.isArray(arr) &&
          arr.length > 0 &&
          arr.every((s: any) => typeof s === "string" && s.trim().length > 0 && s.length <= MAX_SKILL_ITEM)
        );
      });
    }
    return false;
  }

  if (typeof proposed !== "string") return false;
  const trimmed = proposed.trim();
  if (!trimmed) return false;

  if (kind === "date") {
    if (typeof current !== "string") return false;
    const proposedYears = getYears(proposed);
    const currentYears = getYears(current);
    // Formatting-only: every year mentioned must already exist in the original value.
    return proposedYears.every((y) => currentYears.includes(y)) && proposed.length <= 60;
  }

  const max = path === "summary" ? MAX_SUMMARY : MAX_TEXT;
  return trimmed.length <= max;
}

export function validateAutoImproveOutput(raw: string, resume: Record<string, any>): AutoImproveResult {
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return { issues: [], reviewedNoChange: [], unresolved: [] };
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      return { issues: [], reviewedNoChange: [], unresolved: [] };
    }
  }

  const issues: AutoImproveIssue[] = [];
  const seenPaths = new Set<string>();

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];
  for (const item of rawIssues) {
    if (issues.length >= MAX_ISSUES) break;
    if (!item || typeof item !== "object") continue;

    const severity = String(item.severity || "").toLowerCase();
    if (!SEVERITIES.has(severity)) continue;

    const section = String(item.section || "").toLowerCase();
    if (!SECTIONS.has(section)) continue;

    const path = typeof item.path === "string" ? item.path.trim() : "";
    if (!path || seenPaths.has(path)) continue;

    const { exists, kind, current } = pathExists(resume, path);
    if (!exists) continue;

    const problem = typeof item.problem === "string" ? item.problem.trim().slice(0, MAX_PROBLEM) : "";
    if (!problem) continue;
    const whyItMatters =
      typeof item.whyItMatters === "string" ? item.whyItMatters.trim().slice(0, MAX_PROBLEM) : "";

    const proposed = item.proposedValue;
    if (!validProposedValue(kind, proposed, current, path)) continue;

    // No-op guard: skip if proposed equals current.
    if (JSON.stringify(proposed) === JSON.stringify(current)) continue;

    seenPaths.add(path);
    issues.push({
      id: `issue-${issues.length + 1}`,
      severity: severity as Severity,
      section: section as AutoImproveIssue["section"],
      path,
      problem,
      whyItMatters,
      proposedValue: proposed,
    });
  }

  const reviewedNoChange: ReviewedNoChange[] = [];
  if (Array.isArray(parsed.reviewedNoChange)) {
    for (const item of parsed.reviewedNoChange.slice(0, 20)) {
      if (!item || typeof item !== "object") continue;
      const s = typeof item.section === "string" ? item.section.trim().slice(0, 80) : "";
      const note = typeof item.note === "string" ? item.note.trim().slice(0, 300) : "";
      if (s && note) reviewedNoChange.push({ section: s, note });
    }
  }

  const unresolved: UnresolvedIssue[] = [];
  if (Array.isArray(parsed.unresolved)) {
    for (const item of parsed.unresolved.slice(0, 20)) {
      if (!item || typeof item !== "object") continue;
      const s = typeof item.section === "string" ? item.section.trim().slice(0, 80) : "";
      const problem = typeof item.problem === "string" ? item.problem.trim().slice(0, 300) : "";
      const reason = typeof item.reason === "string" ? item.reason.trim().slice(0, 300) : "";
      if (s && problem && reason) unresolved.push({ section: s, problem, reason });
    }
  }

  return { issues, reviewedNoChange, unresolved };
}
