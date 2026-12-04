import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(process.cwd(), "..");
const EVIDENCE = join(ROOT, "evidence");
const API = process.env.EVIDENCE_API ?? "http://localhost:3000/api/evidence";

interface EvidenceStep {
  chainId: number;
  chain: string;
  label: string;
  txHash: string;
  explorerUrl: string;
  timestamp: string | null;
  status: string;
  details: Record<string, unknown>;
}

interface TargetEvidence {
  id: string;
  targetId: string;
  kind: string;
  label: string;
  asset: string;
  expiry: string;
  status: string;
  balance: string;
  evidence: EvidenceStep[];
}

interface RenewalEvidence {
  id: string;
  targetId: string;
  status: string;
  reason: string | null;
  amount: string | null;
  reactiveTxHash: string | null;
  callbackTxHash: string | null;
  oldExpiry: string | null;
  newExpiry: string | null;
  cycleExpiry: string | null;
  createdAt: string | null;
  confirmedAt: string | null;
  target: { id: string; label: string; kind: string };
}

interface EvidenceResponse {
  targets: TargetEvidence[];
  renewals: RenewalEvidence[];
}

function short(hash: string | null): string {
  if (!hash) return "missing";
  return `${hash.slice(0, 10)}...${hash.slice(-6)}`;
}

function secondsBetween(a: string | null, b: string | null): string {
  if (!a || !b) return "n/a";
  const diff = Math.max(0, new Date(b).getTime() - new Date(a).getTime()) / 1000;
  return `${diff.toFixed(0)}s`;
}

async function main() {
  const response = await fetch(API);
  if (!response.ok) throw new Error(`evidence API failed: ${response.status}`);
  const data = (await response.json()) as EvidenceResponse;
  const deployments = JSON.parse(readFileSync(join(ROOT, "deployments", "sepolia.json"), "utf8")) as Record<string, unknown>;
  const targetById = new Map(data.targets.map((target) => [target.id, target]));

  mkdirSync(EVIDENCE, { recursive: true });
  writeFileSync(
    join(EVIDENCE, "loops.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        network: "Ethereum Sepolia + Reactive Lasna",
        deployments,
        targets: data.targets,
        renewals: data.renewals,
      },
      null,
      2,
    ),
  );

  const lines: string[] = [];
  lines.push("# Solyn Live Evidence");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push("");
  lines.push("Network: Ethereum Sepolia (11155111) and Reactive Lasna (5318007). Testnet only.");
  lines.push("");
  lines.push("## Contracts");
  lines.push("");
  lines.push("| Contract | Address |");
  lines.push("|---|---|");
  const contracts = (deployments.contracts ?? {}) as Record<string, string>;
  for (const [name, address] of Object.entries(contracts)) {
    lines.push(`| ${name} | \`${address}\` |`);
  }
  lines.push("");
  lines.push("## Renewal loops");
  lines.push("");
  lines.push("| Target | Kind | Status | Reactive check | Callback | Amount | Old expiry | New expiry | Reactive to callback |");
  lines.push("|---|---|---|---|---|---|---|---|---|");
  for (const renewal of data.renewals) {
    const target = targetById.get(renewal.targetId);
    lines.push(
      `| ${target?.label ?? renewal.targetId} | ${target?.kind ?? "unknown"} | ${renewal.status}${renewal.reason ? ` (${renewal.reason})` : ""} | [${short(renewal.reactiveTxHash)}](${explorer("lasna", renewal.reactiveTxHash)}) | [${short(renewal.callbackTxHash)}](${explorer("sepolia", renewal.callbackTxHash)}) | ${renewal.amount ?? "n/a"} | ${renewal.oldExpiry ?? renewal.cycleExpiry ?? "n/a"} | ${renewal.newExpiry ?? "n/a"} | ${secondsBetween(renewal.createdAt, renewal.confirmedAt)} |`,
    );
  }
  lines.push("");
  lines.push("## Target records");
  lines.push("");
  lines.push("| Target | Status | Balance | Expiry | Origin transaction |");
  lines.push("|---|---|---|---|---|");
  for (const target of data.targets) {
    const origin = target.evidence.find((step) => step.label === "Target added");
    lines.push(
      `| ${target.label} | ${target.status} | ${target.balance} | ${target.expiry} | [${short(origin?.txHash ?? null)}](${origin?.explorerUrl ?? ""}) |`,
    );
  }
  lines.push("");
  lines.push("## Verify on chain");
  lines.push("");
  lines.push("```bash");
  lines.push("export SEPOLIA_RPC=https://ethereum-sepolia-rpc.publicnode.com");
  lines.push("export LASNA_RPC=https://lasna-rpc.rnk.dev/");
  lines.push(`cast call ${contracts.vault} 'targetExpiry(uint256)(uint256)' 1 --rpc-url $SEPOLIA_RPC`);
  lines.push(`cast call ${contracts.ensV2Registry} 'getExpiry(uint256)(uint64)' 33487922086239221360992538884679258633944118030516793991743308665888635355136 --rpc-url $SEPOLIA_RPC`);
  lines.push(`cast call ${contracts.reactive} 'targetNextCheck(uint256)(uint256)' 1 --rpc-url $LASNA_RPC`);
  lines.push("```");
  lines.push("");
  lines.push("The full evidence payload, including every transaction hash and explorer link, is in [loops.json](loops.json).");
  lines.push("");
  lines.push("All timestamps are UTC. The reactive-to-callback time is measured from the reactive check event block timestamp to the callback confirmation block timestamp. It excludes the time the target spent waiting for its renewal window.");
  lines.push("");

  writeFileSync(join(EVIDENCE, "verification.md"), lines.join("\n"));
  console.log(`wrote ${data.renewals.length} renewals and ${data.targets.length} targets`);
}

function explorer(chain: "sepolia" | "lasna", hash: string | null): string {
  if (!hash) return "";
  return chain === "lasna" ? `https://lasna.reactscan.net/tx/${hash}` : `https://sepolia.etherscan.io/tx/${hash}`;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
