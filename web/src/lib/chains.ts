import { defineChain } from "viem";

const sepoliaRpc = process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
const lasnaRpc = process.env.LASNA_RPC_URL ?? "https://lasna-rpc.rnk.dev/";

export const sepolia = defineChain({
  id: 11155111,
  name: "Ethereum Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [sepoliaRpc] } },
  blockExplorers: {
    default: { name: "Etherscan Sepolia", url: "https://sepolia.etherscan.io" },
  },
  testnet: true,
});

export const lasna = defineChain({
  id: 5318007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "Lasna REACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: [lasnaRpc] } },
  blockExplorers: {
    default: { name: "Reactscan Lasna", url: "https://lasna.reactscan.net" },
  },
  testnet: true,
});

export const chains = { sepolia, lasna } as const;
export type ChainKey = keyof typeof chains;

export function explorerTx(chainId: number, hash: `0x${string}`): string {
  if (chainId === sepolia.id) return `${sepolia.blockExplorers.default.url}/tx/${hash}`;
  if (chainId === lasna.id) return `${lasna.blockExplorers.default.url}/tx/${hash}`;
  return "";
}

export function explorerAddress(chainId: number, address: string): string {
  if (chainId === sepolia.id) return `${sepolia.blockExplorers.default.url}/address/${address}`;
  if (chainId === lasna.id) return `${lasna.blockExplorers.default.url}/address/${address}`;
  return "";
}
