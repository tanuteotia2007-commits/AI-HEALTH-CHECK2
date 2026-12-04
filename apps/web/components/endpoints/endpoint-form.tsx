"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { HTTP_METHODS, MAX_HEADERS, type EndpointDto } from "@observatory/shared";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type HeaderRow = { name: string; value: string };
type FieldErrors = Partial<Record<string, string[] | undefined>>;

const BODYLESS_METHODS = new Set(["GET", "HEAD"]);
const selectClass =
  "h-11 w-full rounded-2xl border border-teal-200 bg-white px-4 text-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-500";
const textareaClass =
  "w-full rounded-2xl border border-teal-200 bg-white p-4 font-mono text-sm text-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-500";

export function EndpointForm({ mode, endpoint }: { mode: "create" | "edit"; endpoint?: EndpointDto }) {
  const router = useRouter();
  const [method, setMethod] = useState<string>(endpoint?.method ?? "GET");
  const [headers, setHeaders] = useState<HeaderRow[]>([]);
  // Edit mode keeps stored headers unless the user touches the headers section.
  const [headersTouched, setHeadersTouched] = useState(mode === "create");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const bodyAllowed = !BODYLESS_METHODS.has(method);
  const isCreate = mode === "create";

  function updateHeader(index: number, patch: Partial<HeaderRow>) {
    setHeadersTouched(true);
    setHeaders((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function removeHeader(index: number) {
    setHeadersTouched(true);
    setHeaders((rows) => rows.filter((_, i) => i !== index));
  }

  function addHeader() {
    setHeadersTouched(true);
    setHeaders((rows) => [...rows, { name: "", value: "" }]);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});
    setSaved(false);

    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const number = (key: string) => Number(form.get(key));
    const bodyText = text("body");

    const payload: Record<string, unknown> = {
      name: text("name"),
      url: text("url"),
      method,
      body: bodyAllowed && bodyText ? bodyText : null,
      expectedStatusCodes: text("expectedStatusCodes")
        .split(",")
        .map((code) => code.trim())
        .filter(Boolean)
        .map(Number),
      intervalSeconds: number("intervalSeconds"),
      timeoutMs: number("timeoutMs"),
      latencyThresholdMs: number("latencyThresholdMs"),
      consecutiveFailureThreshold: number("consecutiveFailureThreshold"),
      retryCount: number("retryCount"),
      isEnabled: form.get("isEnabled") === "on",
    };

    if (headersTouched) {
      payload.headers = headers
        .filter((header) => header.name.trim())
        .map((header) => ({ name: header.name.trim(), value: header.value }));
    }

    try {
      const res = await fetch(isCreate ? "/api/endpoints" : `/api/endpoints/${endpoint!.id}`, {
        method: isCreate ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.error?.message ?? "Something went wrong. Please try again.");
        setFieldErrors(data?.error?.fieldErrors ?? {});
        return;
      }

      if (isCreate) {
        router.push(`/dashboard/endpoints/${data.endpoint.id}`);
      } else {
        setSaved(true);
        setHeaders([]);
        setHeadersTouched(false);
        router.refresh();
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <section className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" errors={fieldErrors.name}>
          <Input name="name" required defaultValue={endpoint?.name} placeholder="Payments API health" />
        </Field>

        <Field label="URL" errors={fieldErrors.url} hint="Must start with http:// or https://">
          <Input name="url" required defaultValue={endpoint?.url} placeholder="https://api.example.com/health" />
        </Field>

        <Field label="Method" errors={fieldErrors.method}>
          <select className={selectClass} value={method} onChange={(event) => setMethod(event.target.value)}>
            {HTTP_METHODS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Expected status codes"
          errors={fieldErrors.expectedStatusCodes}
          hint="Comma separated, for example 200, 204"
        >
          <Input
            name="expectedStatusCodes"
            defaultValue={(endpoint?.expectedStatusCodes ?? [200]).join(", ")}
          />
        </Field>
      </section>

      <section className="space-y-4">
        <h3 className="font-display text-lg text-teal-900">Request body</h3>
        {bodyAllowed ? (
          <Field label="Body" errors={fieldErrors.body} hint="Up to 8192 characters">
            <textarea name="body" rows={5} defaultValue={endpoint?.body ?? ""} className={textareaClass} />
          </Field>
        ) : (
          <p className="text-sm text-teal-700">GET and HEAD requests cannot include a body.</p>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <h3 className="font-display text-lg text-teal-900">Headers</h3>
          {!isCreate && endpoint?.headerNames.length ? (
            <p className="text-xs text-teal-700">
              Current: {endpoint.headerNames.join(", ")} (values hidden). Editing this section replaces all headers.
            </p>
          ) : null}
        </div>
        {fieldErrors.headers?.map((message) => (
          <p key={message} className="text-xs text-coral">
            {message}
          </p>
        ))}

        {headersTouched &&
          headers.map((header, index) => (
            <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                aria-label={`Header ${index + 1} name`}
                placeholder="Authorization"
                value={header.name}
                onChange={(event) => updateHeader(index, { name: event.target.value })}
              />
              <Input
                aria-label={`Header ${index + 1} value`}
                type="password"
                autoComplete="off"
                placeholder="Bearer ..."
                value={header.value}
                onChange={(event) => updateHeader(index, { value: event.target.value })}
              />
              <Button variant="ghost" onClick={() => removeHeader(index)}>
                Remove
              </Button>
            </div>
          ))}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="ghost" onClick={addHeader} disabled={headers.length >= MAX_HEADERS}>
            Add header
          </Button>
          {!isCreate && !headersTouched && (
            <Button variant="ghost" onClick={() => setHeadersTouched(true)}>
              Replace headers
            </Button>
          )}
          {!isCreate && headersTouched && (
            <Button
              variant="ghost"
              onClick={() => {
                setHeaders([]);
                setHeadersTouched(true);
              }}
            >
              Clear all headers
            </Button>
          )}
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Interval (seconds)" errors={fieldErrors.intervalSeconds}>
          <Input name="intervalSeconds" type="number" min={30} defaultValue={endpoint?.intervalSeconds ?? 60} />
        </Field>
        <Field label="Timeout (ms)" errors={fieldErrors.timeoutMs}>
          <Input name="timeoutMs" type="number" min={100} defaultValue={endpoint?.timeoutMs ?? 5000} />
        </Field>
        <Field label="Latency threshold (ms)" errors={fieldErrors.latencyThresholdMs}>
          <Input name="latencyThresholdMs" type="number" min={1} defaultValue={endpoint?.latencyThresholdMs ?? 1000} />
        </Field>
        <Field
          label="Consecutive failures before alert"
          errors={fieldErrors.consecutiveFailureThreshold}
        >
          <Input
            name="consecutiveFailureThreshold"
            type="number"
            min={1}
            defaultValue={endpoint?.consecutiveFailureThreshold ?? 3}
          />
        </Field>
        <Field label="Retries per failed check" errors={fieldErrors.retryCount}>
          <Input name="retryCount" type="number" min={0} defaultValue={endpoint?.retryCount ?? 0} />
        </Field>
      </section>

      <label className="flex items-center gap-3 text-sm text-teal-900">
        <input
          type="checkbox"
          name="isEnabled"
          defaultChecked={endpoint?.isEnabled ?? true}
          className="h-4 w-4 accent-teal-700"
        />
        Monitoring enabled
      </label>

      {error && (
        <p role="alert" className="rounded-2xl bg-coral/15 px-4 py-3 text-sm text-teal-900">
          {error}
        </p>
      )}
      {saved && <p className="text-sm text-teal-700">Changes saved.</p>}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving..." : isCreate ? "Create endpoint" : "Save changes"}
      </Button>
    </form>
  );
}
