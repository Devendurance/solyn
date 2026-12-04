import { createPublicClient, http } from "viem";

import { lasna, sepolia } from "@/lib/chains";

export const sepoliaPublicClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

export const lasnaPublicClient = createPublicClient({
  chain: lasna,
  transport: http("https://lasna-rpc.rnk.dev/"),
});
