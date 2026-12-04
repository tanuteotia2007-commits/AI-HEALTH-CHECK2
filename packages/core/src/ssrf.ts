import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class SsrfError extends Error {}

export interface ResolvedTarget {
  url: URL;
  address: string;
  family: 4 | 6;
}

const BLOCKED_HOSTNAMES = new Set(["localhost", "metadata.google.internal", "metadata"]);

// Returns true for loopback, private, link-local, CGNAT, multicast, reserved and cloud metadata ranges.
export function isPrivateAddress(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1") return true;
    if (lower.startsWith("::ffff:")) {
      const mapped = lower.slice(7);
      return isIP(mapped) === 4 ? isPrivateAddress(mapped) : true;
    }
    if (/^f[cd]/.test(lower)) return true; // fc00::/7 unique local
    if (/^fe[89ab]/.test(lower)) return true; // fe80::/10 link local
    if (lower.startsWith("ff")) return true; // multicast
    return false;
  }
  return true; // unparseable: fail closed
}

// Validates a URL and resolves its host. Every resolved address must be public.
// The first address is returned so the request can be pinned to it (defeats DNS rebinding).
export async function resolveSafeTarget(rawUrl: string): Promise<ResolvedTarget> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SsrfError("Invalid URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SsrfError("Only http and https URLs are allowed.");
  }
  if (url.username || url.password) {
    throw new SsrfError("Credentials in the URL are not allowed.");
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new SsrfError("Host is not allowed.");
  }

  const literal = isIP(host);
  if (literal) {
    if (isPrivateAddress(host)) throw new SsrfError("Private or internal addresses are not allowed.");
    return { url, address: host, family: literal as 4 | 6 };
  }

  let records: { address: string; family: number }[];
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new SsrfError("Host could not be resolved.");
  }
  if (records.length === 0) throw new SsrfError("Host could not be resolved.");
  if (records.some((record) => isPrivateAddress(record.address))) {
    throw new SsrfError("Host resolves to a private or internal address.");
  }

  const first = records[0];
  return { url, address: first.address, family: first.family as 4 | 6 };
}
