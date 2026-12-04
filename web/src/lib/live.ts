import { createPublicClient, http } from "viem";

import type { Target } from "../db/schema";
import { ensBaseRegistrarAbi, ensV2RegistryAbi, payerAbi, policyReadAbi, reactiveReadAbi, renewableAbi, vaultReadAbi } from "./abi";
import { lasna, sepolia } from "./chains";
import { addresses } from "./contracts";
import { graceDeadline, deriveTargetStatus, nextCheckAt, type TargetStatus } from "./status";
import { formatToken, parseBigInt } from "./format";

const sepoliaClient = createPublicClient({
  chain: sepolia,
  transport: http(sepolia.rpcUrls.default.http[0]),
});

const lasnaClient = createPublicClient({
  chain: lasna,
  transport: http(lasna.rpcUrls.default.http[0]),
});

export interface LiveTarget {
  owner: string;
  expiry: string | null;
  active: boolean;
  cancelled: boolean;
  ownershipChanged: boolean;
  balance: string;
  balanceFormatted: string;
  assetSymbol: string;
  quoteCost: string | null;
  quoteCostFormatted: string | null;
  targetKey: string;
  adapter: string;
  lastRenewedAt: string | null;
  lastRenewedExpiry: string | null;
  reactiveNextCheck: string | null;
  reactivePending: boolean;
  reactiveFailureCount: number;
  reactiveDebt: string;
  reactiveReserve: string;
  reactiveBalance: string;
  callbackDebt: string;
  callbackReserve: string;
  callbackBalance: string;
  graceDeadline: string | null;
  status: TargetStatus;
  warnings: string[];
}

function decimalsFor(asset: string): number {
  return asset === "eth" ? 18 : 6;
}

function symbolFor(asset: string): string {
  return asset === "eth" ? "ETH" : "USDC";
}

export async function readLiveTarget(target: Target): Promise<LiveTarget> {
  const warnings: string[] = [];
  const targetId = BigInt(target.targetId);
  const assetDecimals = decimalsFor(target.asset);
  const assetSymbol = symbolFor(target.asset);

  let owner = target.owner;
  let expiry = target.expiry;
  let active = target.active;
  let cancelled = target.cancelled;
  let ownershipChanged = false;
  let balance = parseBigInt(target.balance);
  let lastRenewedAt: Date | null = target.lastRenewedAt;
  let lastRenewedExpiry: Date | null = target.lastRenewedExpiry;
  let data: `0x${string}` = "0x";
  let targetKey = target.targetKey;
  let adapter = target.adapter;

  try {
    if (!addresses.sepolia.vault) throw new Error("vault not configured");
    const live = await sepoliaClient.readContract({
      address: addresses.sepolia.vault,
      abi: vaultReadAbi,
      functionName: "targets",
      args: [targetId],
    });
    owner = live[0];
    adapter = live[2];
    targetKey = live[3];
    expiry = new Date(Number(live[5]) * 1000);
    balance = live[11];
    lastRenewedAt = live[12] ? new Date(Number(live[12]) * 1000) : null;
    lastRenewedExpiry = live[13] ? new Date(Number(live[13]) * 1000) : null;
    active = live[14];
    cancelled = live[15];
    data = live[16];
  } catch (error) {
    warnings.push(`vault read failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  let quoteCost: bigint | null = null;
  try {
    const quote = await sepoliaClient.readContract({
      address: adapter as `0x${string}`,
      abi: renewableAbi,
      functionName: "quote",
      args: [targetKey as `0x${string}`, BigInt(target.renewalDuration), data],
    });
    quoteCost = quote[1];
  } catch (error) {
    warnings.push(`quote read failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  let reactiveNextCheck: Date | null = null;
  let reactivePending = false;
  let reactiveFailureCount = 0;
  let reactiveDebt = 0n;
  let reactiveReserve = 0n;
  let reactiveBalance = 0n;

  try {
    if (!addresses.lasna.reactive) throw new Error("reactive not configured");
    const reactive = addresses.lasna.reactive;
    const [nextCheck, pending, failures, debt, reserves, balance] = await Promise.all([
      lasnaClient.readContract({
        address: reactive,
        abi: reactiveReadAbi,
        functionName: "targetNextCheck",
        args: [targetId],
      }),
      lasnaClient.readContract({
        address: reactive,
        abi: reactiveReadAbi,
        functionName: "targetPending",
        args: [targetId],
      }),
      lasnaClient.readContract({
        address: reactive,
        abi: reactiveReadAbi,
        functionName: "targetFailureCount",
        args: [targetId],
      }),
      lasnaClient.readContract({
        address: addresses.lasna.system,
        abi: payerAbi,
        functionName: "debt",
        args: [reactive],
      }),
      lasnaClient.readContract({
        address: addresses.lasna.system,
        abi: payerAbi,
        functionName: "reserves",
        args: [reactive],
      }),
      lasnaClient.getBalance({ address: reactive }),
    ]);
    reactiveNextCheck = new Date(Number(nextCheck) * 1000);
    reactivePending = pending;
    reactiveFailureCount = Number(failures);
    reactiveDebt = debt;
    reactiveReserve = reserves;
    reactiveBalance = balance;
  } catch (error) {
    warnings.push(`reactive read failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  let callbackDebt = 0n;
  let callbackReserve = 0n;
  let callbackBalance = 0n;
  try {
    if (!addresses.sepolia.vault) throw new Error("vault not configured");
    const vault = addresses.sepolia.vault;
    const [debt, reserves, balance] = await Promise.all([
      sepoliaClient.readContract({
        address: addresses.sepolia.callbackProxy,
        abi: payerAbi,
        functionName: "debt",
        args: [vault],
      }),
      sepoliaClient.readContract({
        address: addresses.sepolia.callbackProxy,
        abi: payerAbi,
        functionName: "reserves",
        args: [vault],
      }),
      sepoliaClient.getBalance({ address: vault }),
    ]);
    callbackDebt = debt;
    callbackReserve = reserves;
    callbackBalance = balance;
  } catch (error) {
    warnings.push(`callback fee read failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  if (target.kind === "policy" && addresses.sepolia.policy) {
    try {
      const [status, premium, term, grace] = await Promise.all([
        sepoliaClient.readContract({
          address: addresses.sepolia.policy,
          abi: policyReadAbi,
          functionName: "status",
          args: [targetKey as `0x${string}`],
        }),
        sepoliaClient.readContract({
          address: addresses.sepolia.policy,
          abi: policyReadAbi,
          functionName: "PREMIUM",
        }),
        sepoliaClient.readContract({
          address: addresses.sepolia.policy,
          abi: policyReadAbi,
          functionName: "TERM",
        }),
        sepoliaClient.readContract({
          address: addresses.sepolia.policy,
          abi: policyReadAbi,
          functionName: "GRACE_PERIOD",
        }),
      ]);
      if (Number(status) === 3) warnings.push("policy not found on chain");
      if (premium > 0n) quoteCost = premium;
      if (term > 0n && target.renewalDuration !== Number(term)) {
        warnings.push("configured renewal duration differs from policy term");
      }
      if (grace > 0n && target.gracePeriod > Number(grace)) {
        warnings.push("configured grace period exceeds policy grace period");
      }
    } catch (error) {
      warnings.push(`policy read failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  if (target.kind === "ens") {
    try {
      if (addresses.sepolia.ensV2Adapter && adapter.toLowerCase() === addresses.sepolia.ensV2Adapter.toLowerCase()) {
        const [onChainExpiry, onChainOwner] = await Promise.all([
          sepoliaClient.readContract({
            address: addresses.sepolia.ensV2Registry,
            abi: ensV2RegistryAbi,
            functionName: "getExpiry",
            args: [BigInt(targetKey)],
          }),
          sepoliaClient.readContract({
            address: addresses.sepolia.ensV2Registry,
            abi: ensV2RegistryAbi,
            functionName: "getOwner",
            args: [BigInt(targetKey)],
          }),
        ]);
        expiry = new Date(Number(onChainExpiry) * 1000);
        if (onChainOwner.toLowerCase() !== owner.toLowerCase()) {
          ownershipChanged = true;
          warnings.push("on-chain owner differs from configured owner");
        }
      } else {
        const [onChainExpiry, onChainOwner] = await Promise.all([
          sepoliaClient.readContract({
            address: addresses.sepolia.ensBaseRegistrar,
            abi: ensBaseRegistrarAbi,
            functionName: "nameExpires",
            args: [BigInt(targetKey)],
          }),
          sepoliaClient.readContract({
            address: addresses.sepolia.ensBaseRegistrar,
            abi: ensBaseRegistrarAbi,
            functionName: "ownerOf",
            args: [BigInt(targetKey)],
          }),
        ]);
        expiry = new Date(Number(onChainExpiry) * 1000);
        if (onChainOwner.toLowerCase() !== owner.toLowerCase()) {
          warnings.push("on-chain owner differs from configured owner");
        }
      }
    } catch (error) {
      warnings.push(`ENS read failed: ${error instanceof Error ? error.message : "unknown error"}`);
    }
  }

  const status = deriveTargetStatus({
    active,
    cancelled,
    ownershipChanged,
    expiry,
    gracePeriodSeconds: target.gracePeriod,
    renewalWindowSeconds: target.renewalWindow,
    minRenewalIntervalSeconds: target.minRenewalInterval,
    lastRenewedAt,
    balance,
    quoteCost,
    reactiveDebt,
    callbackDebt,
    pending: reactivePending,
    failureCount: reactiveFailureCount,
  });

  const computedNextCheck = nextCheckAt({
    expiry,
    renewalWindowSeconds: target.renewalWindow,
    minRenewalIntervalSeconds: target.minRenewalInterval,
    lastRenewedAt,
  });

  return {
    owner,
    expiry: expiry.toISOString(),
    active,
    cancelled,
    ownershipChanged,
    balance: balance.toString(),
    balanceFormatted: formatToken(balance, assetDecimals),
    assetSymbol,
    quoteCost: quoteCost?.toString() ?? null,
    quoteCostFormatted: quoteCost != null ? formatToken(quoteCost, assetDecimals) : null,
    targetKey,
    adapter,
    lastRenewedAt: lastRenewedAt?.toISOString() ?? null,
    lastRenewedExpiry: lastRenewedExpiry?.toISOString() ?? null,
    reactiveNextCheck: (reactiveNextCheck ?? computedNextCheck).toISOString(),
    reactivePending,
    reactiveFailureCount,
    reactiveDebt: reactiveDebt.toString(),
    reactiveReserve: reactiveReserve.toString(),
    reactiveBalance: reactiveBalance.toString(),
    callbackDebt: callbackDebt.toString(),
    callbackReserve: callbackReserve.toString(),
    callbackBalance: callbackBalance.toString(),
    graceDeadline: graceDeadline(expiry, target.gracePeriod).toISOString(),
    status,
    warnings,
  };
}
