import type { Abi } from "viem";

import { addresses, deployBlocks } from "../lib/contracts";
import { policyEvents, reactiveEvents, vaultEvents } from "../lib/abi";
import { lasna, sepolia } from "../lib/chains";

export type IndexedContractKey = "vault" | "reactive" | "policy";

export interface IndexedContract {
  key: IndexedContractKey;
  chainId: number;
  chainName: "sepolia" | "lasna";
  address: `0x${string}`;
  fromBlock: number;
  events: Abi;
}

export function indexedContracts(): IndexedContract[] {
  const contracts: IndexedContract[] = [];

  if (addresses.lasna.reactive) {
    contracts.push({
      key: "reactive",
      chainId: lasna.id,
      chainName: "lasna",
      address: addresses.lasna.reactive,
      fromBlock: deployBlocks.lasnaReactive,
      events: reactiveEvents,
    });
  }

  if (addresses.sepolia.vault) {
    contracts.push({
      key: "vault",
      chainId: sepolia.id,
      chainName: "sepolia",
      address: addresses.sepolia.vault,
      fromBlock: deployBlocks.sepoliaVault,
      events: vaultEvents,
    });
  }

  if (addresses.sepolia.policy) {
    contracts.push({
      key: "policy",
      chainId: sepolia.id,
      chainName: "sepolia",
      address: addresses.sepolia.policy,
      fromBlock: deployBlocks.sepoliaPolicy,
      events: policyEvents,
    });
  }

  return contracts;
}
