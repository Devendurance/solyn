import { formatUnits } from "viem";

export function shortHash(hash: string, size = 6): string {
  if (hash.length <= size * 2 + 2) return hash;
  return `${hash.slice(0, size + 2)}...${hash.slice(-size)}`;
}

export function iso(value: Date | string | number | null | undefined): string | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function formatToken(value: bigint, decimals: number): string {
  return formatUnits(value, decimals);
}

export function parseBigInt(value: string | number | bigint | null | undefined, fallback = 0n): bigint {
  if (value == null) return fallback;
  try {
    return BigInt(value);
  } catch {
    return fallback;
  }
}

export function secondsToHuman(seconds: number): string {
  if (seconds <= 0) return "0s";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  if (!days && !hours && secs) parts.push(`${secs}s`);
  return parts.join(" ") || "0s";
}
