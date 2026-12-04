import { endpointStatus } from "@/lib/endpoints/rules";

export function StatusBadge(props: { isEnabled: boolean; isPaused: boolean }) {
  const status = endpointStatus(props);
  return (
    <span className={`inline-flex items-center rounded-pill px-3 py-1 text-xs font-medium ${status.tone}`}>
      {status.label}
    </span>
  );
}
