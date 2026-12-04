import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { targets } from "@/db/schema";
import { sepolia } from "@/lib/chains";
import { explorerAddress } from "@/lib/chains";
import { serializeTarget } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const db = getDb();
    const owner = new URL(request.url).searchParams.get("owner");
    const rows = owner
      ? await db
          .select()
          .from(targets)
          .where(eq(targets.owner, owner.toLowerCase()))
          .orderBy(desc(targets.updatedAt))
          .limit(50)
      : await db.select().from(targets).orderBy(desc(targets.updatedAt)).limit(50);

    return NextResponse.json({
      targets: rows.map((row) => ({
        ...serializeTarget(row),
        explorer: explorerAddress(sepolia.id, row.vaultAddress),
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed to load targets" },
      { status: 500 },
    );
  }
}
