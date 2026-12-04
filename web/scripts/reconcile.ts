import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { config } from "dotenv";
import { createPublicClient, http } from "viem";

import { getDb } from "../src/db/client";
import { indexerState, targets } from "../src/db/schema";
import { ensV2RegistryAbi, payerAbi, policyReadAbi, reactiveReadAbi, vaultReadAbi } from "../src/lib/abi";

config({ path: ".env.local" });

const ROOT = join(process.cwd(), "..");
const EVIDENCE = process.env.SOLYN_EVIDENCE_DIR
  ? resolve(process.env.SOLYN_EVIDENCE_DIR)
  : join(ROOT, "evidence");

interface Finding {
  kind: "mismatch" | "debt" | "low_reserve" | "indexer_lag" | "configuration";
  subject: string;
  detail: string;
}

async function main() {
  const { lasna, sepolia } = await import("../src/lib/chains");
  const { addresses, isArchivedVault } = await import("../src/lib/contracts");
  const findings: Finding[] = [];
  const warnings: Finding[] = [];
  const db = getDb();
  const rows = (await db.select().from(targets)).filter((row) => !isArchivedVault(row.vaultAddress));

  const sepoliaClient = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaClient = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  const vault = addresses.sepolia.vault;
  const reactive = addresses.lasna.reactive;

  if (!vault || !reactive) {
    findings.push({ kind: "configuration", subject: "contracts", detail: "vault or reactive address is not configured" });
  }

  for (const row of rows) {
    if (!vault) break;
    try {
      const targetId = BigInt(row.targetId);
      const [expiry, balance, active, cancelled] = await Promise.all([
        sepoliaClient.readContract({ address: vault, abi: vaultReadAbi, functionName: "targetExpiry", args: [targetId] }),
        sepoliaClient.readContract({ address: vault, abi: vaultReadAbi, functionName: "targetBalance", args: [targetId] }),
        sepoliaClient.readContract({ address: vault, abi: vaultReadAbi, functionName: "targetActive", args: [targetId] }),
        sepoliaClient.readContract({ address: vault, abi: vaultReadAbi, functionName: "targetCancelled", args: [targetId] }),
      ]);

      if (Number(expiry) !== Math.floor(row.expiry.getTime() / 1000)) {
        warnings.push({
          kind: "mismatch",
          subject: row.id,
          detail: `read-model drift: expiry db=${row.expiry.toISOString()} chain=${new Date(Number(expiry) * 1000).toISOString()}`,
        });
      }
      if (balance.toString() !== row.balance) {
        warnings.push({ kind: "mismatch", subject: row.id, detail: `read-model drift: balance db=${row.balance} chain=${balance}` });
      }
      if (active !== row.active || cancelled !== row.cancelled) {
        findings.push({
          kind: "mismatch",
          subject: row.id,
          detail: `active/cancelled db=${row.active}/${row.cancelled} chain=${active}/${cancelled}`,
        });
      }

      if (row.kind === "ens") {
        const [ensExpiry, ensOwner] = await Promise.all([
          sepoliaClient.readContract({
            address: addresses.sepolia.ensV2Registry,
            abi: ensV2RegistryAbi,
            functionName: "getExpiry",
            args: [BigInt(row.targetKey)],
          }),
          sepoliaClient.readContract({
            address: addresses.sepolia.ensV2Registry,
            abi: ensV2RegistryAbi,
            functionName: "getOwner",
            args: [BigInt(row.targetKey)],
          }),
        ]);
        if (Number(ensExpiry) !== Number(expiry)) {
          findings.push({ kind: "mismatch", subject: row.id, detail: `ENS registry expiry ${ensExpiry} != vault expiry ${expiry}` });
        }
        if (ensOwner.toLowerCase() !== row.owner.toLowerCase()) {
          findings.push({ kind: "mismatch", subject: row.id, detail: `ENS owner ${ensOwner} != ${row.owner}` });
        }
      }

      if (row.kind === "policy") {
        const [policyExpiry, policyOwner] = await Promise.all([
          sepoliaClient.readContract({
            address: addresses.sepolia.policy,
            abi: policyReadAbi,
            functionName: "expiryOf",
            args: [row.targetKey as `0x${string}`],
          }),
          sepoliaClient.readContract({
            address: addresses.sepolia.policy,
            abi: policyReadAbi,
            functionName: "ownerOf",
            args: [row.targetKey as `0x${string}`],
          }),
        ]);
        if (Number(policyExpiry) !== Number(expiry)) {
          findings.push({ kind: "mismatch", subject: row.id, detail: `policy expiry ${policyExpiry} != vault expiry ${expiry}` });
        }
        if (policyOwner.toLowerCase() !== row.owner.toLowerCase()) {
          findings.push({ kind: "mismatch", subject: row.id, detail: `policy owner ${policyOwner} != ${row.owner}` });
        }
      }
    } catch (error) {
      findings.push({ kind: "mismatch", subject: row.id, detail: error instanceof Error ? error.message : "read failed" });
    }
  }

  const reserves = { reactive: "0", callback: "0", reactiveDebt: "0", callbackDebt: "0", reactiveBalance: "0", callbackBalance: "0" };

  if (reactive && vault) {
    try {
      const [reactiveReserve, reactiveDebt, reactiveBalance] = await Promise.all([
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
        lasnaClient.getBalance({ address: reactive }),
      ]);
      const [callbackReserve, callbackDebt, callbackBalance] = await Promise.all([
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
        sepoliaClient.getBalance({ address: vault }),
      ]);

      reserves.reactive = reactiveReserve.toString();
      reserves.reactiveDebt = reactiveDebt.toString();
      reserves.reactiveBalance = reactiveBalance.toString();
      reserves.callback = callbackReserve.toString();
      reserves.callbackDebt = callbackDebt.toString();
      reserves.callbackBalance = callbackBalance.toString();

      if (reactiveDebt > 0n) findings.push({ kind: "debt", subject: "reactive", detail: `reactive debt ${reactiveDebt}` });
      if (callbackDebt > 0n) findings.push({ kind: "debt", subject: "callback", detail: `callback debt ${callbackDebt}` });
      if (reactiveReserve < 1_000_000_000_000_000_000n) {
        findings.push({ kind: "low_reserve", subject: "reactive", detail: `reactive reserve ${reactiveReserve}` });
      }
      if (callbackReserve < 5_000_000_000_000_000n) {
        findings.push({ kind: "low_reserve", subject: "callback", detail: `callback reserve ${callbackReserve}` });
      }
    } catch (error) {
      findings.push({ kind: "mismatch", subject: "reserves", detail: error instanceof Error ? error.message : "reserve read failed" });
    }
  }

  const currentContracts = new Set(
    [vault, reactive, addresses.sepolia.policy]
      .filter((value): value is `0x${string}` => Boolean(value))
      .map((value) => value.toLowerCase()),
  );
  const states = (await db.select().from(indexerState)).filter((state) =>
    currentContracts.has(state.contractAddress.toLowerCase()),
  );
  const latestSepolia = await sepoliaClient.getBlockNumber();
  const latestLasna = await lasnaClient.getBlockNumber();
  const lag = states.map((state) => {
    const latest = state.chainId === sepolia.id ? Number(latestSepolia) : Number(latestLasna);
    const behind = latest - state.lastBlock;
    if (behind > (state.chainId === sepolia.id ? 200 : 1000)) {
      findings.push({ kind: "indexer_lag", subject: `${state.chainId}:${state.contractAddress}`, detail: `${behind} blocks behind` });
    }
    return { ...state, behind, latest };
  });

  const report = {
    generatedAt: new Date().toISOString(),
    ok: findings.length === 0,
    findings,
    warnings,
    reserves,
    indexer: lag.map((state) => ({
      chainId: state.chainId,
      contractAddress: state.contractAddress,
      lastBlock: state.lastBlock,
      latestBlock: state.latest,
      behind: state.behind,
    })),
    targets: rows.length,
  };

  mkdirSync(EVIDENCE, { recursive: true });
  writeFileSync(join(EVIDENCE, "reconciliation.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (findings.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
