export type AiProvider = "groq" | "openai" | "anthropic" | "gemini";

export function detectProvider(apiKey: string): AiProvider {
  if (apiKey.startsWith("gsk_")) return "groq";
  if (apiKey.startsWith("sk-ant-")) return "anthropic";
  if (apiKey.startsWith("sk-")) return "openai";
  if (apiKey.startsWith("AIza")) return "gemini";
  throw new Error(
    "Unable to detect provider from API key format. Expected: gsk_ (Groq), sk- (OpenAI), sk-ant- (Anthropic), or AIza (Gemini)"
  );
}
