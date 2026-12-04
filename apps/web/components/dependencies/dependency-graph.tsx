"use client";

import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

export interface GraphEndpoint {
  id: string;
  name: string;
  currentStatus: string;
}

export interface GraphDependency {
  id: string;
  sourceId: string;
  targetId: string;
  source: { name: string };
  target: { name: string };
}

const STATUS_FILL: Record<string, string> = {
  HEALTHY: "#CFE8DC",
  DEGRADED: "#F6DE8F",
  DOWN: "#F3A693",
  UNKNOWN: "#EFE6D2",
};

const selectClass =
  "h-11 w-full rounded-2xl border border-teal-200 bg-white px-4 text-teal-900 focus:outline-none focus:ring-2 focus:ring-teal-500";

// Relationships are user-defined. Nothing here is discovered automatically.
export function DependencyGraph({
  endpoints,
  dependencies,
}: {
  endpoints: GraphEndpoint[];
  dependencies: GraphDependency[];
}) {
  const router = useRouter();
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const nodes: Node[] = useMemo(
    () =>
      endpoints.map((endpoint, index) => {
        const angle = (2 * Math.PI * index) / Math.max(endpoints.length, 1);
        return {
          id: endpoint.id,
          position: { x: 320 + 230 * Math.cos(angle), y: 200 + 170 * Math.sin(angle) },
          data: { label: endpoint.name },
          style: {
            background: STATUS_FILL[endpoint.currentStatus] ?? STATUS_FILL.UNKNOWN,
            border: "1px solid #9CC7BE",
            borderRadius: 16,
            padding: 10,
            width: 170,
            fontSize: 13,
            color: "#173B3D",
          },
        };
      }),
    [endpoints],
  );

  const edges: Edge[] = useMemo(
    () => dependencies.map((dependency) => ({ id: dependency.id, source: dependency.sourceId, target: dependency.targetId })),
    [dependencies],
  );

  async function addDependency(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/dependencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId, targetId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not create dependency.");
        return;
      }
      setSourceId("");
      setTargetId("");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function removeDependency(id: string) {
    await fetch(`/api/dependencies/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="h-[460px] overflow-hidden rounded-card bg-sand-50 shadow-soft">
        {endpoints.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-teal-700">
            Add endpoints first, then connect them here.
          </p>
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            fitView
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#CFE3DD" gap={20} />
            <Controls showInteractive={false} />
          </ReactFlow>
        )}
      </div>

      <form onSubmit={addDependency} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Caller (source)">
          <select className={selectClass} value={sourceId} onChange={(e) => setSourceId(e.target.value)} required>
            <option value="">Select source</option>
            {endpoints.map((endpoint) => (
              <option key={endpoint.id} value={endpoint.id}>
                {endpoint.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Called endpoint (target)">
          <select className={selectClass} value={targetId} onChange={(e) => setTargetId(e.target.value)} required>
            <option value="">Select target</option>
            {endpoints.map((endpoint) => (
              <option key={endpoint.id} value={endpoint.id}>
                {endpoint.name}
              </option>
            ))}
          </select>
        </Field>
        <Button type="submit" disabled={pending || !sourceId || !targetId}>
          Add dependency
        </Button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      )}

      <ul className="divide-y divide-sand-200 rounded-card bg-sand-50 shadow-soft">
        {dependencies.length === 0 && <li className="p-6 text-sm text-teal-700">No dependencies defined yet.</li>}
        {dependencies.map((dependency) => (
          <li key={dependency.id} className="flex items-center justify-between gap-4 p-4 text-sm">
            <span>
              <span className="font-medium">{dependency.source.name}</span> calls{" "}
              <span className="font-medium">{dependency.target.name}</span>
            </span>
            <Button variant="ghost" onClick={() => removeDependency(dependency.id)}>
              Remove
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
