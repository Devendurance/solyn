export type TargetStatus =
  | "active"
  | "due"
  | "renewing"
  | "renewed"
  | "at_risk"
  | "grace"
  | "retrying"
  | "recovered"
  | "lapsed"
  | "paused"
  | "cancelled"
  | "ownership_changed"
  | "unsupported";

export interface TargetHealthInput {
  active: boolean;
  cancelled: boolean;
  ownershipChanged?: boolean;
  expiry: Date;
  gracePeriodSeconds: number;
  renewalWindowSeconds: number;
  minRenewalIntervalSeconds: number;
  lastRenewedAt?: Date | null;
  balance: bigint;
  quoteCost?: bigint | null;
  reactiveDebt: bigint;
  callbackDebt: bigint;
  pending: boolean;
  failureCount: number;
  now?: Date;
}

const SECOND = 1000;

export function graceDeadline(expiry: Date, gracePeriodSeconds: number): Date {
  return new Date(expiry.getTime() + gracePeriodSeconds * SECOND);
}

export function nextCheckAt(input: {
  expiry: Date;
  renewalWindowSeconds: number;
  minRenewalIntervalSeconds: number;
  lastRenewedAt?: Date | null;
  now?: Date;
}): Date {
  const now = input.now ?? new Date();
  const windowStart = new Date(input.expiry.getTime() - input.renewalWindowSeconds * SECOND);
  let next = windowStart.getTime() > now.getTime() ? windowStart : now;

  if (input.lastRenewedAt) {
    const minNext = new Date(input.lastRenewedAt.getTime() + input.minRenewalIntervalSeconds * SECOND);
    if (minNext.getTime() > next.getTime()) next = minNext;
  }

  return next;
}

export function deriveTargetStatus(input: TargetHealthInput): TargetStatus {
  const now = input.now ?? new Date();

  if (input.cancelled) return "cancelled";
  if (input.ownershipChanged) return "ownership_changed";
  if (!input.active) return "paused";

  const deadline = graceDeadline(input.expiry, input.gracePeriodSeconds);
  if (now.getTime() > deadline.getTime()) return "lapsed";
  if (now.getTime() > input.expiry.getTime()) return "grace";
  if (input.reactiveDebt > 0n || input.callbackDebt > 0n) return "at_risk";
  if (input.pending) return "renewing";
  if (input.quoteCost != null && input.balance < input.quoteCost) return "at_risk";
  if (input.failureCount > 0) return "retrying";

  const windowStart = input.expiry.getTime() - input.renewalWindowSeconds * SECOND;
  if (now.getTime() >= windowStart) return "due";
  if (input.lastRenewedAt && now.getTime() - input.lastRenewedAt.getTime() < 3_600_000) {
    return "renewed";
  }

  return "active";
}

export function statusLabel(status: TargetStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "due":
      return "Renewal due";
    case "renewing":
      return "Renewing";
    case "renewed":
      return "Renewed";
    case "at_risk":
      return "At risk";
    case "grace":
      return "In grace";
    case "retrying":
      return "Retrying";
    case "recovered":
      return "Recovered";
    case "lapsed":
      return "Lapsed";
    case "paused":
      return "Paused";
    case "cancelled":
      return "Cancelled";
    case "ownership_changed":
      return "Ownership changed";
    case "unsupported":
      return "Unsupported";
  }
}

export function statusTone(status: TargetStatus): "ok" | "warn" | "danger" | "muted" {
  switch (status) {
    case "active":
    case "renewed":
    case "recovered":
      return "ok";
    case "due":
    case "renewing":
    case "retrying":
    case "grace":
      return "warn";
    case "at_risk":
    case "lapsed":
    case "ownership_changed":
      return "danger";
    case "paused":
    case "cancelled":
    case "unsupported":
      return "muted";
  }
}

export function isTerminal(status: TargetStatus): boolean {
  return status === "cancelled" || status === "lapsed" || status === "ownership_changed";
}
