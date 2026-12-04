"use client";

import type { Account, AddEthereumChainParameter, Chain, EIP1193Provider, Transport, WalletClient } from "viem";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createWalletClient, custom } from "viem";

import { lasna, sepolia } from "@/lib/chains";

type EthereumProvider = EIP1193Provider & {
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

type WalletContextValue = {
  address: `0x${string}` | null;
  chainId: number | null;
  isConnecting: boolean;
  error: string | null;
  isSepolia: boolean;
  isLasna: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToSepolia: () => Promise<void>;
  switchToLasna: () => Promise<void>;
  getWalletClient: () => WalletClient<Transport, Chain, Account> | null;
  getLasnaWalletClient: () => WalletClient<Transport, Chain, Account> | null;
};

const WalletContext = createContext<WalletContextValue | null>(null);


function parseChainId(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Number.parseInt(value, 16);
  return Number.isFinite(parsed) ? parsed : null;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<`0x${string}` | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readState = useCallback(async (provider: EthereumProvider) => {
    const [accounts, currentChain] = await Promise.all([
      provider.request({ method: "eth_accounts" }),
      provider.request({ method: "eth_chainId" }),
    ]);
    const list = accounts as string[];
    setAddress(list.length > 0 ? (list[0] as `0x${string}`) : null);
    setChainId(parseChainId(currentChain));
  }, []);

  useEffect(() => {
    const provider = window.ethereum;
    if (!provider) return;

    readState(provider).catch(() => {
      // Silent restore is best effort. The user can still connect manually.
    });

    const onAccounts = (accounts: unknown) => {
      const list = accounts as string[];
      setAddress(list.length > 0 ? (list[0] as `0x${string}`) : null);
    };
    const onChain = (next: unknown) => setChainId(parseChainId(next));

    provider.on?.("accountsChanged", onAccounts);
    provider.on?.("chainChanged", onChain);

    return () => {
      provider.removeListener?.("accountsChanged", onAccounts);
      provider.removeListener?.("chainChanged", onChain);
    };
  }, [readState]);

  const switchToChain = useCallback(async (chainId: number, params: Omit<AddEthereumChainParameter, "chainId">) => {
    const provider = window.ethereum;
    if (!provider) throw new Error("No Ethereum wallet found.");
    const hex = `0x${chainId.toString(16)}`;
    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: hex }],
      });
    } catch (switchError) {
      const code = (switchError as { code?: number }).code;
      if (code !== 4902) throw switchError;
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [{ ...params, chainId: hex }],
      });
    }
  }, []);

  const switchToSepolia = useCallback(async () => {
    await switchToChain(sepolia.id, {
      chainName: "Ethereum Sepolia",
      nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
      rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
      blockExplorerUrls: ["https://sepolia.etherscan.io"],
    });
  }, [switchToChain]);

  const switchToLasna = useCallback(async () => {
    await switchToChain(lasna.id, {
      chainName: "Reactive Lasna",
      nativeCurrency: { name: "Lasna REACT", symbol: "lREACT", decimals: 18 },
      rpcUrls: ["https://lasna-rpc.rnk.dev/"],
      blockExplorerUrls: ["https://lasna.reactscan.net"],
    });
  }, [switchToChain]);

  const connect = useCallback(async () => {
    setError(null);
    const provider = window.ethereum;
    if (!provider) {
      setError("Install MetaMask or another Ethereum wallet to continue.");
      return;
    }

    setIsConnecting(true);
    try {
      const accounts = (await provider.request({ method: "eth_requestAccounts" })) as string[];
      const currentChain = await provider.request({ method: "eth_chainId" });
      setAddress(accounts.length > 0 ? (accounts[0] as `0x${string}`) : null);
      setChainId(parseChainId(currentChain));
      if (parseChainId(currentChain) !== sepolia.id) {
        await switchToSepolia();
        setChainId(sepolia.id);
      }
    } catch (connectError) {
      setError(connectError instanceof Error ? connectError.message : "Wallet connection failed.");
    } finally {
      setIsConnecting(false);
    }
  }, [switchToSepolia]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
  }, []);

  const getWalletClient = useCallback(() => {
    const provider = window.ethereum;
    if (!provider || !address) return null;
    return createWalletClient({
      account: address,
      chain: sepolia,
      transport: custom(provider),
    }) as WalletClient<Transport, Chain, Account>;
  }, [address]);

  const getLasnaWalletClient = useCallback(() => {
    const provider = window.ethereum;
    if (!provider || !address) return null;
    return createWalletClient({
      account: address,
      chain: lasna,
      transport: custom(provider),
    }) as WalletClient<Transport, Chain, Account>;
  }, [address]);

  const value = useMemo<WalletContextValue>(
    () => ({
      address,
      chainId,
      isConnecting,
      error,
      isSepolia: chainId === sepolia.id,
      isLasna: chainId === lasna.id,
      connect,
      disconnect,
      switchToSepolia,
      switchToLasna,
      getWalletClient,
      getLasnaWalletClient,
    }),
    [
      address,
      chainId,
      isConnecting,
      error,
      connect,
      disconnect,
      switchToSepolia,
      switchToLasna,
      getWalletClient,
      getLasnaWalletClient,
    ],
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) throw new Error("useWallet must be used inside WalletProvider");
  return context;
}
