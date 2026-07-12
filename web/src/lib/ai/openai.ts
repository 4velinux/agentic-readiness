// OpenAI provider. Calls the Chat Completions API with JSON mode and parses the
// reply against the shared schema. On a missing key, network error, non-200, or
// malformed JSON it falls back to the deterministic mock so a scan never breaks.

import type { LLMProvider, AIAnalysis } from "./types";
import type { PageExtraction } from "../crawl/extract";
import { mockProvider } from "./mock";
import { getEnv } from "../env";
import { SYSTEM_PROMPT, buildUserContent, parseAnalysis } from "./prompt";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 30_000;

export const openaiProvider: LLMProvider = {
  name: "openai",
  async analyze(extraction: PageExtraction): Promise<AIAnalysis> {
    const env = getEnv();
    if (!env.OPENAI_API_KEY) return mockProvider.analyze(extraction);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(OPENAI_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserContent(extraction) },
          ],
        }),
      });
      if (!res.ok) {
        console.error("[openai] non-200", res.status);
        return mockProvider.analyze(extraction);
      }
      const data = await res.json();
      const content: string | undefined = data?.choices?.[0]?.message?.content;
      if (!content) return mockProvider.analyze(extraction);
      return parseAnalysis(content);
    } catch (err) {
      console.error("[openai] analyze failed, using mock:", (err as Error).message);
      return mockProvider.analyze(extraction);
    } finally {
      clearTimeout(timer);
    }
  },
};
