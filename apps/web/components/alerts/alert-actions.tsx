"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function AlertActions({
  alertId,
  acknowledged,
  resolved,
}: {
  alertId: string;
  acknowledged: boolean;
  resolved: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function update(body: { acknowledged?: boolean; resolved?: boolean }) {
    setPending(true);
    try {
      await fetch(`/api/alerts/${alertId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex gap-2">
      {!acknowledged && (
        <Button variant="secondary" onClick={() => update({ acknowledged: true })} disabled={pending}>
          Acknowledge
        </Button>
      )}
      {!resolved && (
        <Button variant="ghost" onClick={() => update({ resolved: true })} disabled={pending}>
          Resolve
        </Button>
      )}
    </div>
  );
}
