import { format } from "date-fns";

export const formatMs = (value: number | null | undefined) => (value == null ? "—" : `${Math.round(value)} ms`);
export const formatPercent = (value: number | null | undefined) => (value == null ? "—" : `${value}%`);
export const formatDateTime = (value: Date | string) => format(new Date(value), "dd MMM yyyy, HH:mm");
