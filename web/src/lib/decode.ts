import { decodeAbiParameters } from "viem";

export function toDate(seconds: bigint | number | string): Date {
  return new Date(Number(seconds) * 1000);
}

export function serializePayload(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(serializePayload);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = serializePayload(entry);
    }
    return out;
  }
  return value;
}

export function targetRowId(chainId: number, vaultAddress: string, targetId: bigint | string): string {
  return `${chainId}:${vaultAddress.toLowerCase()}:${targetId.toString()}`;
}

export function classifyAdapter(
  adapter: string,
  known: { ensAdapter?: string | null; ensV2Adapter?: string | null; policy?: string | null },
): "ens" | "policy" | "unknown" {
  const lower = adapter.toLowerCase();
  if (known.ensAdapter && lower === known.ensAdapter.toLowerCase()) return "ens";
  if (known.ensV2Adapter && lower === known.ensV2Adapter.toLowerCase()) return "ens";
  if (known.policy && lower === known.policy.toLowerCase()) return "policy";
  return "unknown";
}

export function decodeEnsLabel(data: `0x${string}` | string): string | null {
  if (!data || data === "0x") return null;
  try {
    const [label] = decodeAbiParameters([{ type: "string" }], data as `0x${string}`);
    return label;
  } catch {
    return null;
  }
}

export function targetLabel(kind: "ens" | "policy" | "unknown", targetKey: string, data?: string): string {
  if (kind === "ens") {
    const label = data ? decodeEnsLabel(data) : null;
    return label ? `${label}.eth` : `ENS name ${targetKey.slice(0, 10)}`;
  }
  if (kind === "policy") return `Coverage policy ${targetKey.slice(2, 8)}`;
  return `Target ${targetKey.slice(0, 10)}`;
}

export function eventTargetId(args: Record<string, unknown>): string | null {
  const value = args.targetId ?? args.policyId;
  if (value == null) return null;
  return value.toString();
}

export function lower(value: string): string {
  return value.toLowerCase();
}
