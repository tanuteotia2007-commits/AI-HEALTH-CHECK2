import type { EndpointDto } from "@observatory/shared";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusBadge } from "@/components/endpoints/status-badge";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/current-user";
import { toEndpointDto } from "@/lib/endpoints/mapper";
import { listEndpoints } from "@/lib/endpoints/repository";

const PAGE_SIZE = 20;

export default async function EndpointsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1);
  const { items, total } = await listEndpoints(user.id, page, PAGE_SIZE);
  const endpoints: EndpointDto[] = items.map(toEndpointDto);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl text-teal-900">Endpoints</h1>
          <p className="mt-1 text-teal-700">{total} registered</p>
        </div>
        <Link href="/dashboard/endpoints/new" className={buttonVariants({ variant: "primary" })}>
          Add endpoint
        </Link>
      </header>

      {total === 0 ? (
        <Card className="bg-mint/60">
          <h2 className="font-display text-xl text-teal-900">No endpoints yet</h2>
          <p className="mt-1 max-w-xl text-sm text-teal-700">
            Add the first API you want to watch. Monitoring starts in Phase 3, so until then this list shows configuration only.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-sand-100 text-teal-700">
                <tr>
                  <th className="px-6 py-4 font-medium">Name</th>
                  <th className="px-6 py-4 font-medium">Method</th>
                  <th className="px-6 py-4 font-medium">URL</th>
                  <th className="px-6 py-4 font-medium">Interval</th>
                  <th className="px-6 py-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((endpoint) => (
                  <tr key={endpoint.id} className="border-t border-sand-200">
                    <td className="px-6 py-4">
                      <Link href={`/dashboard/endpoints/${endpoint.id}`} className="font-medium text-teal-900 underline-offset-4 hover:underline">
                        {endpoint.name}
                      </Link>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs">{endpoint.method}</td>
                    <td className="max-w-xs truncate px-6 py-4 text-teal-700">{endpoint.url}</td>
                    <td className="px-6 py-4 text-teal-700">{endpoint.intervalSeconds}s</td>
                    <td className="px-6 py-4">
                      <StatusBadge isEnabled={endpoint.isEnabled} isPaused={endpoint.isPaused} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm text-teal-700">
          {page > 1 ? (
            <Link href={`/dashboard/endpoints?page=${page - 1}`} className={buttonVariants({ variant: "ghost" })}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={`/dashboard/endpoints?page=${page + 1}`} className={buttonVariants({ variant: "ghost" })}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
