import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { endpointIdSchema, rangeSchema, type EndpointDto } from "@observatory/shared";
import { EndpointActions } from "@/components/endpoints/endpoint-actions";
import { EndpointForm } from "@/components/endpoints/endpoint-form";
import { ManualTestPanel } from "@/components/endpoints/manual-test-panel";
import { StatusBadge } from "@/components/endpoints/status-badge";
import { LatencyChart } from "@/components/charts/latency-chart";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Metric } from "@/components/ui/metric";
import { getEndpointAnalytics } from "@/lib/analytics/service";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTime, formatMs, formatPercent } from "@/lib/format";
import { toEndpointDto } from "@/lib/endpoints/mapper";
import { getEndpointForUser } from "@/lib/endpoints/repository";
import { listEndpointChecks } from "@/lib/monitoring/queries";

const RANGES = [
  { key: "24h", label: "24 hours" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
] as const;

export default async function EndpointDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ range?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  if (!endpointIdSchema.safeParse(id).success) notFound();

  const row = await getEndpointForUser(user.id, id);
  if (!row) notFound();
  const endpoint: EndpointDto = toEndpointDto(row);

  const range = rangeSchema.parse((await searchParams).range ?? "24h");
  const [analytics, recent] = await Promise.all([
    getEndpointAnalytics(user.id, id, range),
    listEndpointChecks(user.id, id, 1),
  ]);
  if (!analytics) notFound();

  const { current, previous } = analytics;
  const latencyDelta =
    current.latency.avg !== null && previous.latency.avg !== null
      ? `${current.latency.avg > previous.latency.avg ? "+" : ""}${Math.round(current.latency.avg - previous.latency.avg)} ms vs previous period`
      : "No previous data";

  return (
    <div className="max-w-6xl space-y-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Link href="/dashboard/endpoints" className="text-sm text-teal-700 underline underline-offset-4">
            Back to endpoints
          </Link>
          <h1 className="mt-2 font-display text-3xl text-teal-900">{endpoint.name}</h1>
          <p className="mt-1 break-all text-sm text-teal-700">
            <span className="font-mono font-medium">{endpoint.method}</span> {endpoint.url}
          </p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          <StatusBadge isEnabled={endpoint.isEnabled} isPaused={endpoint.isPaused} />
          <EndpointActions id={endpoint.id} name={endpoint.name} isPaused={endpoint.isPaused} />
        </div>
      </header>

      <nav aria-label="Time range" className="flex gap-2">
        {RANGES.map((item) => (
          <Link
            key={item.key}
            href={`/dashboard/endpoints/${id}?range=${item.key}`}
            aria-current={range === item.key ? "page" : undefined}
            className={`rounded-pill px-4 py-2 text-sm ${range === item.key ? "bg-teal-900 text-sand-50" : "bg-sand-100 text-teal-900 hover:bg-sand-200"}`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Uptime" value={formatPercent(current.uptimePercent)} hint={`${current.total} checks`} tone="mint" />
        <Metric label="Error rate" value={formatPercent(current.errorRatePercent)} tone="peach" />
        <Metric label="Average response" value={formatMs(current.latency.avg)} hint={latencyDelta} tone="lavender" />
        <Metric
          label="Health score"
          value={current.healthScore === null ? "—" : `${current.healthScore} / 100`}
          hint={current.healthScore === null ? "Needs at least 10 checks in range" : "Availability 50, latency 30, error rate 20"}
          tone="butter"
        />
      </section>

      <section className="grid gap-5 sm:grid-cols-3 lg:grid-cols-6">
        <Small label="Min" value={formatMs(current.latency.min)} />
        <Small label="Max" value={formatMs(current.latency.max)} />
        <Small label="p95" value={formatMs(current.latency.p95)} />
        <Small label="p99" value={formatMs(current.latency.p99)} />
        <Small label="Successful" value={`${current.successful} / ${current.total}`} />
        <Small label="Previous uptime" value={formatPercent(previous.uptimePercent)} />
      </section>

      <Card>
        <h2 className="font-display text-xl text-teal-900">Response time</h2>
        <div className="mt-6">
          <LatencyChart data={analytics.series} thresholdMs={endpoint.latencyThresholdMs} />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-xl text-teal-900">HTTP status distribution</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {Object.entries(analytics.statusDistribution).length === 0 && (
              <li className="text-teal-700">No checks in this range.</li>
            )}
            {Object.entries(analytics.statusDistribution).map(([status, count]) => (
              <li key={status} className="flex justify-between">
                <span>{status}</span>
                <span className="font-medium">{count}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="font-display text-xl text-teal-900">Recent checks</h2>
          {!recent || recent.items.length === 0 ? (
            <p className="mt-4 text-sm text-teal-700">No scheduled checks have run yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-sand-200 text-sm">
              {recent.items.map((check) => (
                <li key={check.id} className="flex justify-between gap-4 py-2">
                  <span>
                    {check.statusCode ?? check.outcome} · {check.responseTimeMs} ms
                    {check.attempts > 1 && <span className="text-teal-600"> ({check.attempts} attempts)</span>}
                  </span>
                  <span className="text-teal-700">{formatDateTime(check.checkedAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <h2 className="font-display text-xl text-teal-900">Manual test</h2>
        <div className="mt-4">
          <ManualTestPanel endpointId={endpoint.id} />
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-xl text-teal-900">Configuration</h2>
        <dl className="mt-6 grid gap-6 sm:grid-cols-3">
          <Item label="Expected status codes" value={endpoint.expectedStatusCodes.join(", ")} />
          <Item label="Interval" value={`${endpoint.intervalSeconds} seconds`} />
          <Item label="Timeout" value={`${endpoint.timeoutMs} ms`} />
          <Item label="Latency threshold" value={`${endpoint.latencyThresholdMs} ms`} />
          <Item label="Failures before down" value={String(endpoint.consecutiveFailureThreshold)} />
          <Item label="Retries" value={String(endpoint.retryCount)} />
          <Item
            label="Headers"
            value={endpoint.headerNames.length ? `${endpoint.headerNames.join(", ")} (values hidden)` : "None"}
          />
        </dl>
      </Card>

      <Card>
        <h2 className="font-display text-xl text-teal-900">Edit endpoint</h2>
        <div className="mt-6">
          <EndpointForm mode="edit" endpoint={endpoint} />
        </div>
      </Card>

      <Link href="/dashboard/alerts" className={buttonVariants({ variant: "ghost" })}>
        View alerts
      </Link>
    </div>
  );
}

function Small({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-card bg-sand-50 p-4 shadow-soft">
      <p className="text-xs text-teal-600">{label}</p>
      <p className="mt-1 text-sm font-medium text-teal-900">{value}</p>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-teal-600">{label}</dt>
      <dd className="mt-1 break-words text-sm text-teal-900">{value}</dd>
    </div>
  );
}
