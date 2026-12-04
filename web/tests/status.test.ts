import { describe, expect, it } from "vitest";

import { deriveTargetStatus, graceDeadline, nextCheckAt } from "../src/lib/status";

const now = new Date("2026-12-04T12:00:00.000Z");
const later = new Date("2026-12-04T13:00:00.000Z");

const base = {
  active: true,
  cancelled: false,
  expiry: later,
  gracePeriodSeconds: 3600,
  renewalWindowSeconds: 86400,
  minRenewalIntervalSeconds: 82800,
  lastRenewedAt: null,
  balance: 100n,
  quoteCost: 10n,
  reactiveDebt: 0n,
  callbackDebt: 0n,
  pending: false,
  failureCount: 0,
  now,
};

describe("deriveTargetStatus", () => {
  it("returns active when outside the renewal window", () => {
    expect(deriveTargetStatus({ ...base, expiry: new Date("2026-12-20T12:00:00.000Z") })).toBe("active");
  });

  it("returns due inside the renewal window", () => {
    expect(deriveTargetStatus({ ...base, renewalWindowSeconds: 86400 * 30 })).toBe("due");
  });

  it("returns at_risk when the balance is below the quote", () => {
    expect(deriveTargetStatus({ ...base, balance: 5n })).toBe("at_risk");
  });

  it("returns at_risk when reactive fees are in debt", () => {
    expect(deriveTargetStatus({ ...base, reactiveDebt: 1n })).toBe("at_risk");
  });

  it("returns grace after expiry but inside grace", () => {
    expect(deriveTargetStatus({ ...base, expiry: new Date("2026-12-04T11:30:00.000Z") })).toBe("grace");
  });

  it("returns lapsed after grace", () => {
    expect(deriveTargetStatus({ ...base, expiry: new Date("2026-12-04T10:00:00.000Z") })).toBe("lapsed");
  });

  it("returns renewed right after a successful renewal", () => {
    expect(
      deriveTargetStatus({
        ...base,
        lastRenewedAt: new Date(now.getTime() - 10 * 60 * 1000),
        expiry: new Date(now.getTime() + 300 * 24 * 60 * 60 * 1000),
      }),
    ).toBe("renewed");
  });

  it("returns ownership_changed when the live owner differs", () => {
    expect(deriveTargetStatus({ ...base, ownershipChanged: true })).toBe("ownership_changed");
  });

  it("returns paused and cancelled", () => {
    expect(deriveTargetStatus({ ...base, active: false })).toBe("paused");
    expect(deriveTargetStatus({ ...base, cancelled: true })).toBe("cancelled");
  });

  it("returns renewing when a callback is pending", () => {
    expect(deriveTargetStatus({ ...base, pending: true })).toBe("renewing");
  });

  it("returns retrying after a failure", () => {
    expect(deriveTargetStatus({ ...base, failureCount: 1 })).toBe("retrying");
  });
});

describe("time helpers", () => {
  it("computes the grace deadline", () => {
    expect(graceDeadline(later, 3600).toISOString()).toBe("2026-12-04T14:00:00.000Z");
  });

  it("respects the minimum renewal interval", () => {
    const next = nextCheckAt({
      expiry: later,
      renewalWindowSeconds: 86400,
      minRenewalIntervalSeconds: 82800,
      lastRenewedAt: now,
      now,
    });
    expect(next.toISOString()).toBe("2026-12-05T11:00:00.000Z");
  });
});
