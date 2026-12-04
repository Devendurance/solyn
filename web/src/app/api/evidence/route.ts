import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";

import { getDb } from "@/db/client";
import { renewals, targets } from "@/db/schema";
import { buildEvidence } from "@/lib/evidence";
import { serializeRenewal, serializeTarget } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const [targetRows, renewalRows] = await Promise.all([
      db.select().from(targets).orderBy(desc(targets.updatedAt)).limit(25),
      db.select().from(renewals).orderBy(desc(renewals.createdAt)).limit(100),
    ]);

    const byTarget = new Map<string, typeof renewalRows>();
    for (const renewal of renewalRows) {
      const list = byTarget.get(renewal.targetId) ?? [];
      list.push(renewal);
      byTarget.set(renewal.targetId, list);
    }

    return NextResponse.json({
      targets: targetRows.map((target) => ({
        ...serializeTarget(target),
        evidence: buildEvidence(target, byTarget.get(target.id) ?? []),
      })),
      renewals: renewalRows.map(serializeRenewal),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed to load evidence" },
      { status: 500 },
    );
  }
}
