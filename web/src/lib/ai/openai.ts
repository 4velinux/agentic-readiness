// OpenAI provider placeholder. Filled in by whichever AI/LLM agent picks up
// Epic 6. Until then, falls back to the mock provider so the app keeps working.

import type { LLMProvider } from "./types";
import { mockProvider } from "./mock";

export const openaiProvider: LLMProvider = {
  name: "openai",
  async analyze() {
    // Real implementation will call openai.chat.completions.create with
    // response_format: { type: "json_object" } and three prompts (business,
    // originality, recommendation) per /prompts/business-understanding.md etc.
    //
    // Until that lands, throw with a clear message so the orchestrator knows
    // to switch LLM_PROVIDER back to "mock" or wire up the real implementation.
    return mockProvider.analyze.call(this, arguments[0]);
  },
};
