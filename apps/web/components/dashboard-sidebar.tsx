"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { cn } from "@/lib/utils";

// Items marked unavailable are rendered but not clickable until their phase ships.
const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", available: true },
  { label: "Endpoints", href: "/dashboard/endpoints", available: true },
  { label: "Analytics", href: "/dashboard/analytics", available: false },
  { label: "Alerts", href: "/dashboard/alerts", available: true },
  { label: "Incidents", href: "/dashboard/incidents", available: true },
  { label: "Dependencies", href: "/dashboard/dependencies", available: true },
  { label: "Reports", href: "/dashboard/reports", available: true },
  { label: "Settings", href: "/dashboard/settings", available: false },
];

export function DashboardSidebar({ userName }: { userName: string }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between bg-teal-900 p-6 text-sand-50">
      <div className="space-y-10">
        <p className="font-display text-xl leading-snug">API Behavior Observatory</p>

        <nav aria-label="Main">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const base = "flex items-center rounded-2xl px-4 py-2.5 text-sm";

              if (!item.available) {
                return (
                  <li key={item.href}>
                    <span aria-disabled="true" title="Coming in a later phase" className={cn(base, "cursor-not-allowed text-teal-300/50")}>
                      {item.label}
                    </span>
                  </li>
                );
              }

              const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(base, active ? "bg-butter font-medium text-teal-900" : "text-teal-100 hover:bg-teal-700")}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="space-y-3 rounded-2xl bg-teal-700/40 p-4">
        <p className="truncate text-sm font-medium">{userName}</p>
        <LogoutButton />
      </div>
    </aside>
  );
}
