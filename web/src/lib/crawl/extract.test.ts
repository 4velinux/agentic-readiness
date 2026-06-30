import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractFromHtml } from "./extract";

function loadFixture(name: string): string {
  return readFileSync(join(__dirname, "fixtures", name), "utf8");
}

describe("extractFromHtml", () => {
  it("parses a polished B2B SaaS page", () => {
    const html = loadFixture("saas-site.html");
    const ext = extractFromHtml(html, "https://acme.example.com/");

    expect(ext.metadata.title).toBe(
      "Acme Insights — KPI dashboards for B2B SaaS",
    );
    expect(ext.metadata.description).toMatch(/KPI dashboard/);
    expect(ext.metadata.canonical).toBe("https://acme.example.com/");
    expect(ext.metadata.noindex).toBe(false);

    expect(ext.headings.h1).toEqual([
      "KPI dashboards your team will actually open",
    ]);
    expect(ext.headings.h2).toContain("Why Acme Insights");

    expect(ext.json_ld.length).toBe(1);
    const org = ext.json_ld[0] as Record<string, unknown>;
    expect(org["@type"]).toBe("Organization");

    expect(ext.clean_text.length).toBeGreaterThan(500);
    expect(ext.clean_text).toMatch(/KPI dashboard/);

    const emails = ext.detected_facts.emails;
    expect(emails).toContain("hello@acme.example.com");

    const socials = ext.detected_facts.socials.map((s) => s.platform);
    expect(socials.some((s) => s === "twitter")).toBe(true);
    expect(socials.some((s) => s === "linkedin")).toBe(true);

    expect(ext.links.length).toBeGreaterThan(0);
    expect(ext.links.some((l) => l.includes("/privacy"))).toBe(true);
  });

  it("flags a thin client-rendered page", () => {
    const html = loadFixture("thin-client-rendered.html");
    const ext = extractFromHtml(html, "https://spa.example.com/");
    expect(ext.clean_text.length).toBeLessThan(500);
    expect(ext.headings.h1.length).toBe(0);
  });

  it("extracts metadata even when copy is generic", () => {
    const html = loadFixture("generic-no-schema.html");
    const ext = extractFromHtml(html, "https://generic.example.com/");
    expect(ext.metadata.title).toContain("Cutting-edge");
    expect(ext.json_ld.length).toBe(0);
    expect(ext.headings.h1).toEqual(["We believe in transformation"]);
    // No contact email detected.
    expect(ext.detected_facts.emails).toEqual([]);
  });

  it("returns safe defaults for empty input", () => {
    const ext = extractFromHtml("", "https://empty.example.com/");
    expect(ext.metadata.title).toBeNull();
    expect(ext.json_ld).toEqual([]);
    expect(ext.clean_text).toBe("");
  });
});
