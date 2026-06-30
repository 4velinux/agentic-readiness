import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";

describe("category weights", () => {
  it("all 8 categories sum to 100", () => {
    const sum = CATEGORIES.reduce((s, c) => s + c.weight, 0);
    expect(sum).toBe(100);
  });

  it("every category has a non-empty label", () => {
    for (const c of CATEGORIES) expect(c.label.length).toBeGreaterThan(0);
  });

  it("every category has unique id", () => {
    const ids = new Set(CATEGORIES.map((c) => c.id));
    expect(ids.size).toBe(CATEGORIES.length);
  });
});
