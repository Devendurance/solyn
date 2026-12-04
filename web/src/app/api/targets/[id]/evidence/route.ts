import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { renewals, targets } from "@/db/schema";
import { buildEvidence } from "@/lib/evidence";
import { serializeTarget } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const targetId = decodeURIComponent(id);
    const db = getDb();

    const targetRows = await db.select().from(targets).where(eq(targets.id, targetId)).limit(1);
    const target = targetRows[0];
    if (!target) {
      return NextResponse.json({ error: "target not found" }, { status: 404 });
    }

    const renewalRows = await db
      .select()
      .from(renewals)
      .where(eq(renewals.targetId, targetId))
      .orderBy(desc(renewals.createdAt))
      .limit(100);

    return NextResponse.json({
      target: serializeTarget(target),
      evidence: buildEvidence(target, renewalRows),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed to load evidence" },
      { status: 500 },
    );
  }
}
