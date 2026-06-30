// Anthropic provider placeholder. Falls back to mock until implementation lands.

import type { LLMProvider } from "./types";
import { mockProvider } from "./mock";

export const anthropicProvider: LLMProvider = {
  name: "anthropic",
  async analyze() {
    return mockProvider.analyze.call(this, arguments[0]);
  },
};
