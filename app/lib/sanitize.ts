const UNSAFE_PATTERN = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{200B}-\u{200F}\u{2028}-\u{202F}\u{2060}-\u{206F}\u{FE00}-\u{FE0F}\u{FEFF}\u{FFF0}-\u{FFFF}\u{D800}-\u{DFFF}\u{E000}-\u{F8FF}]/gu;

export function stripUnsafe(text: string): string {
  return text.replace(UNSAFE_PATTERN, "");
}

export function isSafe(text: string): boolean {
  return text === stripUnsafe(text);
}

export const MAX_LENGTH = {
  email: 254,
  password: 128,
  name: 50,
} as const;

export function sanitizeInput(value: string, maxLength: number): string {
  return stripUnsafe(value).slice(0, maxLength);
}
