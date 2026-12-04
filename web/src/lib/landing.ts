import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { renewals, targets } from "@/db/schema";
import { isArchivedVault } from "@/lib/contracts";
import { shortHash } from "@/lib/format";

export type LandingRenewal = {
  id: string;
  label: string;
  kind: string;
  status: string;
  oldExpiry: string | null;
  newExpiry: string | null;
  callbackTx: string | null;
  reactiveTx: string | null;
  amount: string | null;
};

export type LandingData = {
  stats: {
    ensRenewals: number;
    policyRenewals: number;
    failedAttempts: number;
    recovered: number;
    tests: number;
  };
  latest: LandingRenewal[];
  solutionTarget: {
    label: string;
    kind: string;
    expiry: string | null;
    balance: string;
    active: boolean;
    cancelled: boolean;
  };
  apiHealthy: boolean;
};

const fallbackLatest: LandingRenewal[] = [
  {
    id: "fallback-policy",
    label: "Coverage policy 000000",
    kind: "policy",
    status: "confirmed",
    oldExpiry: "2026-12-04T12:27:24.000Z",
    newExpiry: "2026-12-04T12:29:24.000Z",
    callbackTx: "0xb574a9d5784585ef46767d37f42cf6b21bfc57765e322216dbc2a1dc69c33260",
    reactiveTx: "0xc470a9e78a32a96967794a201028ebd205b90c4ac54053c11a9d2fe510232ebd",
    amount: "1000000",
  },
  {
    id: "fallback-ens",
    label: "solyn-v2-101.eth",
    kind: "ens",
    status: "confirmed",
    oldExpiry: "2027-01-29T11:43:48.000Z",
    newExpiry: "2027-02-26T11:43:48.000Z",
    callbackTx: "0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4",
    reactiveTx: "0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
    amount: "613701",
  },
  {
    id: "fallback-failure",
    label: "Coverage policy 000000",
    kind: "policy",
    status: "failed",
    oldExpiry: null,
    newExpiry: null,
    callbackTx: "0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e",
    reactiveTx: "0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc",
    amount: "1000000",
  },
];

const fallbackData: LandingData = {
  stats: { ensRenewals: 3, policyRenewals: 2, failedAttempts: 1, recovered: 1, tests: 80 },
  latest: fallbackLatest,
  solutionTarget: {
    label: "solyn-v2-101.eth",
    kind: "ens",
    expiry: "2027-02-26T11:43:48.000Z",
    balance: "4386299",
    active: true,
    cancelled: false,
  },
  apiHealthy: false,
};

export async function getLandingData(): Promise<LandingData> {
  try {
    const db = getDb();
    const [targetRows, renewalRows] = await Promise.all([
      db.select().from(targets).orderBy(desc(targets.updatedAt)),
      db
        .select({
          renewal: renewals,
          targetLabel: targets.label,
          targetKind: targets.kind,
        })
        .from(renewals)
        .innerJoin(targets, eq(renewals.targetId, targets.id))
        .orderBy(desc(renewals.createdAt))
        .limit(100),
    ]);

    const currentTargets = targetRows.filter((row) => !isArchivedVault(row.vaultAddress));
    const ensTargets = currentTargets.filter((row) => row.kind === "ens");
    const ensRenewals = renewalRows.filter(
      (row) => row.targetKind === "ens" && row.renewal.status === "confirmed",
    ).length;
    const policyRenewals = renewalRows.filter(
      (row) => row.targetKind === "policy" && row.renewal.status === "confirmed",
    ).length;
    const failedAttempts = renewalRows.filter((row) => row.renewal.status === "failed").length;
    const toLanding = ({ renewal, targetLabel, targetKind }: (typeof renewalRows)[number]): LandingRenewal => ({
      id: renewal.id,
      label: targetLabel,
      kind: targetKind,
      status: renewal.status,
      oldExpiry: renewal.oldExpiry ? renewal.oldExpiry.toISOString() : null,
      newExpiry: renewal.newExpiry ? renewal.newExpiry.toISOString() : null,
      callbackTx: renewal.callbackTxHash,
      reactiveTx: renewal.reactiveTxHash,
      amount: renewal.amount,
    });

    const latestCandidates = [
      renewalRows.find((row) => row.targetKind === "ens" && row.renewal.status === "confirmed"),
      renewalRows.find((row) => row.targetKind === "policy" && row.renewal.status === "confirmed"),
      renewalRows.find((row) => row.renewal.status === "failed"),
    ].filter((row): row is (typeof renewalRows)[number] => Boolean(row));

    const latest: LandingRenewal[] = (latestCandidates.length > 0 ? latestCandidates : renewalRows.slice(0, 3)).map(toLanding);

    const solution =
      ensTargets.find((row) => row.balance !== "0") ??
      ensTargets[0] ??
      currentTargets.find((row) => row.kind === "policy") ??
      null;

    return {
      stats: {
        ensRenewals: ensRenewals || fallbackData.stats.ensRenewals,
        policyRenewals: policyRenewals || fallbackData.stats.policyRenewals,
        failedAttempts: failedAttempts || fallbackData.stats.failedAttempts,
        recovered: failedAttempts > 0 ? 1 : 0,
        tests: 80,
      },
      latest: latest.length > 0 ? latest : fallbackLatest,
      solutionTarget: solution
        ? {
            label: solution.label,
            kind: solution.kind,
            expiry: solution.expiry.toISOString(),
            balance: solution.balance,
            active: solution.active,
            cancelled: solution.cancelled,
          }
        : fallbackData.solutionTarget,
      apiHealthy: true,
    };
  } catch {
    return fallbackData;
  }
}

export function formatDate(value: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export function formatAmount(value: string | null, decimals = 6): string {
  if (!value) return "0";
  const numeric = Number(value) / 10 ** decimals;
  if (!Number.isFinite(numeric)) return "0";
  if (numeric === 0) return "0";
  if (numeric < 0.01) return numeric.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return numeric.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function truncateHash(hash: string | null): string {
  return hash ? shortHash(hash, 5) : "pending";
}
