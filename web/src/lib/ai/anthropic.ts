// Anthropic provider. Calls the Messages API and parses the reply against the
// shared schema. JSON is forced via a strict system instruction (robust across
// all Claude models). On a missing key, network error, non-200, or malformed
// JSON it falls back to the deterministic mock so a scan never breaks.

import type { LLMProvider, AIAnalysis } from "./types";
import type { PageExtraction } from "../crawl/extract";
import { mockProvider } from "./mock";
import { getEnv } from "../env";
import { SYSTEM_PROMPT, buildUserContent, parseAnalysis } from "./prompt";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const TIMEOUT_MS = 30_000;

export const anthropicProvider: LLMProvider = {
  name: "anthropic",
  async analyze(extraction: PageExtraction): Promise<AIAnalysis> {
    const env = getEnv();
    if (!env.ANTHROPIC_API_KEY) return mockProvider.analyze(extraction);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ANTHROPIC_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model: env.ANTHROPIC_MODEL,
          max_tokens: 2000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: buildUserContent(extraction) }],
        }),
      });
      if (!res.ok) {
        console.error("[anthropic] non-200", res.status);
        return mockProvider.analyze(extraction);
      }
      const data = await res.json();
      // Messages API returns content as an array of blocks; take the first text.
      const block = Array.isArray(data?.content)
        ? data.content.find((b: { type?: string }) => b.type === "text")
        : undefined;
      const text: string | undefined = block?.text;
      if (!text) return mockProvider.analyze(extraction);
      return parseAnalysis(text);
    } catch (err) {
      console.error("[anthropic] analyze failed, using mock:", (err as Error).message);
      return mockProvider.analyze(extraction);
    } finally {
      clearTimeout(timer);
    }
  },
};
