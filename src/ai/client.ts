import OpenAI from "openai";

export const tokenFactoryBaseUrl = "https://api.tokenfactory.nebius.com/v1";

export function getModelClient(): OpenAI {
  const apiKey = process.env.TOKENFACTORY_API_KEY;
  if (!apiKey) throw new Error("TOKENFACTORY_API_KEY is required for live extraction.");
  return new OpenAI({
    apiKey,
    baseURL: process.env.TOKENFACTORY_BASE_URL ?? tokenFactoryBaseUrl,
    timeout: 60_000,
    maxRetries: 1,
  });
}
