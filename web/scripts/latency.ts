import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, http } from "viem";

import { lasna, sepolia } from "../src/lib/chains";

const ROOT = join(process.cwd(), "..");
const LOOPS = join(ROOT, "evidence", "loops.json");
const OUTPUT = join(ROOT, "evidence", "latency.json");

type Renewal = {
  id: string;
  targetId: string;
  status: string;
  reactiveBlock: number | null;
  callbackBlock: number | null;
  createdAt: string;
  confirmedAt: string | null;
};

const sepoliaClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});
const lasnaClient = createPublicClient({
  chain: lasna,
  transport: http("https://lasna-rpc.rnk.dev/"),
});

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))] ?? 0;
}

async function main() {
  const data = JSON.parse(readFileSync(LOOPS, "utf8")) as { renewals: Renewal[] };
  const samples = [];

  for (const renewal of data.renewals) {
    if (!renewal.reactiveBlock || !renewal.callbackBlock) continue;
    const [reactiveBlock, callbackBlock] = await Promise.all([
      lasnaClient.getBlock({ blockNumber: BigInt(renewal.reactiveBlock) }),
      sepoliaClient.getBlock({ blockNumber: BigInt(renewal.callbackBlock) }),
    ]);
    const seconds = Number(callbackBlock.timestamp - reactiveBlock.timestamp);
    samples.push({
      renewalId: renewal.id,
      targetId: renewal.targetId,
      status: renewal.status,
      reactiveBlock: renewal.reactiveBlock,
      callbackBlock: renewal.callbackBlock,
      reactiveTimestamp: new Date(Number(reactiveBlock.timestamp) * 1000).toISOString(),
      callbackTimestamp: new Date(Number(callbackBlock.timestamp) * 1000).toISOString(),
      seconds,
    });
  }

  const values = samples.map((sample) => sample.seconds);
  const report = {
    generatedAt: new Date().toISOString(),
    method:
      "Reactive transaction block timestamp on Lasna to callback transaction block timestamp on Sepolia. Excludes time spent waiting for the renewal window.",
    samples: samples.length,
    minSeconds: values.length ? Math.min(...values) : 0,
    maxSeconds: values.length ? Math.max(...values) : 0,
    medianSeconds: percentile(values, 50),
    p95Seconds: percentile(values, 95),
    loops: samples,
  };

  writeFileSync(OUTPUT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
