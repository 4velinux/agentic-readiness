// Provider factory. Picks the right one based on LLM_PROVIDER.

import { getEnv } from "../env";
import { mockProvider } from "./mock";
import { openaiProvider } from "./openai";
import { anthropicProvider } from "./anthropic";
import type { LLMProvider } from "./types";

let cached: LLMProvider | null = null;

export function getProvider(): LLMProvider {
  if (cached) return cached;
  const env = getEnv();
  switch (env.LLM_PROVIDER) {
    case "openai":
      cached = env.OPENAI_API_KEY ? openaiProvider : mockProvider;
      break;
    case "anthropic":
      cached = env.ANTHROPIC_API_KEY ? anthropicProvider : mockProvider;
      break;
    case "mock":
    default:
      cached = mockProvider;
  }
  return cached;
}

export type { AIAnalysis, BusinessAnalysis, LLMProvider, OriginalityAnalysis, RecommendationAnalysis } from "./types";
