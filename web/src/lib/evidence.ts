import type { Renewal, Target } from "../db/schema";
import { lasna, sepolia } from "./chains";
import { explorerTx } from "./chains";
import { iso } from "./format";

export interface EvidenceStep {
  chainId: number;
  chain: string;
  label: string;
  txHash: string;
  explorerUrl: string;
  timestamp: string | null;
  status: "confirmed" | "failed" | "requested" | "info";
  details: Record<string, unknown>;
}

export function buildEvidence(target: Target, renewals: Renewal[]): EvidenceStep[] {
  const steps: EvidenceStep[] = [];

  steps.push({
    chainId: sepolia.id,
    chain: "Ethereum Sepolia",
    label: "Target added",
    txHash: target.createdTxHash,
    explorerUrl: explorerTx(sepolia.id, target.createdTxHash as `0x${string}`),
    timestamp: iso(target.createdAt),
    status: "confirmed",
    details: {
      targetId: target.targetId,
      owner: target.owner,
      adapter: target.adapter,
      kind: target.kind,
      label: target.label,
    },
  });

  for (const renewal of renewals) {
    if (renewal.reactiveTxHash) {
      steps.push({
        chainId: lasna.id,
        chain: "Reactive Lasna",
        label: "Reactive check requested",
        txHash: renewal.reactiveTxHash,
        explorerUrl: explorerTx(lasna.id, renewal.reactiveTxHash as `0x${string}`),
        timestamp: iso(renewal.createdAt),
        status: "requested",
        details: {
          reason: renewal.reason ?? "due",
          cycleExpiry: iso(renewal.cycleExpiry),
        },
      });
    }

    if (renewal.callbackTxHash) {
      steps.push({
        chainId: sepolia.id,
        chain: "Ethereum Sepolia",
        label: renewal.status === "confirmed" ? "Renewal callback confirmed" : renewal.status === "not_due" ? "Renewal skipped" : "Renewal callback failed",
        txHash: renewal.callbackTxHash,
        explorerUrl: explorerTx(sepolia.id, renewal.callbackTxHash as `0x${string}`),
        timestamp: iso(renewal.confirmedAt),
        status: renewal.status === "confirmed" ? "confirmed" : renewal.status === "not_due" ? "info" : "failed",
        details: {
          amount: renewal.amount,
          oldExpiry: iso(renewal.oldExpiry),
          newExpiry: iso(renewal.newExpiry),
          reason: renewal.reason,
        },
      });
    }
  }

  return steps.sort((a, b) => {
    const at = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const bt = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return at - bt;
  });
}
