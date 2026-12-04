import { describe, expect, it } from "vitest";
import { encodeAbiParameters } from "viem";

import { decodeEnsLabel, serializePayload, targetRowId, toDate } from "../src/lib/decode";

describe("decode helpers", () => {
  it("builds a stable target row id", () => {
    expect(targetRowId(11155111, "0xABCDEF0000000000000000000000000000000000", 7n)).toBe(
      "11155111:0xabcdef0000000000000000000000000000000000:7",
    );
  });

  it("converts seconds to a date", () => {
    expect(toDate(1_700_000_000).toISOString()).toBe("2023-11-14T22:13:20.000Z");
  });

  it("serializes nested bigints", () => {
    expect(serializePayload({ a: 1n, b: [2n, { c: 3n }] })).toEqual({ a: "1", b: ["2", { c: "3" }] });
  });

  it("decodes an ENS label from the vault data field", () => {
    const encoded = encodeAbiParameters([{ type: "string" }], ["solyn-demo"]);
    expect(decodeEnsLabel(encoded)).toBe("solyn-demo");
  });
});
