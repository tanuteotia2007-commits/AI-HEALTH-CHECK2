import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertActions } from "@/components/alerts/alert-actions";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTime } from "@/lib/format";
import { listAlerts, PAGE_SIZE } from "@/lib/monitoring/queries";

export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const openOnly = params.status !== "all";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const { items, total } = await listAlerts(user.id, openOnly, page);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="max-w-5xl space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-teal-900">Alerts</h1>
          <p className="mt-1 text-teal-700">Generated from real monitoring events. Duplicates of an open alert are not repeated.</p>
        </div>
        <nav className="flex gap-2 text-sm">
          <Link href="/dashboard/alerts" className={`rounded-pill px-4 py-2 ${openOnly ? "bg-teal-900 text-sand-50" : "bg-sand-100 text-teal-900"}`}>
            Open
          </Link>
          <Link href="/dashboard/alerts?status=all" className={`rounded-pill px-4 py-2 ${!openOnly ? "bg-teal-900 text-sand-50" : "bg-sand-100 text-teal-900"}`}>
            All
          </Link>
        </nav>
      </header>

      {items.length === 0 ? (
        <Card className="bg-mint/60">
          <p className="text-sm text-teal-900">{openOnly ? "No open alerts. Everything is quiet." : "No alerts have been generated yet."}</p>
        </Card>
      ) : (
        <ul className="space-y-4">
          {items.map((alert) => (
            <li key={alert.id}>
              <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-teal-600">
                    {alert.severity} · {alert.type.replace(/_/g, " ").toLowerCase()} · {formatDateTime(alert.createdAt)}
                  </p>
                  <p className="mt-1 font-medium text-teal-900">
                    <Link href={`/dashboard/endpoints/${alert.endpoint.id}`} className="hover:underline">
                      {alert.endpoint.name}
                    </Link>
                  </p>
                  <p className="mt-1 text-sm text-teal-700">{alert.message}</p>
                  {alert.resolvedAt && <p className="mt-1 text-xs text-teal-600">Resolved {formatDateTime(alert.resolvedAt)}</p>}
                </div>
                {!alert.resolvedAt && (
                  <AlertActions alertId={alert.id} acknowledged={!!alert.acknowledgedAt} resolved={!!alert.resolvedAt} />
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 && (
        <p className="text-sm text-teal-700">
          Page {page} of {totalPages}
        </p>
      )}
    </div>
  );
}
