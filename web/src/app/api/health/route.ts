import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";

import { getDb } from "@/db/client";
import { indexerState } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    await db.execute(sql`select 1`);
    const states = await db.select().from(indexerState);

    return NextResponse.json({
      ok: true,
      database: "ok",
      indexer: states.map((state) => ({
        chainId: state.chainId,
        contractAddress: state.contractAddress,
        lastBlock: state.lastBlock,
        updatedAt: state.updatedAt.toISOString(),
      })),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "health check failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    );
  }
}
