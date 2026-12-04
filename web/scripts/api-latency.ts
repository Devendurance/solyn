import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(process.cwd(), "..");
const BASE = process.env.SOLYN_BASE_URL ?? "https://trysolyn.vercel.app";
const ROUNDS = Number(process.env.LATENCY_ROUNDS ?? "30");

type TargetRow = { id: string };

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))] ?? 0;
}

async function timed(url: string): Promise<number> {
  const start = performance.now();
  const response = await fetch(url, { cache: "no-store" });
  await response.arrayBuffer();
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return performance.now() - start;
}

async function main() {
  const targetResponse = await fetch(`${BASE}/api/targets`, { cache: "no-store" });
  if (!targetResponse.ok) throw new Error(`target list returned ${targetResponse.status}`);
  const targetData = (await targetResponse.json()) as { targets: TargetRow[] };
  const targetId = targetData.targets[0]?.id;
  if (!targetId) throw new Error("no targets to measure");

  for (let i = 0; i < 5; i++) {
    await timed(`${BASE}/api/targets`);
    await timed(`${BASE}/api/targets/${encodeURIComponent(targetId)}`);
  }

  const list: number[] = [];
  const detail: number[] = [];
  for (let i = 0; i < ROUNDS; i++) {
    list.push(await timed(`${BASE}/api/targets`));
    detail.push(await timed(`${BASE}/api/targets/${encodeURIComponent(targetId)}`));
  }

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE,
    rounds: ROUNDS,
    warmupRounds: 5,
    targetId,
    list: {
      minMs: Math.round(Math.min(...list)),
      medianMs: Math.round(percentile(list, 50)),
      p95Ms: Math.round(percentile(list, 95)),
      maxMs: Math.round(Math.max(...list)),
    },
    detail: {
      minMs: Math.round(Math.min(...detail)),
      medianMs: Math.round(percentile(detail, 50)),
      p95Ms: Math.round(percentile(detail, 95)),
      maxMs: Math.round(Math.max(...detail)),
    },
  };

  mkdirSync(join(ROOT, "evidence"), { recursive: true });
  writeFileSync(join(ROOT, "evidence", "api-latency.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
