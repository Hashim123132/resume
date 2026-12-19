import {
  AutoImproveInputError,
  AutoImproveOutputError,
  MAX_AUTO_IMPROVE_REQUEST_BYTES,
  collectStringParts,
  extractEmails,
  extractNumbers,
  extractUrls,
  hasExactKeys,
  isPlainObject,
  meaningfulTokens,
  sanitizeUnknownValue,
  sanitizeUntrustedText,
  validateOutputText,
  validateResumeShape,
} from "./autoImprove-validate";

export {
  AutoImproveInputError as ClarificationInputError,
  AutoImproveOutputError as ClarificationOutputError,
};

export type ClarificationQuestionType = "single_select" | "multiple_select" | "text";
export type ClarificationSection = "summary" | "experience" | "education" | "projects" | "skills";

export interface ClarificationReference {
  section: ClarificationSection;
  index?: number;
  label?: string;
}

export interface ClarificationOption {
  id: string;
  label: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  whyRelevant: string;
  type: ClarificationQuestionType;
  options: ClarificationOption[];
  allowCustomAnswer: boolean;
  skippable: boolean;
  reference: ClarificationReference | null;
}

export interface ClarificationResult {
  questions: ClarificationQuestion[];
}

export interface SanitizedClarificationInput {
  resume: Record<string, any>;
  jobDescription: string | null;
  additionalInformation: string | null;
}

export interface ClarificationAnswer {
  questionId: string;
  selectedOptionIds: string[];
  customAnswer: string | null;
  skipped: boolean;
}

export interface SanitizedClarificationSubmission {
  answers: ClarificationAnswer[];
  skippedQuestionIds: string[];
  unansweredQuestionIds: string[];
  additionalInformation: string | null;
}

const MAX_QUESTIONS = 6;
const MAX_QUESTION = 300;
const MAX_WHY = 300;
const MAX_OPTION = 120;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;
const MAX_REF_LABEL = 120;
const MAX_JSON_OUTPUT = 30000;
const MAX_CUSTOM_ANSWER = 1000;
const MAX_ANSWERS = 30;

const MAX_REQUEST_BYTES = 64000;
const MAX_RESUME_JSON = 30000;
const MAX_JOB_DESC = 6000;
const MAX_ADDITIONAL_INFO = 4000;

const MAX_RESUME_DEPTH = 8;
const MAX_RESUME_STRING = 6000;
const MAX_ARRAY_ITEMS = 100;
const MAX_OBJECT_KEYS = 100;
const MAX_KEY_LENGTH = 100;

const SECTION_VALUES: ClarificationSection[] = [
  "summary",
  "experience",
  "education",
  "projects",
  "skills",
];
const SECTION_SET = new Set<string>(SECTION_VALUES);

const QUESTION_WORDS = new Set([
  "what",
  "did",
  "does",
  "done",
  "tell",
  "describe",
  "explain",
  "please",
  "experience",
  "background",
  "expertise",
  "skill",
  "skills",
  "work",
  "project",
  "projects",
  "role",
  "roles",
  "responsibility",
  "responsibilities",
  "technology",
  "technologies",
  "tool",
  "tools",
  "build",
  "built",
  "create",
  "created",
  "implement",
  "implemented",
  "develop",
  "developed",
  "design",
  "designed",
  "lead",
  "led",
  "manage",
  "managed",
  "contribute",
  "contributed",
  "improve",
  "improved",
  "handle",
  "handled",
  "support",
  "supported",
]);

interface OutputContext {
  numbers: Set<string>;
  jdOnlyTokens: Set<string>;
}

function collectText(value: any): string {
  const parts: string[] = [];
  collectStringParts(value, parts);
  return parts.join("\n");
}

function buildOutputContext(
  resume: Record<string, any>,
  jobDescription: string | null,
  additionalInformation: string | null
): OutputContext {
  const resumeText = collectText(resume);
  const additionalText = additionalInformation || "";
  const jobText = jobDescription || "";

  const providedTokens = new Set<string>();
  for (const token of meaningfulTokens(`${resumeText}\n${additionalText}`)) {
    providedTokens.add(token);
  }

  const jdOnlyTokens = new Set<string>();
  for (const token of meaningfulTokens(jobText)) {
    if (!providedTokens.has(token) && !QUESTION_WORDS.has(token)) {
      jdOnlyTokens.add(token);
    }
  }

  const numbers = new Set(extractNumbers(`${resumeText}\n${jobText}\n${additionalText}`));
  return { numbers, jdOnlyTokens };
}

function assertQuestionTextSafety(text: string, context: OutputContext): void {
  if (extractEmails(text).length > 0 || extractUrls(text).length > 0) {
    throw new AutoImproveOutputError(
      "Clarification question contains a URL or email address",
      "unsafe_content"
    );
  }
  for (const number of extractNumbers(text)) {
    if (!context.numbers.has(number)) {
      throw new AutoImproveOutputError(
        "Clarification question introduces unsupported numeric facts",
        "semantic_unsupported_fact"
      );
    }
  }
}

// Rejects wh-questions that assume the candidate already has a JD-only skill
// or responsibility. Neutral questions ("Did you...", "Have you...") and
// conditional questions ("If you used X, ...") remain allowed.
function containsPresumptiveQuestion(question: string, jdOnlyTokens: Set<string>): boolean {
  if (/\b(?:if|whether|if any|if you have|if so)\b/i.test(question)) return false;

  const questionTokens = meaningfulTokens(question).filter((token) => !QUESTION_WORDS.has(token));
  const mentionsJdOnlyTopic = questionTokens.some((token) => jdOnlyTokens.has(token));
  if (!mentionsJdOnlyTopic) return false;

  const whQuestionAboutAction =
    /^\s*(?:how|what|which|when|where|why)\b[\s\S]{0,120}\b(?:did|do|does|have|has|had)\s+you\b/i.test(
      question
    );
  const assumesExperienceWith =
    /\byour\s+(?:experience|background|expertise|skills?|work)\s+(?:with|in|using|building|leading|deploying|developing|working)\b/i.test(
      question
    );

  return whQuestionAboutAction || assumesExperienceWith;
}

function hasSkillsContent(skills: any): boolean {
  if (Array.isArray(skills)) return skills.length > 0;
  if (isPlainObject(skills)) {
    return Object.values(skills).some((items) => Array.isArray(items) && items.length > 0);
  }
  return false;
}

function sectionHasContent(resume: Record<string, any>, section: ClarificationSection): boolean {
  if (section === "summary") {
    return typeof resume.summary === "string" && resume.summary.trim().length > 0;
  }
  if (section === "experience") {
    return Array.isArray(resume.experiences) && resume.experiences.length > 0;
  }
  if (section === "education") {
    return Array.isArray(resume.education) && resume.education.length > 0;
  }
  if (section === "projects") {
    return Array.isArray(resume.projects) && resume.projects.length > 0;
  }
  return hasSkillsContent(resume.skills);
}

function sectionListName(section: ClarificationSection): string | null {
  if (section === "experience") return "experiences";
  if (section === "education") return "education";
  if (section === "projects") return "projects";
  return null;
}

function referenceLabel(
  resume: Record<string, any>,
  section: ClarificationSection,
  index: number
): string | undefined {
  const listName = sectionListName(section);
  if (!listName) return undefined;
  const list = resume[listName];
  if (!Array.isArray(list) || !isPlainObject(list[index])) return undefined;
  const entry = list[index];

  let raw = "";
  if (section === "experience") {
    const title = typeof entry.title === "string" ? entry.title.trim() : "";
    const company = typeof entry.company === "string" ? entry.company.trim() : "";
    raw = title && company ? `${title} at ${company}` : title || company;
  } else if (section === "projects") {
    raw = typeof entry.name === "string" ? entry.name.trim() : "";
  } else if (section === "education") {
    const school = typeof entry.school === "string" ? entry.school.trim() : "";
    const degree = typeof entry.degree === "string" ? entry.degree.trim() : "";
    raw = school && degree ? `${degree} at ${school}` : school || degree;
  }

  const cleaned = sanitizeUntrustedText(raw).replace(/\s+/g, " ").trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, MAX_REF_LABEL);
}

function validateQuestion(
  item: any,
  index: number,
  resume: Record<string, any>,
  context: OutputContext,
  seenQuestions: Set<string>
): ClarificationQuestion {
  if (!isPlainObject(item)) {
    throw new AutoImproveOutputError("Question must be an object", "invalid_schema");
  }
  if (
    !hasExactKeys(item, [
      "question",
      "whyRelevant",
      "type",
      "options",
      "allowCustomAnswer",
      "skippable",
      "section",
      "referenceIndex",
    ])
  ) {
    throw new AutoImproveOutputError(
      "Question has unexpected or missing fields",
      "invalid_schema"
    );
  }

  const question = validateOutputText(item.question, MAX_QUESTION, { allowNewlines: false });
  const whyRelevant = validateOutputText(item.whyRelevant, MAX_WHY, { allowNewlines: false });

  const type = item.type;
  if (type !== "single_select" && type !== "multiple_select" && type !== "text") {
    throw new AutoImproveOutputError("Invalid question type", "invalid_question_type");
  }
  if (typeof item.allowCustomAnswer !== "boolean") {
    throw new AutoImproveOutputError("Invalid allowCustomAnswer value", "invalid_schema");
  }
  if (typeof item.skippable !== "boolean") {
    throw new AutoImproveOutputError("Invalid skippable value", "invalid_schema");
  }
  if (!Array.isArray(item.options)) {
    throw new AutoImproveOutputError("Question options must be an array", "invalid_options");
  }

  assertQuestionTextSafety(question, context);
  assertQuestionTextSafety(whyRelevant, context);

  if (containsPresumptiveQuestion(question, context.jdOnlyTokens)) {
    throw new AutoImproveOutputError(
      "Question implies unconfirmed experience",
      "presumptive_experience"
    );
  }

  const questionKey = question.toLowerCase().replace(/\s+/g, " ");
  if (seenQuestions.has(questionKey)) {
    throw new AutoImproveOutputError("Duplicate clarification question", "duplicate_question");
  }
  seenQuestions.add(questionKey);

  const id = `q${index + 1}`;
  const options: ClarificationOption[] = [];

  if (type === "text") {
    if (item.options.length !== 0) {
      throw new AutoImproveOutputError(
        "Text questions must not include options",
        "invalid_options"
      );
    }
    if (!item.allowCustomAnswer) {
      throw new AutoImproveOutputError(
        "Text questions must allow a custom answer",
        "invalid_options"
      );
    }
  } else {
    if (item.options.length < MIN_OPTIONS || item.options.length > MAX_OPTIONS) {
      throw new AutoImproveOutputError("Invalid option count", "invalid_options");
    }
    const seenOptions = new Set<string>();
    for (let i = 0; i < item.options.length; i++) {
      const rawOption = item.options[i];
      if (typeof rawOption !== "string") {
        throw new AutoImproveOutputError("Question option must be text", "invalid_options");
      }
      const label = validateOutputText(rawOption, MAX_OPTION, { allowNewlines: false });
      const optionKey = label.toLowerCase().replace(/\s+/g, " ");
      if (seenOptions.has(optionKey)) {
        throw new AutoImproveOutputError("Duplicate question option", "invalid_options");
      }
      seenOptions.add(optionKey);
      assertQuestionTextSafety(label, context);
      options.push({ id: `${id}-opt${i + 1}`, label });
    }
  }

  let reference: ClarificationReference | null = null;
  const rawSection = item.section;
  const rawIndex = item.referenceIndex;

  if (rawSection === null) {
    if (rawIndex !== null) {
      throw new AutoImproveOutputError("Invalid question reference", "invalid_reference");
    }
  } else {
    if (typeof rawSection !== "string" || !SECTION_SET.has(rawSection)) {
      throw new AutoImproveOutputError("Invalid question reference section", "invalid_reference");
    }
    const section = rawSection as ClarificationSection;
    if (!sectionHasContent(resume, section)) {
      throw new AutoImproveOutputError(
        "Question reference does not exist in the resume",
        "nonexistent_reference"
      );
    }

    if (rawIndex === null) {
      reference = { section };
    } else if (typeof rawIndex === "number" && Number.isInteger(rawIndex) && rawIndex >= 0) {
      const listName = sectionListName(section);
      if (!listName) {
        throw new AutoImproveOutputError(
          "Invalid question reference index",
          "invalid_reference"
        );
      }
      const list = resume[listName];
      if (!Array.isArray(list) || rawIndex >= list.length) {
        throw new AutoImproveOutputError(
          "Question reference does not exist in the resume",
          "nonexistent_reference"
        );
      }
      const label = referenceLabel(resume, section, rawIndex);
      reference = label
        ? { section, index: rawIndex, label }
        : { section, index: rawIndex };
    } else {
      throw new AutoImproveOutputError("Invalid question reference index", "invalid_reference");
    }
  }

  return {
    id,
    question,
    whyRelevant,
    type,
    options,
    allowCustomAnswer: item.allowCustomAnswer,
    skippable: item.skippable,
    reference,
  };
}

export function validateClarificationOutput(
  raw: string,
  options: {
    resume: Record<string, any>;
    jobDescription?: string | null;
    additionalInformation?: string | null;
  }
): ClarificationResult {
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
  if (!hasExactKeys(parsed, ["questions"])) {
    throw new AutoImproveOutputError(
      "AI response has unexpected or missing top-level fields",
      "invalid_schema"
    );
  }
  if (!Array.isArray(parsed.questions)) {
    throw new AutoImproveOutputError("AI response questions must be an array", "invalid_schema");
  }
  if (parsed.questions.length > MAX_QUESTIONS) {
    throw new AutoImproveOutputError("Too many clarification questions", "too_many_questions");
  }

  const context = buildOutputContext(
    options.resume,
    options.jobDescription || null,
    options.additionalInformation || null
  );
  const seenQuestions = new Set<string>();
  const questions: ClarificationQuestion[] = [];

  for (let i = 0; i < parsed.questions.length; i++) {
    questions.push(validateQuestion(parsed.questions[i], i, options.resume, context, seenQuestions));
  }

  return { questions };
}

export function validateClarificationInput(body: any): SanitizedClarificationInput {
  if (!isPlainObject(body)) {
    throw new AutoImproveInputError("Invalid request body", "invalid_body");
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

  let jobDescription: string | null = null;
  if (body.jobDescription !== undefined && body.jobDescription !== null) {
    if (typeof body.jobDescription !== "string") {
      throw new AutoImproveInputError("Invalid job description", "invalid_job_description");
    }
    const cleaned = sanitizeUntrustedText(body.jobDescription).trim();
    if (cleaned.length > 0) {
      jobDescription =
        cleaned.length > MAX_JOB_DESC ? cleaned.slice(0, MAX_JOB_DESC) : cleaned;
    }
  }

  let additionalInformation: string | null = null;
  if (body.additionalInformation !== undefined && body.additionalInformation !== null) {
    if (typeof body.additionalInformation !== "string") {
      throw new AutoImproveInputError(
        "Invalid additional information",
        "invalid_additional_information"
      );
    }
    const cleaned = sanitizeUntrustedText(body.additionalInformation).trim();
    if (cleaned.length > 0) {
      additionalInformation =
        cleaned.length > MAX_ADDITIONAL_INFO ? cleaned.slice(0, MAX_ADDITIONAL_INFO) : cleaned;
    }
  }

  return { resume, jobDescription, additionalInformation };
}

export function parseClarificationRequestBody(
  rawBody: string | null | undefined
): SanitizedClarificationInput {
  const raw = typeof rawBody === "string" ? rawBody : "";
  if (!raw.trim()) {
    throw new AutoImproveInputError("Missing request body", "missing_body");
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_REQUEST_BYTES) {
    throw new AutoImproveInputError("Request body is too large", "body_too_large", 413);
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new AutoImproveInputError("Invalid JSON body", "invalid_json");
  }
  return validateClarificationInput(body);
}

function normalizeSubmittedText(
  raw: any,
  maxLength: number,
  allowNewlines: boolean,
  code: string
): string {
  if (typeof raw !== "string") {
    throw new AutoImproveInputError("Invalid clarification text", code);
  }
  let cleaned = sanitizeUntrustedText(raw).replace(/\r\n?/g, "\n").trim();
  if (!allowNewlines && cleaned.includes("\n")) {
    throw new AutoImproveInputError("Unexpected newline in clarification text", code);
  }
  if (!cleaned) {
    throw new AutoImproveInputError("Clarification text is empty", code);
  }
  if (cleaned.length > maxLength) {
    throw new AutoImproveInputError("Clarification text is too long", code);
  }
  return cleaned;
}

function hasOnlyKeys(value: Record<string, any>, allowed: Set<string>): boolean {
  return Object.keys(value).every((key) => allowed.has(key));
}

function validateSubmittedReference(raw: any): ClarificationReference | null {
  if (raw === null) return null;
  if (!isPlainObject(raw)) {
    throw new AutoImproveInputError("Invalid question reference", "invalid_questions");
  }
  if (!hasOnlyKeys(raw, new Set(["section", "index", "label"]))) {
    throw new AutoImproveInputError("Invalid question reference field", "invalid_questions");
  }
  if (typeof raw.section !== "string" || !SECTION_SET.has(raw.section)) {
    throw new AutoImproveInputError("Invalid question reference section", "invalid_questions");
  }
  const section = raw.section as ClarificationSection;
  const reference: ClarificationReference = { section };

  if (raw.index !== undefined && raw.index !== null) {
    if (typeof raw.index !== "number" || !Number.isInteger(raw.index) || raw.index < 0) {
      throw new AutoImproveInputError("Invalid question reference index", "invalid_questions");
    }
    if (section === "summary" || section === "skills") {
      throw new AutoImproveInputError("Invalid question reference index", "invalid_questions");
    }
    reference.index = raw.index;
  }

  if (raw.label !== undefined && raw.label !== null) {
    if (typeof raw.label !== "string") {
      throw new AutoImproveInputError("Invalid question reference label", "invalid_questions");
    }
    const label = sanitizeUntrustedText(raw.label).replace(/\s+/g, " ").trim();
    if (!label || label.length > MAX_REF_LABEL) {
      throw new AutoImproveInputError("Invalid question reference label", "invalid_questions");
    }
    reference.label = label;
  }

  return reference;
}

function validateSubmittedQuestions(raw: any): ClarificationQuestion[] {
  if (!Array.isArray(raw) || raw.length > MAX_QUESTIONS) {
    throw new AutoImproveInputError("Invalid clarification questions", "invalid_questions");
  }

  const questions: ClarificationQuestion[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!isPlainObject(item)) {
      throw new AutoImproveInputError("Invalid clarification question", "invalid_questions");
    }
    if (
      !hasExactKeys(item, [
        "id",
        "question",
        "whyRelevant",
        "type",
        "options",
        "allowCustomAnswer",
        "skippable",
        "reference",
      ])
    ) {
      throw new AutoImproveInputError("Invalid clarification question fields", "invalid_questions");
    }
    if (typeof item.id !== "string" || !/^q[1-9]\d*$/.test(item.id) || seenIds.has(item.id)) {
      throw new AutoImproveInputError("Invalid clarification question id", "invalid_questions");
    }
    seenIds.add(item.id);

    const question = normalizeSubmittedText(item.question, MAX_QUESTION, false, "invalid_questions");
    const whyRelevant = normalizeSubmittedText(item.whyRelevant, MAX_WHY, false, "invalid_questions");

    if (item.type !== "single_select" && item.type !== "multiple_select" && item.type !== "text") {
      throw new AutoImproveInputError("Invalid question type", "invalid_questions");
    }
    if (typeof item.allowCustomAnswer !== "boolean" || typeof item.skippable !== "boolean") {
      throw new AutoImproveInputError("Invalid question flags", "invalid_questions");
    }
    if (!Array.isArray(item.options)) {
      throw new AutoImproveInputError("Invalid question options", "invalid_questions");
    }

    const options: ClarificationOption[] = [];
    if (item.type === "text") {
      if (item.options.length !== 0) {
        throw new AutoImproveInputError("Text questions must not include options", "invalid_questions");
      }
      if (!item.allowCustomAnswer) {
        throw new AutoImproveInputError(
          "Text questions must allow a custom answer",
          "invalid_questions"
        );
      }
    } else {
      if (item.options.length < MIN_OPTIONS || item.options.length > MAX_OPTIONS) {
        throw new AutoImproveInputError("Invalid question option count", "invalid_questions");
      }
      const seenOptionIds = new Set<string>();
      for (const rawOption of item.options) {
        if (!isPlainObject(rawOption) || !hasExactKeys(rawOption, ["id", "label"])) {
          throw new AutoImproveInputError("Invalid question option", "invalid_questions");
        }
        if (
          typeof rawOption.id !== "string" ||
          !rawOption.id.startsWith(`${item.id}-opt`) ||
          !/^q[1-9]\d*-opt[1-9]\d*$/.test(rawOption.id) ||
          seenOptionIds.has(rawOption.id)
        ) {
          throw new AutoImproveInputError("Invalid question option id", "invalid_questions");
        }
        seenOptionIds.add(rawOption.id);
        const label = normalizeSubmittedText(
          rawOption.label,
          MAX_OPTION,
          false,
          "invalid_questions"
        );
        options.push({ id: rawOption.id, label });
      }
    }

    const reference = validateSubmittedReference(item.reference);

    questions.push({
      id: item.id,
      question,
      whyRelevant,
      type: item.type,
      options,
      allowCustomAnswer: item.allowCustomAnswer,
      skippable: item.skippable,
      reference,
    });
  }

  return questions;
}

export function validateClarificationSubmission(body: any): SanitizedClarificationSubmission {
  if (!isPlainObject(body)) {
    throw new AutoImproveInputError("Invalid request body", "invalid_body");
  }

  let questions: ClarificationQuestion[] = [];
  if (body.questions !== undefined && body.questions !== null) {
    questions = validateSubmittedQuestions(body.questions);
  }
  const questionMap = new Map(questions.map((question) => [question.id, question]));

  let rawAnswers: any[] = [];
  if (body.answers !== undefined && body.answers !== null) {
    if (!Array.isArray(body.answers) || body.answers.length > MAX_ANSWERS) {
      throw new AutoImproveInputError("Invalid clarification answers", "invalid_answers");
    }
    rawAnswers = body.answers;
  }

  let additionalInformation: string | null = null;
  if (body.additionalInformation !== undefined && body.additionalInformation !== null) {
    if (typeof body.additionalInformation !== "string") {
      throw new AutoImproveInputError(
        "Invalid additional information",
        "invalid_additional_information"
      );
    }
    const cleaned = sanitizeUntrustedText(body.additionalInformation)
      .replace(/\r\n?/g, "\n")
      .trim();
    if (cleaned.length > MAX_ADDITIONAL_INFO) {
      throw new AutoImproveInputError(
        "Additional information exceeds maximum length",
        "additional_information_too_long"
      );
    }
    if (cleaned.length > 0) additionalInformation = cleaned;
  }

  if (rawAnswers.length === 0 && !additionalInformation) {
    throw new AutoImproveInputError(
      "No clarification answers or additional information provided",
      "empty_submission"
    );
  }
  if (rawAnswers.length > 0 && questions.length === 0) {
    throw new AutoImproveInputError(
      "Questions are required to validate answers",
      "invalid_questions"
    );
  }

  const answers: ClarificationAnswer[] = [];
  const skippedQuestionIds: string[] = [];
  const seenQuestionIds = new Set<string>();

  for (const raw of rawAnswers) {
    if (!isPlainObject(raw)) {
      throw new AutoImproveInputError("Invalid clarification answer", "invalid_answer");
    }
    if (!hasOnlyKeys(raw, new Set(["questionId", "selectedOptionIds", "customAnswer", "skipped"]))) {
      throw new AutoImproveInputError("Invalid clarification answer field", "invalid_answer");
    }
    if (typeof raw.questionId !== "string" || !questionMap.has(raw.questionId)) {
      throw new AutoImproveInputError("Unknown clarification question", "invalid_answer");
    }
    if (seenQuestionIds.has(raw.questionId)) {
      throw new AutoImproveInputError("Duplicate answer for question", "duplicate_answer");
    }
    seenQuestionIds.add(raw.questionId);

    const question = questionMap.get(raw.questionId)!;

    if (raw.skipped !== undefined && typeof raw.skipped !== "boolean") {
      throw new AutoImproveInputError("Invalid skipped flag", "invalid_answer");
    }
    const skipped = raw.skipped === true;

    const selectedOptionIds: string[] = [];
    if (raw.selectedOptionIds !== undefined && raw.selectedOptionIds !== null) {
      if (!Array.isArray(raw.selectedOptionIds) || raw.selectedOptionIds.length > MAX_OPTIONS) {
        throw new AutoImproveInputError("Invalid selected options", "invalid_answer");
      }
      const seenOptions = new Set<string>();
      for (const optionId of raw.selectedOptionIds) {
        if (
          typeof optionId !== "string" ||
          !question.options.some((option) => option.id === optionId) ||
          seenOptions.has(optionId)
        ) {
          throw new AutoImproveInputError("Invalid selected option", "invalid_answer");
        }
        seenOptions.add(optionId);
        selectedOptionIds.push(optionId);
      }
    }

    let customAnswer: string | null = null;
    if (raw.customAnswer !== undefined && raw.customAnswer !== null) {
      if (typeof raw.customAnswer !== "string") {
        throw new AutoImproveInputError("Invalid custom answer", "invalid_answer");
      }
      const cleaned = sanitizeUntrustedText(raw.customAnswer)
        .replace(/\r\n?/g, "\n")
        .trim();
      if (cleaned.length > MAX_CUSTOM_ANSWER) {
        throw new AutoImproveInputError("Custom answer exceeds maximum length", "answer_too_long");
      }
      if (cleaned.length > 0) customAnswer = cleaned;
    }

    if (skipped) {
      if (selectedOptionIds.length > 0 || customAnswer !== null) {
        throw new AutoImproveInputError(
          "Skipped answers cannot include selections or text",
          "invalid_answer"
        );
      }
      skippedQuestionIds.push(question.id);
      continue;
    }

    if (question.type === "text") {
      if (selectedOptionIds.length > 0) {
        throw new AutoImproveInputError(
          "Text questions do not accept option selections",
          "invalid_answer"
        );
      }
      if (!customAnswer) {
        throw new AutoImproveInputError(
          "Text answer is required for this question",
          "invalid_answer"
        );
      }
    } else {
      if (question.type === "single_select" && selectedOptionIds.length > 1) {
        throw new AutoImproveInputError(
          "Single-select question allows at most one option",
          "invalid_answer"
        );
      }
      if (selectedOptionIds.length === 0 && !customAnswer) {
        throw new AutoImproveInputError(
          "Answer requires a selection or custom text",
          "invalid_answer"
        );
      }
      if (customAnswer && !question.allowCustomAnswer) {
        throw new AutoImproveInputError(
          "This question does not allow a custom answer",
          "invalid_answer"
        );
      }
    }

    answers.push({
      questionId: question.id,
      selectedOptionIds,
      customAnswer,
      skipped: false,
    });
  }

  const unansweredQuestionIds = questions
    .filter((question) => !seenQuestionIds.has(question.id))
    .map((question) => question.id);

  return {
    answers,
    skippedQuestionIds,
    unansweredQuestionIds,
    additionalInformation,
  };
}

export function parseClarificationSubmissionBody(
  rawBody: string | null | undefined
): SanitizedClarificationSubmission {
  const raw = typeof rawBody === "string" ? rawBody : "";
  if (!raw.trim()) {
    throw new AutoImproveInputError("Missing request body", "missing_body");
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_REQUEST_BYTES) {
    throw new AutoImproveInputError("Request body is too large", "body_too_large", 413);
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new AutoImproveInputError("Invalid JSON body", "invalid_json");
  }
  return validateClarificationSubmission(body);
}

// Prompt-ready view of the user's clarification answers. Only answered
// questions are included; skipped and unanswered questions are deliberately
// excluded so they can never be mistaken for confirmed experience.
export interface ClarificationPromptReference {
  section: ClarificationSection;
  index?: number;
  label?: string;
}

export interface ClarificationPromptAnswer {
  question: string;
  reference: ClarificationPromptReference | null;
  selectedOptions: string[];
  customAnswer: string | null;
}

export interface ClarificationPromptContext {
  answers: ClarificationPromptAnswer[];
  additionalInformation: string | null;
}

function resolvePromptReference(
  resume: Record<string, any>,
  reference: ClarificationReference | null
): ClarificationPromptReference | null {
  if (!reference) return null;
  if (!sectionHasContent(resume, reference.section)) return null;
  if (typeof reference.index !== "number") {
    return { section: reference.section };
  }

  const listName = sectionListName(reference.section);
  if (!listName) return null;
  const list = resume[listName];
  if (!Array.isArray(list) || reference.index >= list.length) return null;

  const label = referenceLabel(resume, reference.section, reference.index);
  return label
    ? { section: reference.section, index: reference.index, label }
    : { section: reference.section, index: reference.index };
}

// Revalidates the clarification payload attached to the final auto-improve
// request. The client-supplied skipped/unanswered ID lists are ignored in favor
// of values derived from the validated questions and answers.
export function parseAutoImproveClarificationBody(
  rawBody: string | null | undefined,
  resume: Record<string, any>
): ClarificationPromptContext | null {
  const raw = typeof rawBody === "string" ? rawBody : "";
  if (!raw.trim()) return null;
  if (Buffer.byteLength(raw, "utf8") > MAX_AUTO_IMPROVE_REQUEST_BYTES) {
    throw new AutoImproveInputError("Request body is too large", "body_too_large", 413);
  }

  let body: any;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new AutoImproveInputError("Invalid JSON body", "invalid_json");
  }
  if (!isPlainObject(body)) {
    throw new AutoImproveInputError("Invalid request body", "invalid_body");
  }

  const rawClarification = body.clarification;
  if (rawClarification === undefined || rawClarification === null) return null;
  if (!isPlainObject(rawClarification)) {
    throw new AutoImproveInputError("Invalid clarification data", "invalid_clarification");
  }

  let questions: ClarificationQuestion[] = [];
  if (body.clarificationQuestions !== undefined && body.clarificationQuestions !== null) {
    if (!Array.isArray(body.clarificationQuestions)) {
      throw new AutoImproveInputError("Invalid clarification questions", "invalid_clarification");
    }
    questions = validateSubmittedQuestions(body.clarificationQuestions);
  }

  let submission: SanitizedClarificationSubmission | null = null;
  try {
    submission = validateClarificationSubmission({
      questions,
      answers: rawClarification.answers,
      additionalInformation: rawClarification.additionalInformation,
    });
  } catch (err) {
    // A clarification object with nothing usable is equivalent to no
    // clarification; the general Auto-Improve flow must keep working.
    if (err instanceof AutoImproveInputError && err.code === "empty_submission") {
      return null;
    }
    throw err;
  }
  if (!submission) return null;

  const questionMap = new Map(questions.map((question) => [question.id, question]));
  const answers: ClarificationPromptAnswer[] = [];

  for (const answer of submission.answers) {
    const question = questionMap.get(answer.questionId);
    if (!question) continue;

    const selectedOptions = answer.selectedOptionIds
      .map((optionId) => question.options.find((option) => option.id === optionId)?.label)
      .filter((label): label is string => typeof label === "string" && label.length > 0);

    answers.push({
      question: question.question,
      reference: resolvePromptReference(resume, question.reference),
      selectedOptions,
      customAnswer: answer.customAnswer,
    });
  }

  if (answers.length === 0 && !submission.additionalInformation) return null;

  return {
    answers,
    additionalInformation: submission.additionalInformation,
  };
}
