import { redirect } from "next/navigation";
import { DependencyGraph } from "@/components/dependencies/dependency-graph";
import { getCurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { listDependencies } from "@/lib/monitoring/queries";

export default async function DependenciesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [endpoints, dependencies] = await Promise.all([
    db.endpoint.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true, currentStatus: true },
    }),
    listDependencies(user.id),
  ]);

  return (
    <div className="max-w-6xl space-y-8">
      <header>
        <h1 className="font-display text-3xl text-teal-900">Dependencies</h1>
        <p className="mt-1 text-teal-700">
          Relationships you define between endpoints. Node colour shows each endpoint&apos;s current status.
        </p>
      </header>
      <DependencyGraph endpoints={endpoints} dependencies={dependencies} />
    </div>
  );
}
