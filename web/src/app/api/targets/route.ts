import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { targets } from "@/db/schema";
import { sepolia } from "@/lib/chains";
import { explorerAddress } from "@/lib/chains";
import { addresses, isArchivedVault } from "@/lib/contracts";
import { serializeTarget } from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const db = getDb();
    const params = new URL(request.url).searchParams;
    const owner = params.get("owner");
    const includeArchived = params.get("includeArchived") === "1";
    const currentVault = addresses.sepolia.vault;

    const conditions = [];
    if (owner) conditions.push(eq(targets.owner, owner.toLowerCase()));
    if (!includeArchived && currentVault) {
      conditions.push(eq(targets.vaultAddress, currentVault.toLowerCase()));
    }

    const query = db.select().from(targets);
    const rows = conditions.length
      ? await query
          .where(and(...conditions))
          .orderBy(desc(targets.updatedAt))
          .limit(50)
      : await query.orderBy(desc(targets.updatedAt)).limit(50);

    return NextResponse.json({
      targets: rows.map((row) => ({
        ...serializeTarget(row),
        archived: isArchivedVault(row.vaultAddress),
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
