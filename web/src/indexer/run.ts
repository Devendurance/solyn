import { and, desc, eq, lte } from "drizzle-orm";
import { createPublicClient, http, parseEventLogs, zeroAddress } from "viem";

import type { SolynDatabase } from "../db/client";
import { getDb } from "../db/client";
import { events, indexerState, renewals, targets } from "../db/schema";
import { policyReadAbi, vaultReadAbi } from "../lib/abi";
import { lasna, sepolia } from "../lib/chains";
import { addresses } from "../lib/contracts";
import { classifyAdapter, eventTargetId, lower, serializePayload, targetLabel, targetRowId, toDate } from "../lib/decode";
import { parseBigInt } from "../lib/format";
import { indexedContracts, type IndexedContract } from "./config";

const CHUNK_SIZE = 2_000n;

interface DecodedEvent {
  eventName: string;
  args: Record<string, unknown>;
  transactionHash: `0x${string}`;
  logIndex: number;
  blockNumber: bigint;
  address: `0x${string}`;
}

export interface IndexerRunSummary {
  contract: string;
  chainId: number;
  fromBlock: number;
  toBlock: number;
  events: number;
  projected: number;
  skipped: number;
}

function clientFor(chainName: "sepolia" | "lasna") {
  const chain = chainName === "sepolia" ? sepolia : lasna;
  return createPublicClient({ chain, transport: http(chain.rpcUrls.default.http[0]) });
}

function asBigInt(value: unknown): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") return BigInt(value);
  if (typeof value === "string") return BigInt(value);
  return 0n;
}

function asString(value: unknown): string {
  return value == null ? "" : String(value);
}

function asAddress(value: unknown): string {
  return typeof value === "string" ? lower(value) : "";
}

function arg(event: DecodedEvent, key: string): unknown {
  return event.args[key];
}

export async function runIndexer(limitContracts?: string[]): Promise<IndexerRunSummary[]> {
  const db = getDb();
  const summaries: IndexerRunSummary[] = [];

  for (const contract of indexedContracts()) {
    if (limitContracts && !limitContracts.includes(contract.key)) continue;
    summaries.push(await indexContract(db, contract));
  }

  return summaries;
}

async function indexContract(db: SolynDatabase, contract: IndexedContract): Promise<IndexerRunSummary> {
  const client = clientFor(contract.chainName);
  const head = await client.getBlockNumber();
  const latest = head > 10n ? head - 10n : head;
  const state = await db
    .select()
    .from(indexerState)
    .where(and(eq(indexerState.chainId, contract.chainId), eq(indexerState.contractAddress, contract.address)))
    .limit(1);

  const start = state[0] ? state[0].lastBlock + 1 : contract.fromBlock;
  if (start > Number(latest)) {
    return {
      contract: contract.key,
      chainId: contract.chainId,
      fromBlock: start,
      toBlock: Number(latest),
      events: 0,
      projected: 0,
      skipped: 0,
    };
  }

  let cursor = BigInt(start);
  let eventCount = 0;
  let projected = 0;
  let skipped = 0;
  const blockTimestampCache = new Map<number, Date>();

  while (cursor <= latest) {
    const toBlock = cursor + CHUNK_SIZE - 1n > latest ? latest : cursor + CHUNK_SIZE - 1n;

    const rawLogs = await client.getLogs({
      address: contract.address,
      fromBlock: cursor,
      toBlock,
    });

    const parsed = parseEventLogs({
      abi: contract.events,
      logs: rawLogs,
    }) as unknown as DecodedEvent[];

    parsed.sort((a, b) => Number(a.blockNumber - b.blockNumber) || a.logIndex - b.logIndex);

    for (const event of parsed) {
      eventCount++;
      const blockNumber = Number(event.blockNumber);
      let blockTimestamp = blockTimestampCache.get(blockNumber);
      if (!blockTimestamp) {
        const block = await client.getBlock({ blockNumber: event.blockNumber });
        blockTimestamp = new Date(Number(block.timestamp) * 1000);
        blockTimestampCache.set(blockNumber, blockTimestamp);
      }

      const targetOnChainId = eventTargetId(event.args);
      const targetRowChainId = contract.key === "reactive" ? sepolia.id : contract.chainId;
      const targetRowAddress = contract.key === "reactive" ? addresses.sepolia.vault : contract.address;
      const rowId = targetOnChainId && targetRowAddress
        ? targetRowId(targetRowChainId, targetRowAddress, targetOnChainId)
        : null;

      const inserted = await db
        .insert(events)
        .values({
          chainId: contract.chainId,
          txHash: event.transactionHash,
          logIndex: event.logIndex,
          blockNumber,
          blockTimestamp,
          contractAddress: contract.address,
          eventName: event.eventName,
          targetId: rowId,
          payload: serializePayload(event.args) as Record<string, unknown>,
          processed: false,
        })
        .onConflictDoNothing()
        .returning({ id: events.id, processed: events.processed });

      const row = inserted[0];
      if (!row) {
        skipped++;
        continue;
      }

      await projectEvent(db, contract, event, rowId, blockTimestamp);
      await db.update(events).set({ processed: true }).where(eq(events.id, row.id));
      projected++;
    }

    await db
      .insert(indexerState)
      .values({
        chainId: contract.chainId,
        contractAddress: contract.address,
        lastBlock: Number(toBlock),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [indexerState.chainId, indexerState.contractAddress],
        set: { lastBlock: Number(toBlock), updatedAt: new Date() },
      });

    cursor = toBlock + 1n;
  }

  return {
    contract: contract.key,
    chainId: contract.chainId,
    fromBlock: start,
    toBlock: Number(latest),
    events: eventCount,
    projected,
    skipped,
  };
}

async function projectEvent(
  db: SolynDatabase,
  contract: IndexedContract,
  event: DecodedEvent,
  rowId: string | null,
  blockTimestamp: Date,
): Promise<void> {
  if (contract.key === "policy") return;

  if (contract.key === "vault") {
    await projectVaultEvent(db, event, rowId, blockTimestamp);
    return;
  }

  if (contract.key === "reactive") {
    await projectReactiveEvent(db, event, rowId, blockTimestamp);
  }
}

async function projectVaultEvent(
  db: SolynDatabase,
  event: DecodedEvent,
  rowId: string | null,
  blockTimestamp: Date,
): Promise<void> {
  if (!rowId) return;

  switch (event.eventName) {
    case "TargetAdded": {
      const onChainTargetId = asBigInt(arg(event, "targetId"));
      const adapter = asAddress(arg(event, "adapter"));
      const targetKey = asString(arg(event, "targetKey"));
      const kind = classifyAdapter(adapter, {
        ensAdapter: addresses.sepolia.ensAdapter,
        ensV2Adapter: addresses.sepolia.ensV2Adapter,
        policy: addresses.sepolia.policy,
      });
      const live = await readVaultTarget(onChainTargetId);
      const label = live
        ? targetLabel(kind, targetKey, live.data)
        : targetLabel(kind, targetKey);

      const row = {
        id: rowId,
        chainId: event.address === addresses.sepolia.vault ? sepolia.id : sepolia.id,
        vaultAddress: lower(event.address),
        targetId: onChainTargetId.toString(),
        owner: asAddress(arg(event, "owner")),
        guardian: asAddress(arg(event, "guardian")) === zeroAddress ? null : asAddress(arg(event, "guardian")),
        adapter,
        targetKey,
        kind,
        label,
        asset: asAddress(arg(event, "asset")) === zeroAddress ? "eth" : asAddress(arg(event, "asset")),
        expiry: toDate(asBigInt(arg(event, "expiry"))),
        renewalWindow: Number(asBigInt(arg(event, "renewalWindow"))),
        renewalDuration: Number(asBigInt(arg(event, "renewalDuration"))),
        minRenewalInterval: Number(asBigInt(arg(event, "minRenewalInterval"))),
        gracePeriod: Number(asBigInt(arg(event, "gracePeriod"))),
        maxCost: asBigInt(arg(event, "maxCost")).toString(),
        balance: "0",
        status: "active",
        active: true,
        cancelled: false,
        createdTxHash: event.transactionHash,
        createdBlock: Number(event.blockNumber),
        updatedBlock: Number(event.blockNumber),
        createdAt: blockTimestamp,
        updatedAt: blockTimestamp,
      };

      await db
        .insert(targets)
        .values(row)
        .onConflictDoUpdate({
          target: targets.id,
          set: {
            owner: row.owner,
            guardian: row.guardian,
            adapter: row.adapter,
            targetKey: row.targetKey,
            kind: row.kind,
            label: row.label,
            asset: row.asset,
            expiry: row.expiry,
            renewalWindow: row.renewalWindow,
            renewalDuration: row.renewalDuration,
            minRenewalInterval: row.minRenewalInterval,
            gracePeriod: row.gracePeriod,
            maxCost: row.maxCost,
            updatedBlock: row.updatedBlock,
            updatedAt: row.updatedAt,
          },
        });
      break;
    }

    case "GuardianSet": {
      await db
        .update(targets)
        .set({ guardian: asAddress(arg(event, "guardian")) === zeroAddress ? null : asAddress(arg(event, "guardian")), updatedAt: blockTimestamp })
        .where(eq(targets.id, rowId));
      break;
    }

    case "TargetUpdated": {
      await db
        .update(targets)
        .set({
          renewalWindow: Number(asBigInt(arg(event, "renewalWindow"))),
          renewalDuration: Number(asBigInt(arg(event, "renewalDuration"))),
          minRenewalInterval: Number(asBigInt(arg(event, "minRenewalInterval"))),
          gracePeriod: Number(asBigInt(arg(event, "gracePeriod"))),
          maxCost: asBigInt(arg(event, "maxCost")).toString(),
          updatedAt: blockTimestamp,
        })
        .where(eq(targets.id, rowId));
      break;
    }

    case "TargetPaused": {
      await db.update(targets).set({ active: false, status: "paused", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }

    case "TargetResumed": {
      await db.update(targets).set({ active: true, status: "active", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }

    case "TargetCancelled": {
      await db
        .update(targets)
        .set({ active: false, cancelled: true, status: "cancelled", updatedAt: blockTimestamp })
        .where(eq(targets.id, rowId));
      break;
    }

    case "Deposited": {
      await addBalance(db, rowId, asBigInt(arg(event, "amount")), blockTimestamp);
      break;
    }

    case "Withdrawn": {
      await addBalance(db, rowId, -asBigInt(arg(event, "amount")), blockTimestamp);
      break;
    }

    case "Renewed": {
      const oldExpiry = toDate(asBigInt(arg(event, "oldExpiry")));
      const newExpiry = toDate(asBigInt(arg(event, "newExpiry")));
      const cost = asBigInt(arg(event, "cost"));
      await db
        .update(targets)
        .set({
          expiry: newExpiry,
          lastRenewedAt: blockTimestamp,
          lastRenewedExpiry: newExpiry,
          status: "renewed",
          active: true,
          updatedAt: blockTimestamp,
        })
        .where(eq(targets.id, rowId));
      await addBalance(db, rowId, -cost, blockTimestamp);
      const request = await latestCheckRequest(db, rowId, blockTimestamp);
      await recordRenewal(db, {
        targetId: rowId,
        cycleExpiry: oldExpiry,
        status: "confirmed",
        amount: cost.toString(),
        reactiveTxHash: request?.txHash,
        reactiveBlock: request?.blockNumber,
        callbackTxHash: event.transactionHash,
        callbackBlock: Number(event.blockNumber),
        oldExpiry,
        newExpiry,
        createdAt: request?.blockTimestamp ?? blockTimestamp,
        confirmedAt: blockTimestamp,
      });
      break;
    }

    case "RenewalFailed": {
      const reason = asString(arg(event, "reason"));
      await db.update(targets).set({ status: reason === "insufficient_balance" ? "at_risk" : "retrying", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      const request = await latestCheckRequest(db, rowId, blockTimestamp);
      await recordRenewal(db, {
        targetId: rowId,
        status: "failed",
        reason,
        amount: asBigInt(arg(event, "cost")).toString(),
        reactiveTxHash: request?.txHash,
        reactiveBlock: request?.blockNumber,
        callbackTxHash: event.transactionHash,
        callbackBlock: Number(event.blockNumber),
        createdAt: request?.blockTimestamp ?? blockTimestamp,
        confirmedAt: blockTimestamp,
      });
      break;
    }

    case "NotDue":
    case "TargetSynced": {
      const expiry = event.eventName === "NotDue" ? asBigInt(arg(event, "expiry")) : asBigInt(arg(event, "newExpiry"));
      await db.update(targets).set({ expiry: toDate(expiry), updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      if (event.eventName === "NotDue") {
        await recordSkipped(db, rowId, event.transactionHash, Number(event.blockNumber), blockTimestamp);
      }
      break;
    }

    case "Lapsed": {
      await db.update(targets).set({ active: false, status: "lapsed", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }

    case "OwnershipChanged": {
      await db
        .update(targets)
        .set({ active: false, status: "ownership_changed", updatedAt: blockTimestamp })
        .where(eq(targets.id, rowId));
      break;
    }
  }
}

async function projectReactiveEvent(
  db: SolynDatabase,
  event: DecodedEvent,
  rowId: string | null,
  blockTimestamp: Date,
): Promise<void> {
  if (!rowId) return;

  switch (event.eventName) {
    case "CheckRequested": {
      const target = await db.select().from(targets).where(eq(targets.id, rowId)).limit(1);
      const row = target[0];
      if (!row) return;
      await db.insert(renewals).values({
        targetId: rowId,
        cycleExpiry: row.expiry,
        status: "requested",
        originTxHash: row.createdTxHash,
        reactiveTxHash: event.transactionHash,
        reactiveBlock: Number(event.blockNumber),
        createdAt: blockTimestamp,
      });
      break;
    }

    case "RenewalConfirmed": {
      await db
        .update(targets)
        .set({ expiry: toDate(asBigInt(arg(event, "newExpiry"))), status: "renewed", active: true, updatedAt: blockTimestamp })
        .where(eq(targets.id, rowId));
      break;
    }

    case "RetryScheduled":
    case "CheckTimedOut": {
      await db.update(targets).set({ status: "retrying", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }

    case "TargetLapsed": {
      await db.update(targets).set({ active: false, status: "lapsed", updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }

    case "StateUpdated": {
      await db.update(targets).set({ expiry: toDate(asBigInt(arg(event, "expiry"))), updatedAt: blockTimestamp }).where(eq(targets.id, rowId));
      break;
    }
  }
}

async function latestCheckRequest(
  db: SolynDatabase,
  targetId: string,
  before: Date,
): Promise<{ txHash: string; blockNumber: number; blockTimestamp: Date | null } | null> {
  if (!addresses.lasna.reactive) return null;
  const rows = await db
    .select({ txHash: events.txHash, blockNumber: events.blockNumber, blockTimestamp: events.blockTimestamp })
    .from(events)
    .where(
      and(
        eq(events.chainId, lasna.id),
        eq(events.contractAddress, addresses.lasna.reactive),
        eq(events.eventName, "CheckRequested"),
        eq(events.targetId, targetId),
        lte(events.blockTimestamp, before),
      ),
    )
    .orderBy(desc(events.blockTimestamp))
    .limit(1);
  return rows[0] ?? null;
}

async function recordSkipped(
  db: SolynDatabase,
  targetId: string,
  callbackTxHash: string,
  callbackBlock: number,
  at: Date,
): Promise<void> {
  const pending = await db
    .select()
    .from(renewals)
    .where(and(eq(renewals.targetId, targetId), eq(renewals.status, "requested"), lte(renewals.createdAt, at)))
    .orderBy(desc(renewals.createdAt))
    .limit(1);
  const existing = pending[0];
  if (!existing) return;
  await db
    .update(renewals)
    .set({
      status: "not_due",
      reason: "not_due",
      callbackTxHash,
      callbackBlock,
      confirmedAt: at,
    })
    .where(eq(renewals.id, existing.id));
}

async function recordRenewal(
  db: SolynDatabase,
  input: {
    targetId: string;
    cycleExpiry?: Date;
    status: "confirmed" | "failed";
    reason?: string;
    amount?: string;
    reactiveTxHash?: string;
    reactiveBlock?: number;
    callbackTxHash: string;
    callbackBlock: number;
    oldExpiry?: Date;
    newExpiry?: Date;
    createdAt?: Date;
    confirmedAt: Date;
  },
): Promise<void> {
  const pending = await db
    .select()
    .from(renewals)
    .where(and(eq(renewals.targetId, input.targetId), eq(renewals.status, "requested"), lte(renewals.createdAt, input.confirmedAt)))
    .orderBy(desc(renewals.createdAt))
    .limit(1);

  const existing = pending[0];
  if (existing) {
    await db
      .update(renewals)
      .set({
        status: input.status,
        reason: input.reason ?? null,
        amount: input.amount ?? null,
        reactiveTxHash: existing.reactiveTxHash ?? input.reactiveTxHash ?? null,
        reactiveBlock: existing.reactiveBlock ?? input.reactiveBlock ?? null,
        callbackTxHash: input.callbackTxHash,
        callbackBlock: input.callbackBlock,
        oldExpiry: input.oldExpiry ?? null,
        newExpiry: input.newExpiry ?? null,
        confirmedAt: input.confirmedAt,
      })
      .where(eq(renewals.id, existing.id));
    return;
  }

  await db
    .insert(renewals)
    .values({
      targetId: input.targetId,
      cycleExpiry: input.cycleExpiry ?? null,
      status: input.status,
      reason: input.reason ?? null,
      amount: input.amount ?? null,
      reactiveTxHash: input.reactiveTxHash ?? null,
      reactiveBlock: input.reactiveBlock ?? null,
      callbackTxHash: input.callbackTxHash,
      callbackBlock: input.callbackBlock,
      oldExpiry: input.oldExpiry ?? null,
      newExpiry: input.newExpiry ?? null,
      createdAt: input.createdAt ?? new Date(),
      confirmedAt: input.confirmedAt,
    })
    .onConflictDoNothing();
}

async function addBalance(db: SolynDatabase, targetId: string, delta: bigint, updatedAt: Date): Promise<void> {
  const row = await db.select({ balance: targets.balance }).from(targets).where(eq(targets.id, targetId)).limit(1);
  if (!row[0]) return;
  const next = parseBigInt(row[0].balance) + delta;
  await db
    .update(targets)
    .set({ balance: (next < 0n ? 0n : next).toString(), updatedAt })
    .where(eq(targets.id, targetId));
}

interface LiveVaultTarget {
  data: string;
  balance: bigint;
}

async function readVaultTarget(targetId: bigint): Promise<LiveVaultTarget | null> {
  if (!addresses.sepolia.vault) return null;
  try {
    const client = clientFor("sepolia");
    const result = await client.readContract({
      address: addresses.sepolia.vault,
      abi: vaultReadAbi,
      functionName: "targets",
      args: [targetId],
    });
    return {
      data: result[16],
      balance: result[11],
    };
  } catch {
    return null;
  }
}

export async function readPolicyTerm(): Promise<bigint | null> {
  if (!addresses.sepolia.policy) return null;
  try {
    const client = clientFor("sepolia");
    return await client.readContract({
      address: addresses.sepolia.policy,
      abi: policyReadAbi,
      functionName: "TERM",
    });
  } catch {
    return null;
  }
}

export async function runIndexerAndReport(): Promise<IndexerRunSummary[]> {
  const summaries = await runIndexer();
  return summaries;
}

