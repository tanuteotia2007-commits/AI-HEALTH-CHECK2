import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Metric } from "@/components/ui/metric";
import { buttonVariants } from "@/components/ui/button";
import { getOverview } from "@/lib/analytics/service";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTime, formatMs, formatPercent } from "@/lib/format";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const overview = await getOverview(user.id);
  const { endpoints, last24h } = overview;

  if (endpoints.total === 0) {
    return (
      <div className="space-y-8">
        <Header name={user.name} />
        <Card className="bg-mint/60">
          <h2 className="font-display text-xl text-teal-900">No endpoints yet</h2>
          <p className="mt-1 max-w-xl text-sm text-teal-700">
            Add an API to start monitoring. Metrics appear here only after real checks have run.
          </p>
          <Link href="/dashboard/endpoints/new" className={`${buttonVariants({ variant: "primary" })} mt-6`}>
            Add first endpoint
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Header name={user.name} />

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Registered endpoints" value={endpoints.total} tone="sand" />
        <Metric label="Healthy" value={endpoints.HEALTHY} tone="mint" />
        <Metric label="Degraded" value={endpoints.DEGRADED} tone="butter" />
        <Metric label="Down" value={endpoints.DOWN} tone="peach" />
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Average response (24h)"
          value={formatMs(last24h.avgResponseTimeMs)}
          hint={last24h.checks ? `${last24h.checks} checks` : "No checks in the last 24 hours"}
          tone="lavender"
        />
        <Metric label="Uptime (24h)" value={formatPercent(last24h.uptimePercent)} tone="mint" />
        <Metric label="Error rate (24h)" value={formatPercent(last24h.errorRatePercent)} tone="peach" />
        <Metric label="Monitoring activity" value={last24h.checks} hint="Scheduled checks in 24h" tone="sand" />
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <Panel title="Recent failures" empty="No failed checks in the last 24 hours.">
          {overview.recentFailures.map((failure) => (
            <li key={failure.id} className="flex justify-between gap-4 py-3 text-sm">
              <Link href={`/dashboard/endpoints/${failure.endpoint.id}`} className="font-medium text-teal-900 hover:underline">
                {failure.endpoint.name}
              </Link>
              <span className="text-right text-teal-700">
                {failure.statusCode ? `HTTP ${failure.statusCode}` : failure.outcome}
                <span className="block text-xs">{formatDateTime(failure.checkedAt)}</span>
              </span>
            </li>
          ))}
        </Panel>

        <Panel title="Recent alerts" href="/dashboard/alerts" empty="No alerts yet.">
          {overview.recentAlerts.map((alert) => (
            <li key={alert.id} className="py-3 text-sm">
              <p className="font-medium text-teal-900">{alert.endpoint.name}</p>
              <p className="text-teal-700">{alert.message}</p>
              <p className="text-xs text-teal-600">
                {alert.severity} · {formatDateTime(alert.createdAt)}
              </p>
            </li>
          ))}
        </Panel>

        <Panel title="Recent incidents" href="/dashboard/incidents" empty="No incidents recorded.">
          {overview.recentIncidents.map((incident) => (
            <li key={incident.id} className="py-3 text-sm">
              <p className="font-medium text-teal-900">{incident.endpoint.name}</p>
              <p className="text-teal-700">
                {incident.state} · started {formatDateTime(incident.startedAt)}
              </p>
            </li>
          ))}
        </Panel>
      </section>
    </div>
  );
}

function Header({ name }: { name: string }) {
  return (
    <header>
      <h1 className="font-display text-3xl text-teal-900">Dashboard</h1>
      <p className="mt-1 text-teal-700">Welcome, {name}.</p>
    </header>
  );
}

function Panel({
  title,
  href,
  empty,
  children,
}: {
  title: string;
  href?: string;
  empty: string;
  children: React.ReactNode;
}) {
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  const hasItems = items.length > 0 && items[0] !== null && items[0] !== undefined && items.flat().length > 0;
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg text-teal-900">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-teal-700 underline underline-offset-4">
            View all
          </Link>
        )}
      </div>
      {hasItems ? (
        <ul className="mt-4 divide-y divide-sand-200">{children}</ul>
      ) : (
        <p className="mt-4 text-sm text-teal-700">{empty}</p>
      )}
    </Card>
  );
}
