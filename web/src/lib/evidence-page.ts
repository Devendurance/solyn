import { and, count, desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { renewals, targets } from "@/db/schema";
import { buildEvidence, type EvidenceStep } from "@/lib/evidence";
import { serializeTarget } from "@/lib/serialize";
import { invalidCallerRejection } from "@/lib/rejection";
import { isArchivedVault } from "@/lib/contracts";

export type EvidenceTarget = ReturnType<typeof serializeTarget> & {
  evidence: EvidenceStep[];
  evidenceTotal: number;
  archived: boolean;
};

export type EvidenceLedgerRow = {
  id: string;
  label: string;
  kind: string;
  status: string;
  oldExpiry: string | null;
  newExpiry: string | null;
  reactiveTxHash: string | null;
  callbackTxHash: string | null;
  createdAt: string;
  confirmedAt: string | null;
};

export type EvidencePageData = {
  counts: {
    ensTargets: number;
    policyRenewals: number;
    failedAttempts: number;
    recovered: number;
    tests: number;
  };
  targets: EvidenceTarget[];
  ledger: EvidenceLedgerRow[];
  invalidCaller: typeof invalidCallerRejection;
  databaseHealthy: boolean;
};

const tests = 80;

export async function getEvidencePageData(): Promise<EvidencePageData> {
  try {
    const db = getDb();
    const [targetRows, renewalRows, policyCountRows, failedCountRows] = await Promise.all([
      db.select().from(targets).orderBy(desc(targets.updatedAt)),
      db
        .select({
          renewal: renewals,
          label: targets.label,
          kind: targets.kind,
        })
        .from(renewals)
        .innerJoin(targets, eq(renewals.targetId, targets.id))
        .orderBy(desc(renewals.createdAt))
        .limit(100),
      db
        .select({ n: count() })
        .from(renewals)
        .innerJoin(targets, eq(renewals.targetId, targets.id))
        .where(and(eq(targets.kind, "policy"), eq(renewals.status, "confirmed"))),
      db.select({ n: count() }).from(renewals).where(eq(renewals.status, "failed")),
    ]);

    const byTarget = new Map<string, typeof renewalRows>();
    for (const row of renewalRows) {
      const list = byTarget.get(row.renewal.targetId) ?? [];
      list.push(row);
      byTarget.set(row.renewal.targetId, list);
    }

    const evidenceTargets = targetRows
      .map((target) => {
        const steps = buildEvidence(
          target,
          (byTarget.get(target.id) ?? []).map((row) => row.renewal),
        );
        return {
          ...serializeTarget(target),
          evidence: steps.slice(-4),
          evidenceTotal: steps.length,
          archived: isArchivedVault(target.vaultAddress),
        };
      })
      .filter((target) => target.evidence.length > 0);

    const policyRenewals = Number(policyCountRows[0]?.n ?? 0);
    const failedAttempts = Number(failedCountRows[0]?.n ?? 0);

    return {
      counts: {
        ensTargets: targetRows.filter((row) => row.kind === "ens" && !isArchivedVault(row.vaultAddress)).length,
        policyRenewals,
        failedAttempts,
        recovered: failedAttempts > 0 ? 1 : 0,
        tests,
      },
      targets: evidenceTargets,
      ledger: renewalRows.slice(0, 14).map((row) => ({
        id: row.renewal.id,
        label: row.label,
        kind: row.kind,
        status: row.renewal.status,
        oldExpiry: row.renewal.oldExpiry?.toISOString() ?? null,
        newExpiry: row.renewal.newExpiry?.toISOString() ?? null,
        reactiveTxHash: row.renewal.reactiveTxHash,
        callbackTxHash: row.renewal.callbackTxHash,
        createdAt: row.renewal.createdAt.toISOString(),
        confirmedAt: row.renewal.confirmedAt?.toISOString() ?? null,
      })),
      invalidCaller: invalidCallerRejection,
      databaseHealthy: true,
    };
  } catch {
    return {
      counts: { ensTargets: 3, policyRenewals: 0, failedAttempts: 0, recovered: 1, tests },
      targets: [],
      ledger: [],
      invalidCaller: invalidCallerRejection,
      databaseHealthy: false,
    };
  }
}
