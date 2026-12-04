import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { sepolia } from "../src/lib/chains";

config({ path: ".env.local" });

const ROOT = join(process.cwd(), "..");
const vault = process.env.SOLYN_VAULT_ADDRESS;
const reactive = process.env.SOLYN_REACTIVE_ADDRESS;
const targetId = BigInt(process.env.REJECTION_TARGET_ID ?? "1");

if (!vault || !reactive) throw new Error("vault or reactive address is not configured");

const key = readFileSync(join(ROOT, ".keys", "deployer.key"), "utf8").trim();
const account = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as `0x${string}`);
const publicClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});
const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

const abi = parseAbi(["function checkAndRenew(address reactive_, uint256 targetId)"]);

async function main() {
  let simulationError: string | null = null;
  try {
    await publicClient.simulateContract({
      account,
      address: vault as `0x${string}`,
      abi,
      functionName: "checkAndRenew",
      args: [reactive as `0x${string}`, targetId],
    });
  } catch (error) {
    simulationError = error instanceof Error ? error.message : String(error);
  }

  const hash = await walletClient.writeContract({
    chain: sepolia,
    address: vault as `0x${string}`,
    abi,
    functionName: "checkAndRenew",
    args: [reactive as `0x${string}`, targetId],
    gas: 200_000n,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  const report = {
    generatedAt: new Date().toISOString(),
    chainId: sepolia.id,
    contract: vault,
    reactive,
    targetId: targetId.toString(),
    caller: account.address,
    function: "checkAndRenew(address,uint256)",
    transactionHash: hash,
    explorer: `https://sepolia.etherscan.io/tx/${hash}`,
    blockNumber: Number(receipt.blockNumber),
    status: receipt.status,
    expected: "reverted",
    simulationError,
    note:
      "Direct EOA call to the vault callback. It is not the callback proxy, so the vault must reject it. This is the public invalid-caller rejection.",
  };

  mkdirSync(join(ROOT, "evidence"), { recursive: true });
  writeFileSync(join(ROOT, "evidence", "rejections.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (receipt.status !== "reverted") {
    throw new Error("The invalid caller unexpectedly succeeded.");
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
