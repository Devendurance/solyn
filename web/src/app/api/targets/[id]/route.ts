import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { events, renewals, targets } from "@/db/schema";
import { buildEvidence } from "@/lib/evidence";
import { isArchivedVault } from "@/lib/contracts";
import { readLiveTarget } from "@/lib/live";
import { serializeEvent, serializeRenewal, serializeTarget } from "@/lib/serialize";
import { sepolia } from "@/lib/chains";
import { explorerAddress } from "@/lib/chains";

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

    const [renewalRows, eventRows] = await Promise.all([
      db.select().from(renewals).where(eq(renewals.targetId, targetId)).orderBy(desc(renewals.createdAt)).limit(100),
      db.select().from(events).where(eq(events.targetId, targetId)).orderBy(desc(events.blockNumber)).limit(100),
    ]);

    let live = null;
    let liveError: string | null = null;
    if (isArchivedVault(target.vaultAddress)) {
      liveError = "Archived V1 target. The stored evidence is shown instead of a live read.";
    } else {
      try {
        live = await readLiveTarget(target);
      } catch (error) {
        liveError = error instanceof Error ? error.message : "live read failed";
      }
    }

    return NextResponse.json({
      target: {
        ...serializeTarget(target),
        archived: isArchivedVault(target.vaultAddress),
        explorer: explorerAddress(sepolia.id, target.vaultAddress),
      },
      live,
      liveError,
      renewals: renewalRows.map(serializeRenewal),
      events: eventRows.map(serializeEvent),
      evidence: buildEvidence(target, renewalRows),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed to load target" },
      { status: 500 },
    );
  }
}
