import { request as httpRequest, type IncomingHttpHeaders, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { MAX_BODY_PREVIEW_BYTES, MAX_REDIRECTS, MAX_RESPONSE_READ_BYTES } from "./constants";
import { resolveSafeTarget, SsrfError, type ResolvedTarget } from "./ssrf";

export type CheckOutcome = "SUCCESS" | "HTTP_ERROR" | "CONNECTION_ERROR" | "TIMEOUT" | "BLOCKED";

export interface CheckRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  timeoutMs: number;
  expectedStatusCodes: number[];
}

export interface CheckResult {
  outcome: CheckOutcome;
  statusCode: number | null;
  responseTimeMs: number;
  responseSizeBytes: number;
  responseHeaders: Record<string, string>;
  bodyPreview: string;
  expectedMatch: boolean;
  errorMessage: string | null;
}

class TimeoutError extends Error {}

interface RawResponse {
  statusCode: number;
  headers: IncomingHttpHeaders;
  sizeBytes: number;
  preview: string;
}

// Sends one request to an already validated target, connecting to the pinned address.
function sendOnce(target: ResolvedTarget, req: CheckRequest, timeoutMs: number): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const send = target.url.protocol === "https:" ? httpsRequest : httpRequest;
    const headers: Record<string, string> = {
      "user-agent": "API-Behavior-Observatory/1.0",
      accept: "*/*",
      ...req.headers,
    };
    if (req.body !== null) headers["content-length"] = String(Buffer.byteLength(req.body));

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      clientReq.destroy();
    }, timeoutMs);

    const clientReq = send(
      {
        hostname: target.url.hostname,
        port: target.url.port || undefined,
        path: `${target.url.pathname}${target.url.search}`,
        method: req.method,
        headers,
        // Pin the connection to the address that passed the SSRF check.
        lookup: ((_host: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
          if (options?.all) callback(null, [{ address: target.address, family: target.family }]);
          else callback(null, target.address, target.family);
        }) as never,
      },
      (res: IncomingMessage) => {
        const chunks: Buffer[] = [];
        let collected = 0;
        let sizeBytes = 0;
        let settled = false;

        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          const preview = Buffer.concat(chunks).subarray(0, MAX_BODY_PREVIEW_BYTES).toString("utf8");
          resolve({ statusCode: res.statusCode ?? 0, headers: res.headers, sizeBytes, preview });
        };

        res.on("data", (chunk: Buffer) => {
          sizeBytes += chunk.length;
          if (collected < MAX_RESPONSE_READ_BYTES) {
            const slice = chunk.subarray(0, MAX_RESPONSE_READ_BYTES - collected);
            chunks.push(slice);
            collected += slice.length;
          }
          if (sizeBytes >= MAX_RESPONSE_READ_BYTES) {
            finish();
            res.destroy();
          }
        });
        res.on("end", finish);
        res.on("error", (error) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(error);
          }
        });
      },
    );

    clientReq.on("error", (error) => {
      clearTimeout(timer);
      reject(timedOut ? new TimeoutError("Request timed out.") : error);
    });
    if (req.body !== null) clientReq.write(req.body);
    clientReq.end();
  });
}

function pickHeaders(headers: IncomingHttpHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (key === "set-cookie" || typeof value !== "string") continue;
    if (Object.keys(out).length >= 30) break;
    out[key] = value;
  }
  return out;
}

// Runs one HTTP check with SSRF validation on every hop, a total deadline, and limited redirects.
export async function runHttpCheck(req: CheckRequest): Promise<CheckResult> {
  const started = performance.now();
  const deadline = started + req.timeoutMs;
  const elapsed = () => Math.round(performance.now() - started);
  let currentUrl = req.url;

  try {
    for (let hop = 0; ; hop += 1) {
      const target = await resolveSafeTarget(currentUrl);
      const remaining = deadline - performance.now();
      if (remaining <= 0) throw new TimeoutError("Request timed out.");

      const response = await sendOnce(target, req, remaining);
      const location = response.headers.location;
      if (response.statusCode >= 300 && response.statusCode < 400 && location && hop < MAX_REDIRECTS) {
        currentUrl = new URL(location, target.url).toString();
        continue;
      }

      const matches = req.expectedStatusCodes.includes(response.statusCode);
      return {
        outcome: matches ? "SUCCESS" : "HTTP_ERROR",
        statusCode: response.statusCode,
        responseTimeMs: elapsed(),
        responseSizeBytes: response.sizeBytes,
        responseHeaders: pickHeaders(response.headers),
        bodyPreview: response.preview,
        expectedMatch: matches,
        errorMessage: matches ? null : `Unexpected HTTP status ${response.statusCode}.`,
      };
    }
  } catch (error) {
    const base = {
      statusCode: null,
      responseTimeMs: elapsed(),
      responseSizeBytes: 0,
      responseHeaders: {},
      bodyPreview: "",
      expectedMatch: false,
    };
    if (error instanceof SsrfError) return { ...base, outcome: "BLOCKED", errorMessage: error.message };
    if (error instanceof TimeoutError) return { ...base, outcome: "TIMEOUT", errorMessage: error.message };
    return {
      ...base,
      outcome: "CONNECTION_ERROR",
      errorMessage: error instanceof Error ? error.message : "Connection failed.",
    };
  }
}
