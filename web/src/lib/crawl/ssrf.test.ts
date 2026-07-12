import { describe, it, expect } from "vitest";
import { isBlockedIp, assertPublicHost } from "./ssrf";

describe("isBlockedIp", () => {
  it("blocks IPv4 loopback, private, link-local, CGNAT, metadata", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.1",
      "172.16.5.4",
      "192.168.1.1",
      "169.254.169.254", // cloud metadata
      "100.64.0.1", // CGNAT
      "0.0.0.0",
    ]) {
      expect(isBlockedIp(ip), ip).toBe(true);
    }
  });

  it("allows normal public IPv4", () => {
    for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34"]) {
      expect(isBlockedIp(ip), ip).toBe(false);
    }
  });

  it("blocks IPv6 loopback, ULA, link-local, mapped-loopback", () => {
    for (const ip of ["::1", "::", "fc00::1", "fe80::1", "::ffff:127.0.0.1"]) {
      expect(isBlockedIp(ip), ip).toBe(true);
    }
  });

  it("allows a public IPv6", () => {
    expect(isBlockedIp("2606:4700:4700::1111")).toBe(false);
  });

  it("treats non-IP strings as unsafe", () => {
    expect(isBlockedIp("not-an-ip")).toBe(true);
  });
});

describe("assertPublicHost", () => {
  it("rejects a loopback literal", async () => {
    const r = await assertPublicHost("127.0.0.1");
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("blocked_host");
  });

  it("rejects decimal-encoded loopback (2130706433 -> 127.0.0.1)", async () => {
    const r = await assertPublicHost("2130706433");
    expect(r.ok).toBe(false);
  });

  it("rejects hex-encoded loopback (0x7f000001)", async () => {
    const r = await assertPublicHost("0x7f000001");
    expect(r.ok).toBe(false);
  });

  it("rejects bracketed IPv6 loopback", async () => {
    const r = await assertPublicHost("[::1]");
    expect(r.ok).toBe(false);
  });

  it("allows a real public host", async () => {
    const r = await assertPublicHost("example.com");
    expect(r.ok).toBe(true);
    expect(r.addresses && r.addresses.length).toBeGreaterThan(0);
  });
});
