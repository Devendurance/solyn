import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { chromium } from "@playwright/test";
import { createPublicClient, createWalletClient, http, parseAbi, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { sepolia } from "../src/lib/chains";

config({ path: ".env.local" });

const ROOT = join(process.cwd(), "..");
const BASE_URL = process.env.E2E_BASE_URL ?? "https://trysolyn.vercel.app";
const targetId = BigInt(process.env.E2E_TARGET_ID ?? "2");
const amount = process.env.E2E_DEPOSIT_AMOUNT ?? "0.5";
const expectedDelta = parseUnits(amount, 6);
const key = readFileSync(join(ROOT, ".keys", "deployer.key"), "utf8").trim();
const account = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as `0x${string}`);
const vault = (process.env.SOLYN_VAULT_ADDRESS ?? "0xb94f900f2a025078e759799d6b35c33d1543f044") as `0x${string}`;

const publicClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});
const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

const vaultAbi = parseAbi([
  "function targetBalance(uint256 targetId) view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targets(uint256 targetId) view returns (address owner, address guardian, address adapter, bytes32 targetKey, address asset, uint256 expiry, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, uint256 balance, uint256 lastRenewedAt, uint256 lastRenewedExpiry, bool active, bool cancelled, bytes data)",
]);

const transactions: `0x${string}`[] = [];

async function main() {
  const before = await publicClient.readContract({
    address: vault,
    abi: vaultAbi,
    functionName: "targetBalance",
    args: [targetId],
  });
  const target = await publicClient.readContract({
    address: vault,
    abi: vaultAbi,
    functionName: "targets",
    args: [targetId],
  });
  if (target[0].toLowerCase() !== account.address.toLowerCase()) {
    throw new Error(`target ${targetId} is not owned by ${account.address}`);
  }

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
      console.log("CONSOLE ERROR", message.text());
    }
  });
  page.on("pageerror", (error) => {
    errors.push(error.message);
    console.log("PAGE ERROR", error.message);
  });

  await page.exposeFunction("__solynSignTransaction", async (tx: Record<string, string>) => {
    const hash = await walletClient.sendTransaction({
      chain: sepolia,
      to: tx.to as `0x${string}`,
      data: tx.data as `0x${string}`,
      value: tx.value ? BigInt(tx.value) : 0n,
      gas: tx.gas ? BigInt(tx.gas) : undefined,
    });
    transactions.push(hash);
    return hash;
  });

  await page.addInitScript(`
    (() => {
      const address = ${JSON.stringify(account.address)};
      const provider = {
        request: async ({ method, params }) => {
          if (method === "eth_accounts") return [];
          if (method === "eth_requestAccounts") return [address];
          if (method === "eth_chainId") return "0xaa36a7";
          if (method === "wallet_switchEthereumChain") return null;
          if (method === "wallet_addEthereumChain") return null;
          if (method === "eth_sendTransaction") return await window.__solynSignTransaction((params || [])[0]);
          if (method === "eth_estimateGas") return "0x30d40";
          if (method === "eth_gasPrice") return "0x3b9aca00";
          if (method === "eth_getTransactionCount") return "0x0";
          if (method === "eth_blockNumber") return "0x0";
          return null;
        },
        on: () => undefined,
        removeListener: () => undefined,
      };
      window.ethereum = provider;
    })();
  `);

  console.log("opening the deployed app");
  await page.goto(`${BASE_URL}/app`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".target-row", { timeout: 20_000 });
  console.log("connecting the wallet shim", await page.locator(".wallet-button").innerText());
  await page.locator(".wallet-button").click();
  await page.waitForTimeout(2000);
  console.log("wallet after click", await page.locator(".wallet-button").innerText());
  await page.waitForFunction(
    () => document.querySelector(".wallet-button")?.textContent?.includes("0x"),
    undefined,
    { timeout: 20_000 },
  );
  console.log("selecting target", targetId.toString());
  await page.locator(".target-row").filter({ hasText: "solyn-v2-202.eth" }).first().click();
  await page.waitForSelector(".detail-title", { timeout: 20_000 });
  await page.getByRole("button", { name: "Add funds" }).click();
  await page.locator('input[id^="amount-"]').fill(amount);
  console.log("submitting the deposit");
  await page.getByRole("button", { name: "Deposit", exact: true }).click();

  await page.waitForFunction(
    () => document.body.innerText.includes("Deposit confirmed") || document.body.innerText.includes("Deposit failed"),
    undefined,
    { timeout: 120_000 },
  );

  let after = before;
  const balanceDeadline = Date.now() + 90_000;
  while (Date.now() < balanceDeadline) {
    after = await publicClient.readContract({
      address: vault,
      abi: vaultAbi,
      functionName: "targetBalance",
      args: [targetId],
    });
    if (after - before === expectedDelta) break;
    await page.waitForTimeout(2_000);
  }

  await page.waitForTimeout(1_800);
  await page.screenshot({ path: join(ROOT, "evidence", "e2e-signed-deposit.png"), fullPage: false });
  await browser.close();

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    mode: "wallet-signed UI deposit",
    target: { targetId: targetId.toString(), label: "solyn-v2-202.eth", owner: target[0] },
    amount: `${amount} USDC`,
    beforeBalance: before.toString(),
    afterBalance: after.toString(),
    delta: (after - before).toString(),
    transactions: transactions.map((hash) => ({
      hash,
      explorer: `https://sepolia.etherscan.io/tx/${hash}`,
    })),
    status: after - before === expectedDelta ? "passed" : "review",
    note:
      "The deployed app UI initiated the approve and deposit. The browser used a local EIP-1193 shim backed by the deployer key; the key was never placed in the page. The transaction was signed and sent to Sepolia.",
    consoleErrors: errors,
  };

  mkdirSync(join(ROOT, "evidence"), { recursive: true });
  writeFileSync(join(ROOT, "evidence", "e2e-signed-deposit.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (report.status !== "passed") process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
