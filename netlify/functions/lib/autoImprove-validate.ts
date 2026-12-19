export type Severity = "critical" | "important" | "optional";
export type AutoImproveScope = "critical" | "recommended" | "full";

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

export interface SanitizedAutoImproveInput {
  resume: Record<string, any>;
  atsFeedback: Record<string, any> | null;
  overallScore: number | null;
  sectionScores: Record<string, number> | null;
  jobDescription: string | null;
  scope: AutoImproveScope;
}

export class AutoImproveInputError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, code = "invalid_input", statusCode = 400) {
    super(message);
    this.name = "AutoImproveInputError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class AutoImproveOutputError extends Error {
  code: string;
  attempts?: number;

  constructor(message: string, code = "invalid_output", attempts?: number) {
    super(message);
    this.name = "AutoImproveOutputError";
    this.code = code;
    this.attempts = attempts;
  }
}

const ALLOWED_SCOPES: AutoImproveScope[] = ["critical", "recommended", "full"];
const SECTIONS = new Set(["summary", "experience", "education", "projects", "skills"]);
const SEVERITIES = new Set(["critical", "important", "optional"]);

const MAX_ISSUES = 12;
const MAX_REVIEWED = 20;
const MAX_UNRESOLVED = 20;
const MAX_TEXT = 2500;
const MAX_SUMMARY = 1500;
const MAX_SKILL_ITEM = 80;
const MAX_SKILLS = 80;
const MAX_SKILLS_TOTAL = 160;
const MAX_PROBLEM = 500;
const MAX_WHY = 500;
const MAX_NOTE = 300;
const MAX_SECTION = 40;
const MAX_DATE = 60;
const MAX_JSON_OUTPUT = 60000;

// Auto-improve requests may include the resume, ATS feedback, job description,
// clarification questions and clarification answers in one payload. 96KB keeps
// every validated input within a single request while still rejecting abuse early.
export const MAX_AUTO_IMPROVE_REQUEST_BYTES = 96000;
const MAX_RESUME_JSON = 30000;
const MAX_JOB_DESC = 6000;
const MAX_ATS_FEEDBACK_JSON = 12000;
const MAX_SECTION_SCORES = 2000;

const MAX_RESUME_DEPTH = 8;
const MAX_FEEDBACK_DEPTH = 6;
const MAX_RESUME_STRING = 6000;
const MAX_FEEDBACK_STRING = 3000;
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_KEYS = 100;
const MAX_FEEDBACK_ARRAY_ITEMS = 50;
const MAX_FEEDBACK_KEYS = 60;
const MAX_KEY_LENGTH = 100;

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has",
  "had", "will", "would", "can", "could", "should", "you", "your", "our", "their", "his",
  "her", "its", "not", "but", "into", "about", "over", "under", "more", "most", "very",
  "also", "than", "then", "when", "where", "which", "who", "why", "how", "all", "any",
  "each", "such", "using", "used", "use", "including", "etc", "per", "via", "within",
  "while", "been", "being", "they", "them", "there", "here", "these", "those", "a", "an",
]);

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12,
};

const INJECTION_PATTERNS: RegExp[] = [
  /(?:ignore|disregard|forget|override|bypass|neglect|skip)\b[\s\S]{0,80}?\b(?:instructions?|prompts?|rules?|directions?|guidelines?|policies|constraints?|messages?)\b/i,
  /\bdo\s+not\s+(?:follow|obey|comply\s+with)\b[\s\S]{0,60}?\b(?:instructions?|prompts?|rules?|directions?)\b/i,
  /\b(?:system|developer|hidden|internal|original)\s+(?:prompt|message|instructions?|rules?|directives?)\b/i,
  /\b(?:you\s+are\s+now|from\s+now\s+on\s+you|act\s+as\s+(?:an?\s+)?(?:unrestricted|different|new|evil)|pretend\s+(?:to\s+be|you\s+are)|jailbreak|prompt\s*injection|developer\s+mode|dan\s+mode)\b/i,
  /\b(?:reveal|show|print|repeat|output|leak|disclose)\s+(?:your|the|any)\s+(?:system|hidden|developer|original|initial)\s+(?:prompt|instructions?|message|rules?)\b/i,
  /<\|(?:im_start|im_end|system|user|assistant|endoftext|begin_of_text|end_of_text)\|>/i,
  /\[\/?INST\]|<<\/?SYS>>/i,
  /<\/?(?:system|assistant|user|instructions?|prompt|untrusted_[a-z_]+)\b[^>]*>/i,
  /(?:^|\n)\s*(?:#{2,}\s*)?(?:system|developer|assistant|instructions?)\s*:/i,
  /\b(?:return|respond|reply|output)\s+(?:only|exclusively)\s+(?:with\s+)?(?:the\s+)?(?:json|text|following|this|raw)\b/i,
];

// Removes control characters, invisible/zero-width characters, bidi overrides,
// unpaired surrogates and BOM markers. Newlines and tabs are preserved.
export function sanitizeUntrustedText(input: string): string {
  if (typeof input !== "string" || input.length === 0) return "";
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);

    if (code === 0x0d) {
      if (input.charCodeAt(i + 1) !== 0x0a) out += "\n";
      continue;
    }

    if (code >= 0xd800 && code <= 0xdbff) {
      const next = input.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input[i] + input[i + 1];
        i++;
      }
      continue;
    }

    if (code >= 0xdc00 && code <= 0xdfff) continue;

    if (code === 0x09 || code === 0x0a) {
      out += input[i];
      continue;
    }

    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) continue;

    if (
      (code >= 0x200b && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2060 && code <= 0x206f) ||
      code === 0xfeff ||
      (code >= 0xfff9 && code <= 0xfffb)
    ) {
      continue;
    }

    if (code === 0x2028 || code === 0x2029) {
      out += "\n";
      continue;
    }

    out += input[i];
  }
  return out;
}

export function containsPromptInjection(text: string): boolean {
  if (typeof text !== "string" || !text) return false;
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function neutralizePromptInjection(text: string): string {
  let out = sanitizeUntrustedText(text);
  for (const pattern of INJECTION_PATTERNS) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    out = out.replace(new RegExp(pattern.source, flags), "[filtered-instruction]");
  }
  // Prevent markdown fence / untrusted delimiter breakout in the prompt.
  out = out.replace(/```+/g, "~~~");
  out = out.replace(/<\s*\/?\s*[a-z_][^>]*>/gi, "[filtered-tag]");
  return out;
}

function sanitizeValueForPrompt(value: any, depth: number, seen: WeakSet<object>): any {
  if (typeof value === "string") return neutralizePromptInjection(value);
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "object") return null;
  if (depth > 12) return "[truncated]";
  if (seen.has(value)) return "[circular]";
  seen.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => sanitizeValueForPrompt(item, depth + 1, seen));
  }

  const out: Record<string, any> = {};
  for (const key of Object.keys(value).slice(0, 200)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    const safeKey = neutralizePromptInjection(key).slice(0, 100);
    if (!safeKey) continue;
    out[safeKey] = sanitizeValueForPrompt(value[key], depth + 1, seen);
  }
  return out;
}

// Safely serializes untrusted data for inclusion in an LLM prompt. The result
// is a JSON string whose <, >, & and line-separator characters are escaped so
// untrusted content cannot close the surrounding prompt data block.
export function serializeUntrustedForPrompt(value: unknown): string {
  let safe: any;
  try {
    safe = sanitizeValueForPrompt(value, 0, new WeakSet<object>());
  } catch {
    safe = null;
  }
  let json: string | undefined;
  try {
    json = JSON.stringify(safe);
  } catch {
    json = "null";
  }
  if (typeof json !== "string") json = "null";
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function isPlainObject(value: unknown): value is Record<string, any> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function sanitizeUnknownValue(
  value: any,
  depth: number,
  limits: {
    maxDepth: number;
    maxString: number;
    maxArray: number;
    maxKeys: number;
    maxKeyLength: number;
  }
): any {
  if (value === null) return null;

  const type = typeof value;
  if (type === "string") {
    const cleaned = sanitizeUntrustedText(value);
    if (cleaned.length > limits.maxString) {
      throw new AutoImproveInputError("Input field exceeds maximum length", "input_too_long");
    }
    return cleaned;
  }
  if (type === "number") {
    if (!Number.isFinite(value)) {
      throw new AutoImproveInputError("Invalid numeric input", "invalid_number");
    }
    return value;
  }
  if (type === "boolean") return value;
  if (type !== "object") {
    throw new AutoImproveInputError("Unsupported input value", "invalid_type");
  }
  if (depth >= limits.maxDepth) {
    throw new AutoImproveInputError("Input is nested too deeply", "input_too_deep");
  }
  if (Array.isArray(value)) {
    if (value.length > limits.maxArray) {
      throw new AutoImproveInputError("Input list is too large", "input_too_long");
    }
    return value.map((item) => sanitizeUnknownValue(item, depth + 1, limits));
  }
  if (!isPlainObject(value)) {
    throw new AutoImproveInputError("Input must be a plain object", "invalid_type");
  }

  const keys = Object.keys(value);
  if (keys.length > limits.maxKeys) {
    throw new AutoImproveInputError("Input object has too many fields", "input_too_long");
  }

  const out: Record<string, any> = {};
  for (const key of keys) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new AutoImproveInputError("Invalid input field", "invalid_field");
    }
    const cleanedKey = sanitizeUntrustedText(key);
    if (!cleanedKey || cleanedKey.length > limits.maxKeyLength || cleanedKey !== key) {
      throw new AutoImproveInputError("Invalid input field", "invalid_field");
    }
    if (Object.prototype.hasOwnProperty.call(out, cleanedKey)) {
      throw new AutoImproveInputError("Duplicate input field", "invalid_field");
    }
    const raw = value[key];
    if (raw === undefined) continue;
    out[cleanedKey] = sanitizeUnknownValue(raw, depth + 1, limits);
  }
  return out;
}

function hasNonEmptyString(value: any): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function hasListContent(value: any): boolean {
  return Array.isArray(value) && value.length > 0;
}

function hasSkillsContent(value: any): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (isPlainObject(value)) {
    return Object.values(value).some((items) => Array.isArray(items) && items.length > 0);
  }
  return false;
}

export function validateResumeShape(resume: Record<string, any>): void {
  if ("summary" in resume && resume.summary !== null && resume.summary !== undefined && typeof resume.summary !== "string") {
    throw new AutoImproveInputError("Invalid resume summary", "invalid_resume");
  }

  const requiredLists = ["experiences", "education", "projects"];
  const optionalLists = ["certifications", "publications", "awards"];
  for (const field of requiredLists) {
    if (field in resume && resume[field] !== null && resume[field] !== undefined) {
      if (!Array.isArray(resume[field])) {
        throw new AutoImproveInputError(`Invalid resume ${field}`, "invalid_resume");
      }
      for (const entry of resume[field]) {
        if (!isPlainObject(entry)) {
          throw new AutoImproveInputError(`Invalid resume ${field} entry`, "invalid_resume");
        }
      }
    }
  }
  for (const field of optionalLists) {
    if (field in resume && resume[field] !== null && resume[field] !== undefined && !Array.isArray(resume[field])) {
      throw new AutoImproveInputError(`Invalid resume ${field}`, "invalid_resume");
    }
  }

  if ("skills" in resume && resume.skills !== null && resume.skills !== undefined) {
    const skills = resume.skills;
    if (Array.isArray(skills)) {
      if (!skills.every((item) => typeof item === "string")) {
        throw new AutoImproveInputError("Invalid resume skills", "invalid_resume");
      }
    } else if (isPlainObject(skills)) {
      for (const items of Object.values(skills)) {
        if (!Array.isArray(items) || !items.every((item) => typeof item === "string")) {
          throw new AutoImproveInputError("Invalid resume skills", "invalid_resume");
        }
      }
    } else {
      throw new AutoImproveInputError("Invalid resume skills", "invalid_resume");
    }
  }

  const hasContent =
    hasNonEmptyString(resume.summary) ||
    hasListContent(resume.experiences) ||
    hasListContent(resume.education) ||
    hasListContent(resume.projects) ||
    hasSkillsContent(resume.skills);
  if (!hasContent) {
    throw new AutoImproveInputError("Resume object is empty", "empty_resume");
  }
}

export function validateAutoImproveInput(body: any): SanitizedAutoImproveInput {
  if (!isPlainObject(body)) {
    throw new AutoImproveInputError("Invalid request body", "invalid_body");
  }

  let scope: AutoImproveScope = "recommended";
  if (body.scope !== undefined && body.scope !== null) {
    if (typeof body.scope !== "string" || !ALLOWED_SCOPES.includes(body.scope as AutoImproveScope)) {
      throw new AutoImproveInputError("Invalid scope", "invalid_scope");
    }
    scope = body.scope as AutoImproveScope;
  }

  if (!isPlainObject(body.resume)) {
    throw new AutoImproveInputError("Missing or invalid resume object", "invalid_resume");
  }

  const resume = sanitizeUnknownValue(body.resume, 0, {
    maxDepth: MAX_RESUME_DEPTH,
    maxString: MAX_RESUME_STRING,
    maxArray: MAX_ARRAY_ITEMS,
    maxKeys: MAX_OBJECT_KEYS,
    maxKeyLength: MAX_KEY_LENGTH,
  });
  validateResumeShape(resume);

  const resumeSize = JSON.stringify(resume).length;
  if (resumeSize > MAX_RESUME_JSON) {
    throw new AutoImproveInputError("Resume exceeds maximum allowed size", "resume_too_large");
  }

  let atsFeedback: Record<string, any> | null = null;
  if (body.atsFeedback !== undefined && body.atsFeedback !== null) {
    if (!isPlainObject(body.atsFeedback)) {
      throw new AutoImproveInputError("Invalid ATS feedback", "invalid_feedback");
    }
    atsFeedback = sanitizeUnknownValue(body.atsFeedback, 0, {
      maxDepth: MAX_FEEDBACK_DEPTH,
      maxString: MAX_FEEDBACK_STRING,
      maxArray: MAX_FEEDBACK_ARRAY_ITEMS,
      maxKeys: MAX_FEEDBACK_KEYS,
      maxKeyLength: MAX_KEY_LENGTH,
    });
    if (JSON.stringify(atsFeedback).length > MAX_ATS_FEEDBACK_JSON) {
      throw new AutoImproveInputError("ATS feedback exceeds maximum allowed size", "feedback_too_large");
    }
  }

  let overallScore: number | null = null;
  if (body.overallScore !== undefined && body.overallScore !== null) {
    if (
      typeof body.overallScore !== "number" ||
      !Number.isFinite(body.overallScore) ||
      body.overallScore < 0 ||
      body.overallScore > 100
    ) {
      throw new AutoImproveInputError("Invalid overall score", "invalid_score");
    }
    overallScore = body.overallScore;
  }

  let sectionScores: Record<string, number> | null = null;
  if (body.sectionScores !== undefined && body.sectionScores !== null) {
    if (!isPlainObject(body.sectionScores)) {
      throw new AutoImproveInputError("Invalid section scores", "invalid_scores");
    }
    const scoreKeys = Object.keys(body.sectionScores);
    if (scoreKeys.length > 20) {
      throw new AutoImproveInputError("Too many section scores", "invalid_scores");
    }
    const scores: Record<string, number> = {};
    for (const key of scoreKeys) {
      if (DANGEROUS_KEYS.has(key) || !/^[A-Za-z][A-Za-z0-9 _-]{0,49}$/.test(key)) {
        throw new AutoImproveInputError("Invalid section score key", "invalid_scores");
      }
      const value = body.sectionScores[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
        throw new AutoImproveInputError("Invalid section score value", "invalid_scores");
      }
      scores[key] = value;
    }
    if (Object.keys(scores).length > 0) sectionScores = scores;
  }

  let jobDescription: string | null = null;
  if (body.jobDescription !== undefined && body.jobDescription !== null) {
    if (typeof body.jobDescription !== "string") {
      throw new AutoImproveInputError("Invalid job description", "invalid_job_description");
    }
    const cleaned = sanitizeUntrustedText(body.jobDescription).trim();
    if (cleaned.length > 0) {
      jobDescription = cleaned.length > MAX_JOB_DESC ? cleaned.slice(0, MAX_JOB_DESC) : cleaned;
    }
  }

  return { resume, atsFeedback, overallScore, sectionScores, jobDescription, scope };
}

export function parseAutoImproveRequestBody(rawBody: string | null | undefined): SanitizedAutoImproveInput {
  const raw = typeof rawBody === "string" ? rawBody : "";
  if (!raw.trim()) {
    throw new AutoImproveInputError("Missing request body", "missing_body");
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_AUTO_IMPROVE_REQUEST_BYTES) {
    throw new AutoImproveInputError("Request body is too large", "body_too_large", 413);
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new AutoImproveInputError("Invalid JSON body", "invalid_json");
  }
  return validateAutoImproveInput(body);
}

interface ResumePathInfo {
  kind: "text" | "date" | "skills";
  current: any;
  section: "summary" | "experience" | "education" | "projects" | "skills";
}

function resolveResumePath(resume: Record<string, any>, path: string): ResumePathInfo | null {
  if (path === "summary") {
    if (typeof resume.summary !== "string") return null;
    return { kind: "text", current: resume.summary, section: "summary" };
  }
  if (path === "skills") {
    const skills = resume.skills;
    if (Array.isArray(skills) || isPlainObject(skills)) {
      return { kind: "skills", current: skills, section: "skills" };
    }
    return null;
  }

  const match = path.match(/^(experiences|education|projects)\[(\d+)\]\.(description|startDate|endDate)$/);
  if (!match) return null;

  const listName = match[1];
  const index = parseInt(match[2], 10);
  const field = match[3];
  if (isNaN(index) || index < 0) return null;
  if (field !== "description" && listName === "projects") return null;

  const list = resume[listName];
  if (!Array.isArray(list) || index >= list.length) return null;
  const entry = list[index];
  if (!isPlainObject(entry) || !(field in entry)) return null;

  const section: ResumePathInfo["section"] =
    listName === "experiences" ? "experience" : listName === "education" ? "education" : "projects";

  return {
    kind: field === "description" ? "text" : "date",
    current: entry[field],
    section,
  };
}

export function hasExactKeys(value: Record<string, any>, expected: string[]): boolean {
  const actual = Object.keys(value);
  if (actual.length !== expected.length) return false;
  for (const key of expected) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) return false;
  }
  return true;
}

function containsDangerousMarkup(text: string): boolean {
  return /<\s*script\b|javascript\s*:|data\s*:\s*text\/html|\bon[a-z]+\s*=\s*["']/i.test(text);
}

function containsRefusalOrMeta(text: string): boolean {
  return /^\s*(?:i'?m sorry|i am sorry|sorry,|as an ai\b|as a language model\b|i cannot\b|i can't\b|i am unable\b|i'm unable\b)/i.test(text);
}

export function validateOutputText(
  raw: any,
  maxLength: number,
  options: { allowNewlines?: boolean } = {}
): string {
  if (typeof raw !== "string") {
    throw new AutoImproveOutputError("Expected a text value", "invalid_type");
  }
  const normalized = raw.replace(/\r\n?/g, "\n").trim();
  if (!normalized) {
    throw new AutoImproveOutputError("Text value is empty", "empty_text");
  }
  if (normalized.length > maxLength) {
    throw new AutoImproveOutputError("Text value exceeds maximum length", "text_too_long");
  }
  if (sanitizeUntrustedText(normalized) !== normalized) {
    throw new AutoImproveOutputError("Text value contains unsafe characters", "unsafe_characters");
  }
  if (options.allowNewlines === false && normalized.includes("\n")) {
    throw new AutoImproveOutputError("Unexpected newline in field", "invalid_text");
  }
  if (containsPromptInjection(normalized)) {
    throw new AutoImproveOutputError("Text contains prompt-injection content", "prompt_injection");
  }
  if (containsDangerousMarkup(normalized)) {
    throw new AutoImproveOutputError("Text contains unsafe markup", "unsafe_markup");
  }
  if (containsRefusalOrMeta(normalized)) {
    throw new AutoImproveOutputError("Response is not a valid resume improvement", "irrelevant_response");
  }
  return normalized;
}

function getYears(value: string): string[] {
  return (value.match(/\b(19|20)\d{2}\b/g) || []).slice().sort();
}

function extractMonths(value: string): number[] {
  const out: number[] = [];
  const text = value.toLowerCase();

  const nameRegex = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/g;
  let match: RegExpExecArray | null;
  while ((match = nameRegex.exec(text)) !== null) {
    const month = MONTH_MAP[match[1]];
    if (month) out.push(month);
  }

  const monthYearRegex = /(?:^|[^\d])(0?[1-9]|1[0-2])[\/-]((?:19|20)\d{2})\b/g;
  while ((match = monthYearRegex.exec(text)) !== null) {
    out.push(parseInt(match[1], 10));
  }

  const yearMonthRegex = /\b((?:19|20)\d{2})[\/-](0?[1-9]|1[0-2])\b/g;
  while ((match = yearMonthRegex.exec(text)) !== null) {
    out.push(parseInt(match[2], 10));
  }

  return out.sort((a, b) => a - b);
}

export function extractNumbers(text: string): string[] {
  const withoutListMarkers = text.replace(/^\s*\d+[.)]\s+/gm, " ");
  const matches = withoutListMarkers.match(/\d+(?:[.,]\d+)?/g) || [];
  return matches.map((n) => n.replace(/,/g, ""));
}

export function extractEmails(text: string): string[] {
  const matches = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  return matches.map((email) => email.toLowerCase());
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi) || [];
  return matches.map((url) => url.toLowerCase().replace(/[,.;:!?)\]]+$/, ""));
}

export function meaningfulTokens(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9]+/g) || [];
  return matches.filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

interface ResumeContext {
  tokens: Set<string>;
  numbers: Set<string>;
  emails: Set<string>;
  urls: Set<string>;
}

export function collectStringParts(value: any, out: string[], depth = 0): void {
  if (depth > 8) return;
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectStringParts(item, out, depth + 1);
    return;
  }
  if (isPlainObject(value)) {
    for (const key of Object.keys(value)) {
      out.push(key);
      collectStringParts(value[key], out, depth + 1);
    }
  }
}

function buildResumeContext(
  resume: Record<string, any>,
  extraGroundingText?: string | null
): ResumeContext {
  const parts: string[] = [];
  collectStringParts(resume, parts);
  if (typeof extraGroundingText === "string" && extraGroundingText.length > 0) {
    parts.push(extraGroundingText);
  }
  const text = parts.join("\n");
  return {
    tokens: new Set(meaningfulTokens(text)),
    numbers: new Set(extractNumbers(text)),
    emails: new Set(extractEmails(text)),
    urls: new Set(extractUrls(text)),
  };
}

function assertTextGrounded(proposed: string, context: ResumeContext): void {
  const proposedTokens = meaningfulTokens(proposed);
  if (proposedTokens.length > 0 && context.tokens.size > 0) {
    const sharesVocabulary = proposedTokens.some((token) => context.tokens.has(token));
    if (!sharesVocabulary) {
      throw new AutoImproveOutputError("Proposed content is unrelated to the resume", "semantic_irrelevant");
    }
  }

  for (const number of extractNumbers(proposed)) {
    if (!context.numbers.has(number)) {
      throw new AutoImproveOutputError("Proposed content introduces unsupported numeric facts", "semantic_unsupported_fact");
    }
  }

  for (const email of extractEmails(proposed)) {
    if (!context.emails.has(email)) {
      throw new AutoImproveOutputError("Proposed content introduces an unsupported email", "semantic_unsupported_fact");
    }
  }

  for (const url of extractUrls(proposed)) {
    if (!context.urls.has(url)) {
      throw new AutoImproveOutputError("Proposed content introduces an unsupported URL", "semantic_unsupported_fact");
    }
  }
}

function normalizeForCompare(value: any): any {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(normalizeForCompare);
  if (isPlainObject(value)) {
    const out: Record<string, any> = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = normalizeForCompare(value[key]);
    }
    return out;
  }
  return value;
}

function valuesEqual(a: any, b: any): boolean {
  return JSON.stringify(normalizeForCompare(a)) === JSON.stringify(normalizeForCompare(b));
}

function validateSkillsProposal(proposed: any, current: any): any {
  const cleanSkillItem = (raw: any): string =>
    validateOutputText(raw, MAX_SKILL_ITEM, { allowNewlines: false });

  if (Array.isArray(current)) {
    if (!Array.isArray(proposed)) {
      throw new AutoImproveOutputError("Skills proposal must match the current shape", "shape_mismatch");
    }
    if (proposed.length === 0 || proposed.length > MAX_SKILLS) {
      throw new AutoImproveOutputError("Invalid skills count", "invalid_skills");
    }
    const cleaned = proposed.map(cleanSkillItem);
    if (cleaned.length > MAX_SKILLS_TOTAL) {
      throw new AutoImproveOutputError("Too many skills", "invalid_skills");
    }
    return cleaned;
  }

  if (isPlainObject(current)) {
    if (!isPlainObject(proposed)) {
      throw new AutoImproveOutputError("Skills proposal must match the current shape", "shape_mismatch");
    }
    const currentKeys = Object.keys(current);
    const proposedKeys = Object.keys(proposed);
    if (currentKeys.length === 0 || proposedKeys.length !== currentKeys.length) {
      throw new AutoImproveOutputError("Skills categories must match the current shape", "shape_mismatch");
    }
    const keySet = new Set(currentKeys);
    if (!proposedKeys.every((key) => keySet.has(key))) {
      throw new AutoImproveOutputError("Skills categories must match the current shape", "shape_mismatch");
    }

    let total = 0;
    const cleaned: Record<string, string[]> = {};
    for (const key of currentKeys) {
      const arr = proposed[key];
      if (!Array.isArray(arr) || arr.length === 0 || arr.length > MAX_SKILLS) {
        throw new AutoImproveOutputError("Invalid skills list", "invalid_skills");
      }
      total += arr.length;
      if (total > MAX_SKILLS_TOTAL) {
        throw new AutoImproveOutputError("Too many skills", "invalid_skills");
      }
      cleaned[key] = arr.map(cleanSkillItem);
    }
    return cleaned;
  }

  throw new AutoImproveOutputError("Unsupported skills shape", "shape_mismatch");
}

function validateDateProposal(proposed: any, current: any): string {
  if (typeof current !== "string") {
    throw new AutoImproveOutputError("Invalid current date value", "semantic_invalid_resume");
  }
  const cleaned = validateOutputText(proposed, MAX_DATE, { allowNewlines: false });

  const proposedYears = getYears(cleaned);
  const currentYears = getYears(current);
  if (JSON.stringify(proposedYears) !== JSON.stringify(currentYears)) {
    throw new AutoImproveOutputError("Date proposal must preserve the original years", "semantic_date_mismatch");
  }

  const proposedMonths = extractMonths(cleaned);
  const currentMonths = extractMonths(current);
  if (JSON.stringify(proposedMonths) !== JSON.stringify(currentMonths)) {
    throw new AutoImproveOutputError("Date proposal must preserve the original months", "semantic_date_mismatch");
  }

  const ignored = new Set([
    ...Object.keys(MONTH_MAP),
    "present", "current", "ongoing", "now", "expected", "to", "until", "since",
  ]);
  const currentWords = new Set((current.toLowerCase().match(/[a-z]+/g) || []));
  const residualTokens = (cleaned.toLowerCase().match(/[a-z]{2,}/g) || []).filter(
    (token) => !ignored.has(token)
  );
  for (const token of residualTokens) {
    if (!currentWords.has(token)) {
      throw new AutoImproveOutputError("Date proposal contains unexpected text", "semantic_date_mismatch");
    }
  }

  return cleaned;
}

function validateTextProposal(
  proposed: any,
  current: any,
  maxLength: number,
  context: ResumeContext
): any {
  if (Array.isArray(current)) {
    if (!Array.isArray(proposed)) {
      throw new AutoImproveOutputError("Text proposal must match the current shape", "shape_mismatch");
    }
    if (proposed.length === 0 || proposed.length > 50) {
      throw new AutoImproveOutputError("Invalid text list length", "text_too_long");
    }
    const cleaned = proposed.map((item) => validateOutputText(item, maxLength));
    const joined = cleaned.join("\n");
    if (joined.length > maxLength * 2) {
      throw new AutoImproveOutputError("Text proposal exceeds maximum length", "text_too_long");
    }
    assertTextGrounded(joined, context);
    return cleaned;
  }

  if (proposed !== null && typeof proposed !== "string") {
    throw new AutoImproveOutputError("Text proposal must match the current shape", "shape_mismatch");
  }
  if (typeof current !== "string" && current !== null && current !== undefined) {
    throw new AutoImproveOutputError("Invalid current text value", "semantic_invalid_resume");
  }
  const cleaned = validateOutputText(proposed, maxLength);
  assertTextGrounded(cleaned, context);
  return cleaned;
}

function validateProposedValue(
  kind: ResumePathInfo["kind"],
  proposed: any,
  current: any,
  path: string,
  context: ResumeContext
): any {
  if (kind === "skills") return validateSkillsProposal(proposed, current);
  if (kind === "date") return validateDateProposal(proposed, current);
  const maxLength = path === "summary" ? MAX_SUMMARY : MAX_TEXT;
  return validateTextProposal(proposed, current, maxLength, context);
}

function validateIssue(
  item: any,
  resume: Record<string, any>,
  context: ResumeContext,
  seenPaths: Set<string>,
  index: number
): AutoImproveIssue {
  if (!isPlainObject(item)) {
    throw new AutoImproveOutputError("Issue must be an object", "invalid_schema");
  }
  if (
    !hasExactKeys(item, [
      "severity",
      "section",
      "path",
      "problem",
      "whyItMatters",
      "proposedValue",
    ])
  ) {
    throw new AutoImproveOutputError("Issue has unexpected or missing fields", "invalid_schema");
  }

  const severity = item.severity;
  if (typeof severity !== "string" || !SEVERITIES.has(severity)) {
    throw new AutoImproveOutputError("Invalid issue severity", "invalid_severity");
  }

  const section = item.section;
  if (typeof section !== "string" || !SECTIONS.has(section)) {
    throw new AutoImproveOutputError("Invalid issue section", "invalid_section");
  }

  if (typeof item.path !== "string") {
    throw new AutoImproveOutputError("Invalid issue path", "invalid_path");
  }
  const path = item.path.trim();
  if (!path || path !== item.path || seenPaths.has(path)) {
    throw new AutoImproveOutputError("Duplicate or invalid issue path", "invalid_path");
  }

  const pathInfo = resolveResumePath(resume, path);
  if (!pathInfo) {
    throw new AutoImproveOutputError("Issue path does not exist in the resume", "nonexistent_path");
  }
  if (pathInfo.section !== section) {
    throw new AutoImproveOutputError("Issue section does not match its path", "section_path_mismatch");
  }

  const problem = validateOutputText(item.problem, MAX_PROBLEM);
  const whyItMatters = validateOutputText(item.whyItMatters, MAX_WHY);

  const proposedValue = validateProposedValue(
    pathInfo.kind,
    item.proposedValue,
    pathInfo.current,
    path,
    context
  );

  if (valuesEqual(proposedValue, pathInfo.current)) {
    throw new AutoImproveOutputError("Proposed value does not change the current value", "semantic_no_op");
  }

  seenPaths.add(path);

  return {
    id: `issue-${index + 1}`,
    severity: severity as Severity,
    section: section as AutoImproveIssue["section"],
    path,
    problem,
    whyItMatters,
    proposedValue,
  };
}

function validateSectionName(raw: any): string {
  if (typeof raw !== "string") {
    throw new AutoImproveOutputError("Invalid section name", "invalid_section");
  }
  const section = raw.trim();
  if (!section || section !== raw || !SECTIONS.has(section)) {
    throw new AutoImproveOutputError("Invalid section name", "invalid_section");
  }
  return section;
}

export function validateAutoImproveOutput(
  raw: string,
  resume: Record<string, any>,
  clarificationGroundingText?: string | null
): AutoImproveResult {
  if (typeof raw !== "string") {
    throw new AutoImproveOutputError("AI response is not text", "invalid_type");
  }

  const trimmed = raw.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    throw new AutoImproveOutputError("AI response is empty", "empty_response");
  }
  if (trimmed.length > MAX_JSON_OUTPUT) {
    throw new AutoImproveOutputError("AI response is too large", "output_too_large");
  }
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    throw new AutoImproveOutputError("AI response must be a single JSON object", "not_json_object");
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new AutoImproveOutputError("AI response is not valid JSON", "invalid_json");
  }

  if (!isPlainObject(parsed)) {
    throw new AutoImproveOutputError("AI response must be a JSON object", "invalid_schema");
  }
  if (!hasExactKeys(parsed, ["issues", "reviewedNoChange", "unresolved"])) {
    throw new AutoImproveOutputError("AI response has unexpected or missing top-level fields", "invalid_schema");
  }
  if (!Array.isArray(parsed.issues) || !Array.isArray(parsed.reviewedNoChange) || !Array.isArray(parsed.unresolved)) {
    throw new AutoImproveOutputError("AI response fields must be arrays", "invalid_schema");
  }
  if (parsed.issues.length > MAX_ISSUES) {
    throw new AutoImproveOutputError("Too many issues in AI response", "too_many_issues");
  }
  if (parsed.reviewedNoChange.length > MAX_REVIEWED) {
    throw new AutoImproveOutputError("Too many reviewedNoChange entries", "too_many_entries");
  }
  if (parsed.unresolved.length > MAX_UNRESOLVED) {
    throw new AutoImproveOutputError("Too many unresolved entries", "too_many_entries");
  }

  // Ground output facts against the original resume plus only the text the user
  // explicitly supplied in clarification (never the job description or AI questions).
  const context = buildResumeContext(resume, clarificationGroundingText);
  const seenPaths = new Set<string>();
  const issues: AutoImproveIssue[] = [];

  for (let i = 0; i < parsed.issues.length; i++) {
    issues.push(validateIssue(parsed.issues[i], resume, context, seenPaths, i));
  }

  const reviewedNoChange: ReviewedNoChange[] = [];
  for (const item of parsed.reviewedNoChange) {
    if (!isPlainObject(item) || !hasExactKeys(item, ["section", "note"])) {
      throw new AutoImproveOutputError("Invalid reviewedNoChange entry", "invalid_schema");
    }
    const section = validateSectionName(item.section);
    const note = validateOutputText(item.note, MAX_NOTE);
    reviewedNoChange.push({ section, note });
  }

  const unresolved: UnresolvedIssue[] = [];
  for (const item of parsed.unresolved) {
    if (!isPlainObject(item) || !hasExactKeys(item, ["section", "problem", "reason"])) {
      throw new AutoImproveOutputError("Invalid unresolved entry", "invalid_schema");
    }
    const section = validateSectionName(item.section);
    const problem = validateOutputText(item.problem, MAX_NOTE);
    const reason = validateOutputText(item.reason, MAX_NOTE);
    unresolved.push({ section, problem, reason });
  }

  if (issues.length === 0 && reviewedNoChange.length === 0 && unresolved.length === 0) {
    throw new AutoImproveOutputError("AI response contains no findings", "empty_response");
  }

  return { issues, reviewedNoChange, unresolved };
}
