// SSRF guard. The crawler fetches user-supplied URLs from the server, so a
// hostname that resolves to a private/loopback/link-local/metadata address must
// never be fetched. We resolve every host with dns.lookup and reject if ANY
// returned address is non-public. Node's fetch (undici) resolves through the
// same dns.lookup path, so what we validate here is what fetch will connect to
// — this also neutralizes decimal/hex/octal IP encodings, which getaddrinfo
// canonicalizes to their real address before we ever see them.

import { isIP } from "node:net";
import { lookup } from "node:dns/promises";

export interface HostCheck {
  ok: boolean;
  reason?: string;
  addresses?: string[];
}

// Parse an IPv4 dotted-quad into a 32-bit unsigned int, or null.
function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let out = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    out = (out << 8) | n;
  }
  return out >>> 0;
}

function inV4Range(ipInt: number, cidr: string): boolean {
  const [base, bitsStr] = cidr.split("/");
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const bits = Number(bitsStr);
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

const BLOCKED_V4 = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10", // CGNAT
  "127.0.0.0/8", // loopback
  "169.254.0.0/16", // link-local (incl. cloud metadata 169.254.169.254)
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15", // benchmarking
  "224.0.0.0/4", // multicast
  "240.0.0.0/4", // reserved
  "255.255.255.255/32",
];

export function isBlockedIp(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) {
    const asInt = ipv4ToInt(ip);
    if (asInt === null) return true; // unparseable → treat as unsafe
    return BLOCKED_V4.some((cidr) => inV4Range(asInt, cidr));
  }
  if (kind === 6) {
    const v6 = ip.toLowerCase();
    // Loopback, unspecified.
    if (v6 === "::1" || v6 === "::") return true;
    // IPv4-mapped (::ffff:127.0.0.1) — extract and re-check the v4 tail.
    const mapped = v6.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
    if (mapped) return isBlockedIp(mapped[1]);
    // Unique local (fc00::/7) and link-local (fe80::/10).
    if (/^f[cd][0-9a-f]{2}:/.test(v6)) return true;
    if (/^fe[89ab][0-9a-f]:/.test(v6)) return true;
    // Multicast (ff00::/8).
    if (v6.startsWith("ff")) return true;
    return false;
  }
  return true; // not a valid IP literal → unsafe
}

// Resolve a hostname and reject if any address is non-public. Also rejects a
// blocked IP literal directly. This is the single gate the crawler must pass
// before any fetch — call it on the initial URL and on every redirect target.
export async function assertPublicHost(hostname: string): Promise<HostCheck> {
  let host = hostname.trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host) return { ok: false, reason: "empty_host" };

  if (isIP(host)) {
    return isBlockedIp(host)
      ? { ok: false, reason: "blocked_host", addresses: [host] }
      : { ok: true, addresses: [host] };
  }

  try {
    const results = await lookup(host, { all: true, verbatim: true });
    if (results.length === 0) return { ok: false, reason: "dns_no_records" };
    for (const r of results) {
      if (isBlockedIp(r.address)) {
        return { ok: false, reason: "blocked_host", addresses: [r.address] };
      }
    }
    return { ok: true, addresses: results.map((r) => r.address) };
  } catch {
    return { ok: false, reason: "dns_lookup_failed" };
  }
}
