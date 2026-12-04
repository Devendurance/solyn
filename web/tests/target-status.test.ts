import { describe, expect, it } from "vitest";

import { formatAmount, formatDate, statusFor } from "../src/lib/target-status";

const base = {
  active: true,
  cancelled: false,
  expiry: "2027-02-26T11:43:48.000Z",
  gracePeriod: 28 * 86400,
  renewalWindow: 60 * 86400,
};

describe("target status", () => {
  it("shows active before the renewal window", () => {
    expect(statusFor(base, new Date("2026-12-04T12:00:00.000Z").getTime()).label).toBe("Active");
  });

  it("shows renewal due inside the window", () => {
    expect(statusFor(base, new Date("2027-01-10T12:00:00.000Z").getTime()).label).toBe("Renewal due");
  });

  it("shows grace after expiry", () => {
    expect(statusFor(base, new Date("2027-03-01T12:00:00.000Z").getTime()).label).toBe("In grace");
  });

  it("shows lapsed after grace", () => {
    expect(statusFor(base, new Date("2027-04-01T12:00:00.000Z").getTime()).label).toBe("Lapsed");
  });

  it("does not call a paused target active", () => {
    expect(statusFor({ ...base, active: false }, new Date("2026-12-04T12:00:00.000Z").getTime()).label).toBe(
      "Paused",
    );
  });

  it("does not call a cancelled target active", () => {
    expect(
      statusFor({ ...base, cancelled: true }, new Date("2026-12-04T12:00:00.000Z").getTime()).label,
    ).toBe("Cancelled");
  });

  it("formats a six decimal token amount", () => {
    expect(formatAmount("4386299")).toBe("4.3863");
    expect(formatAmount("0")).toBe("0");
  });

  it("formats a date without inventing a value", () => {
    expect(formatDate("2027-02-26T11:43:48.000Z")).toBe("26 Feb 2027");
    expect(formatDate(null)).toBe("Not recorded");
  });
});
