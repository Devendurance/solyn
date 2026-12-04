import type { EventRow, Renewal, Target } from "../db/schema";
import { iso } from "./format";

export function serializeTarget(row: Target) {
  return {
    ...row,
    expiry: iso(row.expiry),
    lastRenewedAt: iso(row.lastRenewedAt),
    lastRenewedExpiry: iso(row.lastRenewedExpiry),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function serializeRenewal(row: Renewal) {
  return {
    ...row,
    cycleExpiry: iso(row.cycleExpiry),
    oldExpiry: iso(row.oldExpiry),
    newExpiry: iso(row.newExpiry),
    createdAt: iso(row.createdAt),
    confirmedAt: iso(row.confirmedAt),
  };
}

export function serializeEvent(row: EventRow) {
  return {
    ...row,
    blockTimestamp: iso(row.blockTimestamp),
    createdAt: iso(row.createdAt),
  };
}
