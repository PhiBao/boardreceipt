import OpenAI from "openai";

export function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is required for live extraction.");
  return new OpenAI({ apiKey, timeout: 60_000, maxRetries: 1 });
}
