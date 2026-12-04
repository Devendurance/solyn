import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { config } from "dotenv";
import { desc, sql } from "drizzle-orm";
import { createPublicClient, http } from "viem";

import { getDb } from "../src/db/client";
import { events, indexerState, renewals, targets } from "../src/db/schema";
import { payerAbi, vaultReadAbi } from "../src/lib/abi";

config({ path: ".env.local" });

const ROOT = resolve(process.cwd(), "..");
const EVIDENCE = process.env.SOLYN_EVIDENCE_DIR
  ? resolve(process.env.SOLYN_EVIDENCE_DIR)
  : resolve(ROOT, "evidence");

const MAX_INDEXER_AGE_MS = 20 * 60 * 1000;
const MAX_SEPOLIA_LAG = 200n;
const MAX_LASNA_LAG = 1000n;
const MIN_REACTIVE_RESERVE = 1_000_000_000_000_000_000n;
const MIN_CALLBACK_RESERVE = 5_000_000_000_000_000n;

interface Finding {
  severity: "warning" | "critical";
  kind: "indexer" | "database" | "target" | "reserve" | "configuration";
  subject: string;
  detail: string;
}

async function main() {
  const { lasna, sepolia } = await import("../src/lib/chains");
  const { addresses, isArchivedVault } = await import("../src/lib/contracts");

  const findings: Finding[] = [];
  const db = getDb();

  await db.execute(sql`select 1`);

  const sepoliaClient = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaClient = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  const vault = addresses.sepolia.vault;
  const reactive = addresses.lasna.reactive;

  if (!vault || !reactive) {
    findings.push({
      severity: "critical",
      kind: "configuration",
      subject: "contracts",
      detail: "vault or reactive address is not configured",
    });
  }

  const currentContracts = new Set(
    [vault, reactive, addresses.sepolia.policy]
      .filter((value): value is `0x${string}` => Boolean(value))
      .map((value) => value.toLowerCase()),
  );
  const states = (await db.select().from(indexerState)).filter((state) =>
    currentContracts.has(state.contractAddress.toLowerCase()),
  );
  const [latestSepolia, latestLasna] = await Promise.all([
    sepoliaClient.getBlockNumber(),
    lasnaClient.getBlockNumber(),
  ]);

  const indexer = states.map((state) => {
    const latest = state.chainId === sepolia.id ? latestSepolia : latestLasna;
    const maxLag = state.chainId === sepolia.id ? MAX_SEPOLIA_LAG : MAX_LASNA_LAG;
    const behind = latest > BigInt(state.lastBlock) ? latest - BigInt(state.lastBlock) : 0n;
    const ageMs = Date.now() - state.updatedAt.getTime();

    if (ageMs > MAX_INDEXER_AGE_MS) {
      findings.push({
        severity: "critical",
        kind: "indexer",
        subject: `${state.chainId}:${state.contractAddress}`,
        detail: `last successful run ${Math.round(ageMs / 60000)} minutes ago`,
      });
    }
    if (behind > maxLag) {
      findings.push({
        severity: "critical",
        kind: "indexer",
        subject: `${state.chainId}:${state.contractAddress}`,
        detail: `${behind} blocks behind`,
      });
    }

    return {
      chainId: state.chainId,
      contractAddress: state.contractAddress,
      lastBlock: state.lastBlock,
      latestBlock: Number(latest),
      behind: Number(behind),
      updatedAt: state.updatedAt.toISOString(),
    };
  });

  if (states.length < 3) {
    findings.push({
      severity: "critical",
      kind: "indexer",
      subject: "coverage",
      detail: `expected 3 indexed contracts, found ${states.length}`,
    });
  }

  const rows = (await db.select().from(targets)).filter((row) => !isArchivedVault(row.vaultAddress));
  const targetChecks = [];

  for (const row of rows) {
    if (!vault) break;
    try {
      const targetId = BigInt(row.targetId);
      const [expiry, balance, active, cancelled] = await Promise.all([
        sepoliaClient.readContract({
          address: vault,
          abi: vaultReadAbi,
          functionName: "targetExpiry",
          args: [targetId],
        }),
        sepoliaClient.readContract({
          address: vault,
          abi: vaultReadAbi,
          functionName: "targetBalance",
          args: [targetId],
        }),
        sepoliaClient.readContract({
          address: vault,
          abi: vaultReadAbi,
          functionName: "targetActive",
          args: [targetId],
        }),
        sepoliaClient.readContract({
          address: vault,
          abi: vaultReadAbi,
          functionName: "targetCancelled",
          args: [targetId],
        }),
      ]);

      const dbExpiry = Math.floor(row.expiry.getTime() / 1000);
      const chainExpiry = Number(expiry);
      const now = Math.floor(Date.now() / 1000);

      if (dbExpiry !== chainExpiry) {
        findings.push({
          severity: "warning",
          kind: "target",
          subject: row.id,
          detail: `read model expiry ${dbExpiry} != chain expiry ${chainExpiry}`,
        });
      }
      if (balance.toString() !== row.balance) {
        findings.push({
          severity: "warning",
          kind: "target",
          subject: row.id,
          detail: `read model balance ${row.balance} != chain balance ${balance}`,
        });
      }
      if (active !== row.active || cancelled !== row.cancelled) {
        findings.push({
          severity: "warning",
          kind: "target",
          subject: row.id,
          detail: `read model active/cancelled ${row.active}/${row.cancelled} != chain ${active}/${cancelled}`,
        });
      }
      if (active && !cancelled && chainExpiry < now) {
        findings.push({
          severity: "critical",
          kind: "target",
          subject: row.id,
          detail: `active target expired ${now - chainExpiry} seconds ago`,
        });
      }

      targetChecks.push({
        id: row.id,
        label: row.label,
        kind: row.kind,
        chainId: row.chainId,
        expiry: new Date(chainExpiry * 1000).toISOString(),
        balance: balance.toString(),
        active,
        cancelled,
      });
    } catch (error) {
      findings.push({
        severity: "critical",
        kind: "target",
        subject: row.id,
        detail: error instanceof Error ? error.message : "target read failed",
      });
    }
  }

  const reserves = {
    reactive: "0",
    reactiveDebt: "0",
    callback: "0",
    callbackDebt: "0",
  };

  if (reactive && vault) {
    try {
      const [reactiveReserve, reactiveDebt, callbackReserve, callbackDebt] = await Promise.all([
        lasnaClient.readContract({
          address: addresses.lasna.system,
          abi: payerAbi,
          functionName: "reserves",
          args: [reactive],
        }),
        lasnaClient.readContract({
          address: addresses.lasna.system,
          abi: payerAbi,
          functionName: "debt",
          args: [reactive],
        }),
        sepoliaClient.readContract({
          address: addresses.sepolia.callbackProxy,
          abi: payerAbi,
          functionName: "reserves",
          args: [vault],
        }),
        sepoliaClient.readContract({
          address: addresses.sepolia.callbackProxy,
          abi: payerAbi,
          functionName: "debt",
          args: [vault],
        }),
      ]);

      reserves.reactive = reactiveReserve.toString();
      reserves.reactiveDebt = reactiveDebt.toString();
      reserves.callback = callbackReserve.toString();
      reserves.callbackDebt = callbackDebt.toString();

      if (reactiveDebt > 0n) {
        findings.push({
          severity: "critical",
          kind: "reserve",
          subject: "reactive",
          detail: `outstanding debt ${reactiveDebt}`,
        });
      }
      if (callbackDebt > 0n) {
        findings.push({
          severity: "critical",
          kind: "reserve",
          subject: "callback",
          detail: `outstanding debt ${callbackDebt}`,
        });
      }
      if (reactiveReserve < MIN_REACTIVE_RESERVE) {
        findings.push({
          severity: "critical",
          kind: "reserve",
          subject: "reactive",
          detail: `reserve ${reactiveReserve} below ${MIN_REACTIVE_RESERVE}`,
        });
      }
      if (callbackReserve < MIN_CALLBACK_RESERVE) {
        findings.push({
          severity: "critical",
          kind: "reserve",
          subject: "callback",
          detail: `reserve ${callbackReserve} below ${MIN_CALLBACK_RESERVE}`,
        });
      }
    } catch (error) {
      findings.push({
        severity: "critical",
        kind: "reserve",
        subject: "reserves",
        detail: error instanceof Error ? error.message : "reserve read failed",
      });
    }
  }

  const [latestEvent] = await db
    .select({
      chainId: events.chainId,
      eventName: events.eventName,
      blockNumber: events.blockNumber,
      createdAt: events.createdAt,
    })
    .from(events)
    .orderBy(desc(events.createdAt))
    .limit(1);

  const renewalRows = await db
    .select({
      status: renewals.status,
      createdAt: renewals.createdAt,
      confirmedAt: renewals.confirmedAt,
    })
    .from(renewals)
    .orderBy(desc(renewals.createdAt))
    .limit(1);

  const report = {
    generatedAt: new Date().toISOString(),
    ok: findings.length === 0,
    findings,
    mode: "live-canary",
    note: "Operational canary for the live testnet deployment. A separate staging deployment remains a production gate.",
    indexer,
    targets: targetChecks,
    reserves,
    latestEvent: latestEvent ?? null,
    latestRenewal: renewalRows[0] ?? null,
  };

  mkdirSync(EVIDENCE, { recursive: true });
  writeFileSync(resolve(EVIDENCE, "canary.json"), `${JSON.stringify(report, null, 2)}\n`);

  const critical = findings.filter((finding) => finding.severity === "critical");
  const webhook = process.env.ALERT_WEBHOOK_URL;
  if (webhook && critical.length > 0) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: `Solyn canary failed: ${critical.map((f) => `${f.subject} ${f.detail}`).join("; ")}`,
          report,
        }),
      });
    } catch {
      console.error("alert webhook delivery failed");
    }
  }

  console.log(JSON.stringify(report, null, 2));
  if (critical.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
