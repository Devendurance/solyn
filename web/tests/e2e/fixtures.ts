import type { Page } from "@playwright/test";

import type { ApiConfig, ApiEvidenceStep, ApiLiveTarget, ApiTarget, ApiTargetDetail } from "../../src/lib/api-types";

const vault = "0xb94f900f2a025078e759799d6b35c33d1543f044";
const owner = "0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90";
const ensAdapter = "0x042e43a3af79dfee0baf730087514b9f82ae1e96";
const ensToken = "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e";

export const target: ApiTarget = {
  id: `11155111:${vault}:1`,
  chainId: 11155111,
  vaultAddress: vault,
  targetId: "1",
  owner,
  guardian: null,
  adapter: ensAdapter,
  targetKey: "0x0000000000000000000000000000000000000000000000000000000000000001",
  kind: "ens",
  label: "solyn-v2-101.eth",
  asset: ensToken,
  expiry: "2027-02-26T11:43:48.000Z",
  renewalWindow: 5_184_000,
  renewalDuration: 2_419_200,
  minRenewalInterval: 2_332_800,
  gracePeriod: 2_419_200,
  maxCost: "5000000",
  balance: "4386299",
  status: "renewed",
  active: true,
  cancelled: false,
  lastRenewedAt: "2026-12-04T12:07:12.000Z",
  lastRenewedExpiry: "2027-02-26T11:43:48.000Z",
  createdTxHash: "0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb",
  createdBlock: 12269362,
  updatedBlock: 12269406,
  createdAt: "2026-12-04T11:43:48.000Z",
  updatedAt: "2026-12-04T12:07:12.000Z",
  explorer: `https://sepolia.etherscan.io/address/${vault}`,
};

export const live: ApiLiveTarget = {
  owner,
  expiry: target.expiry,
  active: true,
  cancelled: false,
  ownershipChanged: false,
  balance: target.balance,
  balanceFormatted: "4.386299",
  assetSymbol: "USDC",
  quoteCost: "613701",
  quoteCostFormatted: "0.613701",
  targetKey: target.targetKey,
  adapter: ensAdapter,
  lastRenewedAt: target.lastRenewedAt,
  lastRenewedExpiry: target.lastRenewedExpiry,
  reactiveNextCheck: "2027-01-01T11:52:00.000Z",
  reactivePending: false,
  reactiveFailureCount: 0,
  reactiveDebt: "0",
  reactiveReserve: "4494900000000000000",
  reactiveBalance: "0",
  callbackDebt: "0",
  callbackReserve: "20000000000000000",
  callbackBalance: "0",
  graceDeadline: "2027-03-26T11:43:48.000Z",
  status: "active",
  warnings: [],
};

export const evidence: ApiEvidenceStep[] = [
  {
    chainId: 11155111,
    chain: "Ethereum Sepolia",
    label: "Target added",
    txHash: target.createdTxHash,
    explorerUrl: `https://sepolia.etherscan.io/tx/${target.createdTxHash}`,
    timestamp: target.createdAt,
    status: "confirmed",
    details: { targetId: "1", owner },
  },
  {
    chainId: 5318007,
    chain: "Reactive Lasna",
    label: "Reactive check requested",
    txHash: "0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
    explorerUrl: "https://lasna.reactscan.net/tx/0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
    timestamp: "2026-12-04T12:07:00.000Z",
    status: "requested",
    details: { reason: "due", cycleExpiry: "2027-01-29T11:52:00.000Z" },
  },
  {
    chainId: 11155111,
    chain: "Ethereum Sepolia",
    label: "Renewal callback confirmed",
    txHash: "0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4",
    explorerUrl: "https://sepolia.etherscan.io/tx/0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4",
    timestamp: "2026-12-04T12:07:12.000Z",
    status: "confirmed",
    details: {
      amount: "613701",
      oldExpiry: "2027-01-29T11:43:48.000Z",
      newExpiry: "2027-02-26T11:43:48.000Z",
    },
  },
];

export const detail: ApiTargetDetail = {
  target,
  live,
  liveError: null,
  renewals: [
    {
      id: "renewal-1",
      targetId: target.id,
      cycleExpiry: "2027-01-29T11:43:48.000Z",
      status: "confirmed",
      reason: null,
      amount: "613701",
      originTxHash: null,
      reactiveTxHash: "0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6",
      reactiveBlock: 9932101,
      callbackTxHash: "0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4",
      callbackBlock: 12269406,
      oldExpiry: "2027-01-29T11:43:48.000Z",
      newExpiry: "2027-02-26T11:43:48.000Z",
      createdAt: "2026-12-04T12:07:00.000Z",
      confirmedAt: "2026-12-04T12:07:12.000Z",
    },
  ],
  events: [],
  evidence,
};

export const config: ApiConfig = {
  product: "Solyn",
  networkMode: "testnet",
  chains: {
    sepolia: { id: 11155111, name: "Ethereum Sepolia", explorer: "https://sepolia.etherscan.io" },
    lasna: { id: 5318007, name: "Reactive Lasna", explorer: "https://lasna.reactscan.net" },
  },
  addresses: {
    vault,
    reactive: "0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974",
    policy: "0x6a947b418493688ab24d348b691fdf5196cb541a",
    ensAdapter: null,
    ensV2Adapter: ensAdapter,
    ensV2Registrar: "0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca",
    ensV2Registry: "0x657ea849311d3d5823348dded7c2aaafb3ede09e",
    ensPaymentToken: ensToken,
    ethReserve: "0x417332f25f55f5996cb1fe3ca9a655b42573da78",
    usdc: "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8",
    callbackProxy: "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4",
    lasnaSystem: "0x8888888888888888888888888888888888888888",
  },
  features: { ens: true, policy: true, indexer: true, frontend: true, v2Live: true, v2Staging: true },
};

export const renewals = [
  {
    ...detail.renewals[0],
    target: { id: target.id, label: target.label, kind: target.kind },
  },
];

export async function mockApis(page: Page) {
  await page.route("**/api/config", (route) => route.fulfill({ json: config }));
  await page.route("**/api/renewals", (route) => route.fulfill({ json: { renewals } }));
  await page.route("**/api/targets", (route) => route.fulfill({ json: { targets: [target] } }));
  await page.route("**/api/targets/*", (route) => route.fulfill({ json: detail }));
}
