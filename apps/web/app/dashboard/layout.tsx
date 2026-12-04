import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { getCurrentUser } from "@/lib/auth/current-user";

// Authorization boundary for every protected page. Each page still scopes its own data by user id.
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen">
      <DashboardSidebar userName={user.name} />
      <main className="flex-1 p-6 lg:p-10">{children}</main>
    </div>
  );
}
