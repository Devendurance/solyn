import { NextResponse } from "next/server";

import { configuredAddresses, deployBlocks } from "@/lib/contracts";
import { lasna, sepolia } from "@/lib/chains";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    product: "Solyn",
    networkMode: "testnet",
    chains: {
      sepolia: {
        id: sepolia.id,
        name: sepolia.name,
        explorer: sepolia.blockExplorers.default.url,
      },
      lasna: {
        id: lasna.id,
        name: lasna.name,
        explorer: lasna.blockExplorers.default.url,
      },
    },
    addresses: configuredAddresses(),
    deployBlocks,
    features: {
      ens: true,
      policy: true,
      indexer: true,
      frontend: true,
      v2Live: true,
      v2Staging: true,
    },
  });
}
