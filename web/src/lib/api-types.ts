export type ApiTarget = {
  id: string;
  chainId: number;
  vaultAddress: string;
  targetId: string;
  owner: string;
  guardian: string | null;
  adapter: string;
  targetKey: string;
  kind: string;
  label: string;
  asset: string;
  expiry: string;
  renewalWindow: number;
  renewalDuration: number;
  minRenewalInterval: number;
  gracePeriod: number;
  maxCost: string;
  balance: string;
  status: string;
  active: boolean;
  cancelled: boolean;
  lastRenewedAt: string | null;
  lastRenewedExpiry: string | null;
  createdTxHash: string;
  createdBlock: number;
  updatedBlock: number;
  createdAt: string;
  updatedAt: string;
  archived?: boolean;
  explorer?: string;
};

export type ApiRenewal = {
  id: string;
  targetId: string;
  cycleExpiry: string | null;
  status: string;
  reason: string | null;
  amount: string | null;
  originTxHash: string | null;
  reactiveTxHash: string | null;
  reactiveBlock: number | null;
  callbackTxHash: string | null;
  callbackBlock: number | null;
  oldExpiry: string | null;
  newExpiry: string | null;
  createdAt: string;
  confirmedAt: string | null;
};

export type ApiLiveTarget = {
  owner: string;
  expiry: string | null;
  active: boolean;
  cancelled: boolean;
  ownershipChanged: boolean;
  balance: string;
  balanceFormatted: string;
  assetSymbol: string;
  quoteCost: string | null;
  quoteCostFormatted: string | null;
  targetKey: string;
  adapter: string;
  lastRenewedAt: string | null;
  lastRenewedExpiry: string | null;
  reactiveNextCheck: string | null;
  reactivePending: boolean;
  reactiveFailureCount: number;
  reactiveDebt: string;
  reactiveReserve: string;
  reactiveBalance: string;
  callbackDebt: string;
  callbackReserve: string;
  callbackBalance: string;
  graceDeadline: string | null;
  status: string;
  warnings: string[];
};

export type ApiEvidenceStep = {
  chainId: number;
  chain: string;
  label: string;
  txHash: string;
  explorerUrl: string;
  timestamp: string | null;
  status: "confirmed" | "failed" | "requested" | "info";
  details: Record<string, unknown>;
};

export type ApiTargetDetail = {
  target: ApiTarget;
  live: ApiLiveTarget | null;
  liveError: string | null;
  renewals: ApiRenewal[];
  events: Array<{
    id: string;
    chainId: number;
    txHash: string;
    logIndex: number;
    blockNumber: number;
    blockTimestamp: string | null;
    contractAddress: string;
    eventName: string;
    targetId: string | null;
    payload: Record<string, unknown>;
  }>;
  evidence: ApiEvidenceStep[];
};

export type ApiConfig = {
  product: string;
  networkMode: string;
  chains: Record<string, { id: number; name: string; explorer: string }>;
  addresses: {
    vault: string | null;
    reactive: string | null;
    policy: string | null;
    ensAdapter: string | null;
    ensV2Adapter: string | null;
    ensV2Registrar: string;
    ensV2Registry: string;
    ensPaymentToken: string;
    ethReserve: string | null;
    usdc: string;
    callbackProxy: string;
    lasnaSystem: string;
  };
  features: Record<string, boolean>;
};
