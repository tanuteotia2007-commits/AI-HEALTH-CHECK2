import { describe, expect, it, beforeAll } from "vitest";
import { isPrivateAddress } from "../ssrf";
import { percentile, summarizeLatency } from "../stats";
import { calculateHealthScore } from "../health";
import { deriveStatus } from "../status";
import { detectLatencyAnomaly } from "../anomaly";
import { decryptSecret, encryptSecret } from "../crypto";

describe("isPrivateAddress (SSRF guard)", () => {
  it.each([
    ["127.0.0.1", true],
    ["10.1.2.3", true],
    ["172.16.0.1", true],
    ["172.32.0.1", false],
    ["192.168.1.1", true],
    ["169.254.169.254", true],
    ["100.64.0.1", true],
    ["8.8.8.8", false],
    ["::1", true],
    ["fd00::1", true],
    ["fe80::1", true],
    ["::ffff:127.0.0.1", true],
    ["2606:4700:4700::1111", false],
  ])("%s -> private=%s", (ip, expected) => {
    expect(isPrivateAddress(ip)).toBe(expected);
  });

  it("fails closed for unparseable input", () => {
    expect(isPrivateAddress("not-an-ip")).toBe(true);
  });
});

describe("stats", () => {
  it("uses nearest-rank percentiles", () => {
    const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(sorted, 95)).toBe(95);
    expect(percentile(sorted, 99)).toBe(99);
    expect(percentile([], 95)).toBeNull();
  });

  it("summarizes latency", () => {
    const s = summarizeLatency([100, 200, 300]);
    expect(s).toMatchObject({ count: 3, min: 100, max: 300, avg: 200 });
  });
});

describe("health score", () => {
  it("returns null below the minimum sample count", () => {
    expect(calculateHealthScore({ total: 5, reachable: 5, successful: 5, avgLatencyMs: 10, latencyThresholdMs: 100 })).toBeNull();
  });

  it("scores a perfect endpoint at 100", () => {
    expect(calculateHealthScore({ total: 20, reachable: 20, successful: 20, avgLatencyMs: 50, latencyThresholdMs: 100 })).toBe(100);
  });

  it("weights availability, latency and error rate", () => {
    // 10 checks, all reachable, 5 successful, latency at 2x threshold (latency component 0)
    const score = calculateHealthScore({ total: 10, reachable: 10, successful: 5, avgLatencyMs: 200, latencyThresholdMs: 100 });
    expect(score).toBe(50 + 0 + 10);
  });
});

describe("status derivation", () => {
  const base = { responseTimeMs: 50, latencyThresholdMs: 100, failureThreshold: 3 };
  it("marks fast success as healthy", () => {
    expect(deriveStatus({ ...base, success: true, consecutiveFailures: 0 })).toBe("HEALTHY");
  });
  it("marks slow success as degraded", () => {
    expect(deriveStatus({ ...base, responseTimeMs: 500, success: true, consecutiveFailures: 0 })).toBe("DEGRADED");
  });
  it("uses the failure threshold for down", () => {
    expect(deriveStatus({ ...base, success: false, consecutiveFailures: 1 })).toBe("DEGRADED");
    expect(deriveStatus({ ...base, success: false, consecutiveFailures: 3 })).toBe("DOWN");
  });
});

describe("latency anomaly detection", () => {
  const baseline = Array.from({ length: 50 }, (_, i) => 100 + (i % 5));
  it("needs a minimum baseline", () => {
    expect(detectLatencyAnomaly([100, 101], 900).zScore).toBeNull();
  });
  it("flags a large spike", () => {
    expect(detectLatencyAnomaly(baseline, 900).isAnomaly).toBe(true);
  });
  it("does not flag normal values", () => {
    expect(detectLatencyAnomaly(baseline, 102).isAnomaly).toBe(false);
  });
});

describe("crypto", () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
  });
  it("round-trips and detects tampering", () => {
    const enc = encryptSecret("secret-value");
    expect(decryptSecret(enc)).toBe("secret-value");
    const tampered = enc.slice(0, -2) + (enc.endsWith("AA") ? "BB" : "AA");
    expect(() => decryptSecret(tampered)).toThrow();
  });
});
