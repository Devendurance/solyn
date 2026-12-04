import type { ApiTarget } from "@/lib/api-types";

export function formatDate(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatAmount(value: string, decimals = 6) {
  const numeric = Number(value) / 10 ** decimals;
  if (!Number.isFinite(numeric)) return "0";
  if (numeric === 0) return "0";
  if (numeric < 0.01) return numeric.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return numeric.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function statusFor(
  target: Pick<ApiTarget, "cancelled" | "active" | "expiry" | "gracePeriod" | "renewalWindow">,
  now = Date.now(),
): { label: string; tone: string } {
  if (target.cancelled) return { label: "Cancelled", tone: "chip-muted" };
  if (!target.active) return { label: "Paused", tone: "chip-muted" };
  const expiry = new Date(target.expiry).getTime();
  const grace = target.gracePeriod * 1000;
  if (now > expiry + grace) return { label: "Lapsed", tone: "chip-danger" };
  if (now > expiry) return { label: "In grace", tone: "chip-warn" };
  if (now >= expiry - target.renewalWindow * 1000) return { label: "Renewal due", tone: "chip-warn" };
  return { label: "Active", tone: "chip-ok" };
}
