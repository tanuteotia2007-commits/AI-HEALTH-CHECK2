import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";
import { formatDateTime } from "@/lib/format";
import { listIncidents, PAGE_SIZE } from "@/lib/monitoring/queries";

const STATE_TONE: Record<string, string> = {
  DOWN: "bg-peach text-teal-900",
  DEGRADED: "bg-butter text-teal-900",
  RESOLVED: "bg-mint text-teal-900",
};

export default async function IncidentsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const page = Math.max(1, Number.parseInt((await searchParams).page ?? "1", 10) || 1);
  const { items, total } = await listIncidents(user.id, page);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="max-w-5xl space-y-8">
      <header>
        <h1 className="font-display text-3xl text-teal-900">Incidents</h1>
        <p className="mt-1 text-teal-700">One incident covers a continuous outage. It closes automatically when the endpoint recovers.</p>
      </header>

      {items.length === 0 ? (
        <Card className="bg-mint/60">
          <p className="text-sm text-teal-900">No incidents recorded.</p>
        </Card>
      ) : (
        items.map((incident) => (
          <Card key={incident.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link href={`/dashboard/endpoints/${incident.endpoint.id}`} className="font-medium text-teal-900 hover:underline">
                  {incident.endpoint.name}
                </Link>
                <p className="text-xs text-teal-600">
                  Started {formatDateTime(incident.startedAt)}
                  {incident.resolvedAt ? ` · Resolved ${formatDateTime(incident.resolvedAt)}` : ""}
                </p>
              </div>
              <span className={`inline-flex w-fit rounded-pill px-3 py-1 text-xs font-medium ${STATE_TONE[incident.state]}`}>
                {incident.state}
              </span>
            </div>
            <ol className="mt-5 space-y-3 border-l-2 border-teal-200 pl-5">
              {incident.events.map((event) => (
                <li key={event.id} className="text-sm">
                  <span className="block text-xs text-teal-600">{formatDateTime(event.createdAt)}</span>
                  <span className="text-teal-900">{event.message}</span>
                </li>
              ))}
            </ol>
          </Card>
        ))
      )}

      {totalPages > 1 && (
        <p className="text-sm text-teal-700">
          Page {page} of {totalPages}
        </p>
      )}
    </div>
  );
}
