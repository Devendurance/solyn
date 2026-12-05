import { config } from "dotenv";
import { createPublicClient, formatEther, formatUnits, http, parseAbi } from "viem";

import { lasna, sepolia } from "../src/lib/chains";

config({ path: ".env.local" });

const VAULT = "0x922e635e8d0e183235dedb7bb8c8c9f317d6d949" as const;
const REACTIVE = "0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b" as const;
const POLICY = "0xd345585caac249fb7aa097804b159b6b12d3c7d3" as const;
const SYSTEM = "0x8888888888888888888888888888888888888888" as const;
const TARGET_ID = 4n;
const CRON100_TOPIC = 0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70n;

const reactiveAbi = parseAbi([
  "function targetCount() view returns (uint256)",
  "function currentCronTopic() view returns (uint256)",
  "function tiers(uint256) view returns (uint256 topic, uint256 interval)",
  "function MIN_REACTIVE_RESERVE() view returns (uint256)",
  "function targetStates(uint256) view returns (address owner, uint256 expiry, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 nextCheckAt, uint256 lastCheckAt, uint256 nextRetryAt, uint256 lastRenewedAt, uint256 failureCount, bool known, bool active, bool pending, bool cancelled, bool lapseCheckDone)",
]);
const vaultAbi = parseAbi([
  "function targetBalance(uint256) view returns (uint256)",
  "function targetExpiry(uint256) view returns (uint256)",
]);
const payerAbi = parseAbi([
  "function reserves(address) view returns (uint256)",
  "function debt(address) view returns (uint256)",
]);

function iso(seconds: bigint): string {
  if (seconds === 0n) return "not set";
  return new Date(Number(seconds) * 1000).toISOString().replace(".000Z", "Z");
}

function line(label: string, value: string): string {
  return `${label.padEnd(26)}${value}`;
}

function short(value: bigint): string {
  const hex = `0x${value.toString(16).padStart(64, "0")}`;
  return `${hex.slice(0, 10)}...${hex.slice(-4)}`;
}

async function main() {
  const sepoliaClient = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaClient = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  const [targetCount, cronTopic, tier, minReserve, state, vaultBalance, vaultExpiry, reserve, debt] =
    await Promise.all([
      lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "targetCount" }),
      lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "currentCronTopic" }),
      lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "tiers", args: [0n] }),
      lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "MIN_REACTIVE_RESERVE" }),
      lasnaClient.readContract({ address: REACTIVE, abi: reactiveAbi, functionName: "targetStates", args: [TARGET_ID] }),
      sepoliaClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetBalance", args: [TARGET_ID] }),
      sepoliaClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetExpiry", args: [TARGET_ID] }),
      lasnaClient.readContract({ address: SYSTEM, abi: payerAbi, functionName: "reserves", args: [REACTIVE] }),
      lasnaClient.readContract({ address: SYSTEM, abi: payerAbi, functionName: "debt", args: [REACTIVE] }),
    ]);

  const [
    owner,
    expiry,
    renewalWindow,
    renewalDuration,
    minRenewalInterval,
    gracePeriod,
    nextCheckAt,
    lastCheckAt,
    nextRetryAt,
    lastRenewedAt,
    failureCount,
    known,
    active,
    pending,
    cancelled,
    lapseCheckDone,
  ] = state;

  const [sepoliaBlock, lasnaBlock] = await Promise.all([
    sepoliaClient.getBlockNumber(),
    lasnaClient.getBlockNumber(),
  ]);

  console.log("");
  console.log("SOLYN / LIVE V2 STATE");
  console.log("============================================================");
  console.log(line("V2 vault", VAULT));
  console.log(line("V2 reactive", REACTIVE));
  console.log(line("Live policy", POLICY));
  console.log(line("Sepolia block", sepoliaBlock.toString()));
  console.log(line("Lasna block", lasnaBlock.toString()));
  console.log("");
  console.log("SCHEDULER");
  console.log("------------------------------------------------------------");
  console.log(line("Targets known", targetCount.toString()));
  const cronLabel = tier[0] === CRON100_TOPIC ? "Cron100" : short(tier[0]);
  console.log(line("Cron tier", `${cronLabel} / ${tier[1]}s`));
  console.log(line("Current cron topic", short(cronTopic)));
  console.log(line("Minimum reserve", `${formatEther(minReserve)} lREACT`));
  console.log("");
  console.log(`POLICY TARGET #${TARGET_ID}`);
  console.log("------------------------------------------------------------");
  console.log(line("Owner", owner));
  console.log(line("Vault expiry", iso(vaultExpiry)));
  console.log(line("Scheduler expiry", iso(expiry)));
  console.log(line("Next check", iso(nextCheckAt)));
  console.log(line("Last check", iso(lastCheckAt)));
  console.log(line("Next retry", iso(nextRetryAt)));
  console.log(line("Last renewed", iso(lastRenewedAt)));
  console.log(line("Failure count", failureCount.toString()));
  console.log(line("Pending", pending.toString()));
  console.log(line("Known", known.toString()));
  console.log(line("Active", active.toString()));
  console.log(line("Cancelled", cancelled.toString()));
  console.log(line("Lapse check done", lapseCheckDone.toString()));
  console.log(line("Window / duration", `${renewalWindow}s / ${renewalDuration}s`));
  console.log(line("Min interval / grace", `${minRenewalInterval}s / ${gracePeriod}s`));
  console.log(line("Target balance", `${formatUnits(vaultBalance, 6)} USDC`));
  console.log("");
  console.log("REACTIVE RESERVE");
  console.log("------------------------------------------------------------");
  console.log(line("Reserve", `${formatEther(reserve)} lREACT`));
  console.log(line("Debt", `${formatEther(debt)} lREACT`));
  console.log(line("Status", debt > 0n ? "DEBT" : reserve < minReserve ? "LOW" : "HEALTHY"));
  console.log("============================================================");
  console.log("");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
