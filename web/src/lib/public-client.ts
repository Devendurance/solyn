import { createPublicClient, http } from "viem";

import { sepolia } from "@/lib/chains";

export const sepoliaPublicClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});
