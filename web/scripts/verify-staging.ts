import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { createPublicClient, http, parseAbi, type Abi, type Address, type Hex } from "viem";

import { lasna, sepolia } from "../src/lib/chains";

config({ path: ".env.local" });

const ROOT = join(process.cwd(), "..");
const STAGING = join(ROOT, "deployments", "staging.json");
const EVIDENCE = join(ROOT, "evidence", "staging.json");

const policyAbi = parseAbi([
  "function expiryOf(bytes32 policyId) view returns (uint256)",
  "event PolicyRenewed(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium, address indexed payer)",
]);
const vaultAbi = parseAbi([
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targetBalance(uint256 targetId) view returns (uint256)",
  "function targetActive(uint256 targetId) view returns (bool)",
  "event Renewed(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry, uint256 cost, address asset, uint256 timestamp)",
]);
const payerAbi = parseAbi([
  "function reserves(address account) view returns (uint256)",
  "function debt(address account) view returns (uint256)",
]);

type Deployment = {
  contracts: { vault: Address; reactive: Address; policy: Address; callbackProxy: Address };
  policy: { policyId: Hex; initialExpiry: string };
  target: { targetId: string };
  renewal: Record<string, unknown>;
  transactions: { reactive: Hex; vault: Hex; [key: string]: Hex };
  reserves: Record<string, string>;
  [key: string]: unknown;
};

type EventLog = {
  transactionHash: Hex;
  blockNumber: bigint;
  args: Record<string, bigint | string | undefined>;
};

function artifactAbi(name: string): Abi {
  const path = join(ROOT, "contracts", "out", `${name}.sol`, `${name}.json`);
  return (JSON.parse(readFileSync(path, "utf8")) as { abi: Abi }).abi;
}

async function main() {
  const deployment = JSON.parse(readFileSync(STAGING, "utf8")) as Deployment;
  const sepoliaPublic = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaPublic = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  const reactiveReceipt = await lasnaPublic.getTransactionReceipt({ hash: deployment.transactions.reactive });
  const vaultReceipt = await sepoliaPublic.getTransactionReceipt({ hash: deployment.transactions.vault });

  const v2Abi = artifactAbi("SolynReactiveV2");
  const [checkLogsRaw, confirmedLogsRaw, heartbeatLogsRaw] = await Promise.all([
    lasnaPublic.getContractEvents({
      address: deployment.contracts.reactive,
      abi: v2Abi,
      eventName: "CheckRequested",
      args: { targetId: BigInt(deployment.target.targetId) },
      fromBlock: reactiveReceipt.blockNumber,
      toBlock: "latest",
    }),
    lasnaPublic.getContractEvents({
      address: deployment.contracts.reactive,
      abi: v2Abi,
      eventName: "RenewalConfirmed",
      args: { targetId: BigInt(deployment.target.targetId) },
      fromBlock: reactiveReceipt.blockNumber,
      toBlock: "latest",
    }),
    lasnaPublic.getContractEvents({
      address: deployment.contracts.reactive,
      abi: v2Abi,
      eventName: "Heartbeat",
      fromBlock: reactiveReceipt.blockNumber,
      toBlock: "latest",
    }),
  ]);

  const checkLogs = checkLogsRaw as unknown as EventLog[];
  const confirmedLogs = confirmedLogsRaw as unknown as EventLog[];
  const heartbeatLogs = heartbeatLogsRaw as unknown as EventLog[];

  const renewalLogsRaw = await sepoliaPublic.getContractEvents({
    address: deployment.contracts.vault,
    abi: vaultAbi,
    eventName: "Renewed",
    args: { targetId: BigInt(deployment.target.targetId) },
    fromBlock: vaultReceipt.blockNumber,
    toBlock: "latest",
  });
  const policyLogsRaw = await sepoliaPublic.getContractEvents({
    address: deployment.contracts.policy,
    abi: policyAbi,
    eventName: "PolicyRenewed",
    args: { policyId: deployment.policy.policyId },
    fromBlock: vaultReceipt.blockNumber,
    toBlock: "latest",
  });

  const [vaultExpiry, policyExpiry, vaultBalance, active, reactiveReserve, reactiveDebt, callbackReserve, callbackDebt] =
    await Promise.all([
      sepoliaPublic.readContract({
        address: deployment.contracts.vault,
        abi: vaultAbi,
        functionName: "targetExpiry",
        args: [BigInt(deployment.target.targetId)],
      }),
      sepoliaPublic.readContract({
        address: deployment.contracts.policy,
        abi: policyAbi,
        functionName: "expiryOf",
        args: [deployment.policy.policyId],
      }),
      sepoliaPublic.readContract({
        address: deployment.contracts.vault,
        abi: vaultAbi,
        functionName: "targetBalance",
        args: [BigInt(deployment.target.targetId)],
      }),
      sepoliaPublic.readContract({
        address: deployment.contracts.vault,
        abi: vaultAbi,
        functionName: "targetActive",
        args: [BigInt(deployment.target.targetId)],
      }),
      lasnaPublic.readContract({
        address: "0x8888888888888888888888888888888888888888",
        abi: payerAbi,
        functionName: "reserves",
        args: [deployment.contracts.reactive],
      }),
      lasnaPublic.readContract({
        address: "0x8888888888888888888888888888888888888888",
        abi: payerAbi,
        functionName: "debt",
        args: [deployment.contracts.reactive],
      }),
      sepoliaPublic.readContract({
        address: deployment.contracts.callbackProxy,
        abi: payerAbi,
        functionName: "reserves",
        args: [deployment.contracts.vault],
      }),
      sepoliaPublic.readContract({
        address: deployment.contracts.callbackProxy,
        abi: payerAbi,
        functionName: "debt",
        args: [deployment.contracts.vault],
      }),
    ]);

  const renewalLogs = renewalLogsRaw as unknown as EventLog[];
  const policyLogs = policyLogsRaw as unknown as EventLog[];
  const latestCheck = checkLogs.at(-1);
  const latestConfirmed = confirmedLogs.at(-1);
  const latestHeartbeat = heartbeatLogs.at(-1);
  const latestRenewal = renewalLogs.at(-1);
  const latestPolicy = policyLogs.at(-1);

  const checkBlock = latestCheck
    ? await lasnaPublic.getBlock({ blockNumber: latestCheck.blockNumber })
    : null;
  const callbackBlock = latestRenewal
    ? await sepoliaPublic.getBlock({ blockNumber: latestRenewal.blockNumber })
    : null;

  const ok =
    vaultExpiry === policyExpiry &&
    latestRenewal !== undefined &&
    latestCheck !== undefined &&
    vaultExpiry > BigInt(deployment.policy.initialExpiry) &&
    reactiveDebt === 0n &&
    callbackDebt === 0n;

  const report = {
    ...deployment,
    verifiedAt: new Date().toISOString(),
    renewal: {
      ...deployment.renewal,
      status: ok ? "confirmed" : "unverified",
      reactiveTxHash: latestCheck?.transactionHash ?? null,
      reactiveExplorer: latestCheck ? `https://lasna.reactscan.net/tx/${latestCheck.transactionHash}` : null,
      reactiveBlock: latestCheck ? Number(latestCheck.blockNumber) : null,
      reactiveTimestamp: checkBlock ? new Date(Number(checkBlock.timestamp) * 1000).toISOString() : null,
      callbackTxHash: latestRenewal?.transactionHash ?? null,
      callbackExplorer: latestRenewal ? `https://sepolia.etherscan.io/tx/${latestRenewal.transactionHash}` : null,
      callbackBlock: latestRenewal ? Number(latestRenewal.blockNumber) : null,
      callbackTimestamp: callbackBlock ? new Date(Number(callbackBlock.timestamp) * 1000).toISOString() : null,
      oldExpiry: latestRenewal ? String(latestRenewal.args.oldExpiry ?? "") : null,
      newExpiry: latestRenewal ? String(latestRenewal.args.newExpiry ?? "") : null,
      cost: latestRenewal ? String(latestRenewal.args.cost ?? "") : null,
      confirmedNewExpiry: latestConfirmed ? String(latestConfirmed.args.newExpiry ?? "") : null,
      policyRenewedNewExpiry: latestPolicy ? String(latestPolicy.args.coverageUntil ?? "") : null,
    },
    heartbeat: latestHeartbeat
      ? {
          transactionHash: latestHeartbeat.transactionHash,
          timestamp: String(latestHeartbeat.args.timestamp ?? ""),
          earliestNextCheck: String(latestHeartbeat.args.earliestNextCheck ?? ""),
          queueLength: String(latestHeartbeat.args.queueLength ?? ""),
        }
      : null,
    checks: {
      vaultExpiry: vaultExpiry.toString(),
      policyExpiry: policyExpiry.toString(),
      vaultBalance: vaultBalance.toString(),
      active,
      reactiveReserve: reactiveReserve.toString(),
      reactiveDebt: reactiveDebt.toString(),
      callbackReserve: callbackReserve.toString(),
      callbackDebt: callbackDebt.toString(),
    },
    status: ok ? "passed" : "failed",
  };

  writeFileSync(STAGING, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(EVIDENCE, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (!ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
