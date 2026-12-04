"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface TestResult {
  outcome: string;
  statusCode: number | null;
  responseTimeMs: number;
  responseSizeBytes: number;
  errorMessage: string | null;
  responseHeaders: Record<string, string>;
  bodyPreview: string;
}

export function ManualTestPanel({ endpointId }: { endpointId: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runTest() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/endpoints/${endpointId}/test`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Test failed.");
        return;
      }
      setResult(data.result);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-teal-700">
        Runs one request now. Results are not saved to history and do not affect uptime or alerts.
      </p>
      <Button onClick={runTest} disabled={pending}>
        {pending ? "Testing..." : "Run manual test"}
      </Button>
      {error && (
        <p role="alert" className="rounded-2xl bg-coral/15 px-4 py-3 text-sm text-teal-900">
          {error}
        </p>
      )}
      {result && (
        <div className="space-y-4 text-sm text-teal-900">
          <dl className="grid gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs uppercase tracking-wide text-teal-600">Outcome</dt>
              <dd className="mt-1 font-medium">{result.outcome}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-teal-600">HTTP status</dt>
              <dd className="mt-1">{result.statusCode ?? "none"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-teal-600">Response time</dt>
              <dd className="mt-1">{result.responseTimeMs} ms</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-teal-600">Size</dt>
              <dd className="mt-1">{result.responseSizeBytes} bytes</dd>
            </div>
          </dl>
          {result.errorMessage && <p className="text-coral">{result.errorMessage}</p>}
          <div>
            <p className="text-xs uppercase tracking-wide text-teal-600">Response headers</p>
            <pre className="mt-2 max-h-48 overflow-auto rounded-2xl bg-sand-100 p-4 text-xs">
              {Object.entries(result.responseHeaders)
                .map(([key, value]) => `${key}: ${value}`)
                .join("\n") || "None"}
            </pre>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-teal-600">Body preview</p>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-2xl bg-sand-100 p-4 text-xs">
              {result.bodyPreview || "Empty"}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
