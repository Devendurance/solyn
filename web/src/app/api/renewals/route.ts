import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { renewals, targets } from "@/db/schema";
import { serializeRenewal } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const rows = await db
      .select({
        renewal: renewals,
        targetId: targets.id,
        targetLabel: targets.label,
        targetKind: targets.kind,
      })
      .from(renewals)
      .innerJoin(targets, eq(renewals.targetId, targets.id))
      .orderBy(desc(renewals.createdAt))
      .limit(100);

    return NextResponse.json({
      renewals: rows.map((row) => ({
        ...serializeRenewal(row.renewal),
        target: { id: row.targetId, label: row.targetLabel, kind: row.targetKind },
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed to load renewals" },
      { status: 500 },
    );
  }
}
