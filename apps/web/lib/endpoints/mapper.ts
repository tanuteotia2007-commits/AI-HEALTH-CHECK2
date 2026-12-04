import type { EndpointDto, HttpMethodName } from "@observatory/shared";

export interface EndpointRow {
  id: string;
  name: string;
  url: string;
  method: string;
  headerNames: string[];
  body: string | null;
  expectedStatusCodes: number[];
  intervalSeconds: number;
  timeoutMs: number;
  latencyThresholdMs: number;
  consecutiveFailureThreshold: number;
  retryCount: number;
  isEnabled: boolean;
  isPaused: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function toEndpointDto(row: EndpointRow): EndpointDto {
  return {
    ...row,
    method: row.method as HttpMethodName,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
