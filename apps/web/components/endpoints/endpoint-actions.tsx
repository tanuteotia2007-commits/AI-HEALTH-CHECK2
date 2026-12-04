"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function EndpointActions({ id, name, isPaused }: { id: string; name: string; isPaused: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(request: () => Promise<Response>, onSuccess: () => void) {
    setPending(true);
    setError(null);
    try {
      const res = await request();
      if (!res.ok) {
        setError("Action failed. Please try again.");
        return;
      }
      onSuccess();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function togglePause() {
    run(
      () => fetch(`/api/endpoints/${id}/${isPaused ? "resume" : "pause"}`, { method: "POST" }),
      () => router.refresh(),
    );
  }

  function remove() {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    run(
      () => fetch(`/api/endpoints/${id}`, { method: "DELETE" }),
      () => {
        router.replace("/dashboard/endpoints");
        router.refresh();
      },
    );
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-2">
        <Button variant="secondary" onClick={togglePause} disabled={pending}>
          {isPaused ? "Resume" : "Pause"}
        </Button>
        <Button variant="ghost" onClick={remove} disabled={pending} className="text-coral hover:bg-coral/10">
          Delete
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-coral">
          {error}
        </p>
      )}
    </div>
  );
}
