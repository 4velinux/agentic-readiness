import { describe, expect, it } from "vitest";
import { normalizeUrl, originOf } from "./normalize";

describe("normalizeUrl", () => {
  it("adds https:// when missing", () => {
    const r = normalizeUrl("example.com");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.normalized).toBe("https://example.com/");
  });

  it("lowercases the host", () => {
    const r = normalizeUrl("https://Example.COM/Path");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.normalized).toBe("https://example.com/Path");
  });

  it("strips default ports", () => {
    const r = normalizeUrl("https://example.com:443/");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.normalized).toBe("https://example.com/");
  });

  it("drops fragments", () => {
    const r = normalizeUrl("https://example.com/path#section");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.normalized).toBe("https://example.com/path");
  });

  it("rejects empty", () => {
    const r = normalizeUrl("");
    expect(r.ok).toBe(false);
  });

  it("rejects unparseable", () => {
    const r = normalizeUrl("http://");
    // 'http://' alone parses but host is empty — rejected as invalid_host.
    expect(r.ok).toBe(false);
  });

  it("rejects unsupported schemes", () => {
    const r = normalizeUrl("javascript:alert(1)");
    expect(r.ok).toBe(false);
  });
});

describe("originOf", () => {
  it("returns scheme+host", () => {
    expect(originOf("https://example.com/path?x=1")).toBe("https://example.com");
  });
});
