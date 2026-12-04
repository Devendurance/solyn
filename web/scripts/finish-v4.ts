import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  http,
  parseAbi,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

import { lasna, sepolia } from "../src/lib/chains";

config({ path: ".env.local" });

const ROOT = join(process.cwd(), "..");
const DEPLOYMENTS = join(ROOT, "deployments");
const ENV_FILE = join(process.cwd(), ".env.local");
const KEY_FILE = join(ROOT, ".keys", "deployer.key");

const V2_REGISTRAR = "0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca" as Address;
const V2_REGISTRY = "0x657ea849311d3d5823348dded7c2aaafb3ede09e" as Address;
const V2_PAYMENT = "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e" as Address;
const AAVE_USDC = "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8" as Address;
const CALLBACK_PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4" as Address;
const ENS_V2_ADAPTER = "0x042e43a3af79dfee0baf730087514b9f82ae1e96" as Address;
const POLICY = "0x6a947b418493688ab24d348b691fdf5196cb541a" as Address;
const VAULT = "0xb94f900f2a025078e759799d6b35c33d1543f044" as Address;
const RESERVE = "0x417332f25f55f5996cb1fe3ca9a655b42573da78" as Address;
const REACTIVE = "0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974" as Address;

const ENS_LABELS = ["solyn-v2-101", "solyn-v2-202", "solyn-v2-303"];
const ENS_WINDOW = 28n * 24n * 60n * 60n;
const ENS_DURATION = 28n * 24n * 60n * 60n;
const ENS_MIN_INTERVAL = 27n * 24n * 60n * 60n;
const ENS_GRACE = 28n * 24n * 60n * 60n;
const ENS_MAX_COST = 5_000_000n;
const ENS_DEPOSIT = 5_000_000n;
const POLICY_DEPOSIT = 8_000_000n;

const v2RegistryAbi = parseAbi([
  "function findTokenId(string label) view returns (uint256)",
  "function getExpiry(uint256 tokenId) view returns (uint64)",
  "function getOwner(uint256 tokenId) view returns (address)",
]);
const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
]);
const policyAbi = parseAbi(["function purchase() returns (bytes32)"]);
const vaultAbi = parseAbi([
  "function addTarget(address adapter, bytes32 targetKey, address asset, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, bytes data, address guardian) payable returns (uint256)",
  "function deposit(uint256 targetId, uint256 amount)",
  "function targetCount() view returns (uint256)",
]);

function key(): Hex {
  const raw = readFileSync(KEY_FILE, "utf8").trim();
  return (raw.startsWith("0x") ? raw : `0x${raw}`) as Hex;
}

function upsertEnv(values: Record<string, string>): void {
  const current = readFileSync(ENV_FILE, "utf8");
  const lines = current.split("\n");
  const seen = new Set<string>();
  const updated = lines.map((line) => {
    const match = /^([A-Z0-9_]+)=/.exec(line);
    if (!match) return line;
    const k = match[1];
    if (k && k in values) {
      seen.add(k);
      return `${k}=${values[k]}`;
    }
    return line;
  });
  for (const [k, value] of Object.entries(values)) {
    if (!seen.has(k)) updated.push(`${k}=${value}`);
  }
  writeFileSync(ENV_FILE, updated.join("\n"));
}

async function main() {
  const account = privateKeyToAccount(key());
  const sepoliaPublic = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaPublic = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });
  const sepoliaWallet = createWalletClient({ account, chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });

  console.log("vault target count", await sepoliaPublic.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetCount" }));

  const target2Balance = await sepoliaPublic.readContract({
    address: VAULT,
    abi: parseAbi(["function targetBalance(uint256) view returns (uint256)"]),
    functionName: "targetBalance",
    args: [2n],
  });
  if (target2Balance === 0n) {
    console.log("depositing into target 2 with retry");
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const hash = await sepoliaWallet.writeContract({
      address: VAULT,
      abi: vaultAbi,
      functionName: "deposit",
      args: [2n, ENS_DEPOSIT],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash });
  }

  const count = await sepoliaPublic.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetCount" });
  const names: { label: string; name: string; tokenId: string; expiry: number; targetId: string }[] = [];

  if (count < 3n) {
    const tokenId = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "findTokenId",
      args: [ENS_LABELS[2]!],
    });
    const expiry = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "getExpiry",
      args: [tokenId],
    });
    const owner = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "getOwner",
      args: [tokenId],
    });
    if (owner.toLowerCase() !== account.address.toLowerCase()) throw new Error("ENSv2 owner mismatch");

    await new Promise((resolve) => setTimeout(resolve, 3000));
    const data = encodeAbiParameters([{ type: "string" }], [ENS_LABELS[2]!]);
    const addHash = await sepoliaWallet.writeContract({
      address: VAULT,
      abi: vaultAbi,
      functionName: "addTarget",
      args: [
        ENS_V2_ADAPTER,
        (`0x${tokenId.toString(16).padStart(64, "0")}`) as Hex,
        V2_PAYMENT,
        ENS_WINDOW,
        ENS_DURATION,
        ENS_MIN_INTERVAL,
        ENS_GRACE,
        ENS_MAX_COST,
        data,
        zeroAddress,
      ],
      value: 0n,
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: addHash });
    const newCount = await sepoliaPublic.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetCount" });
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const depositHash = await sepoliaWallet.writeContract({
      address: VAULT,
      abi: vaultAbi,
      functionName: "deposit",
      args: [newCount, ENS_DEPOSIT],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: depositHash });
    console.log("added target 3");
  }

  const policyCountBefore = await sepoliaPublic.readContract({
    address: POLICY,
    abi: parseAbi(["function policyCount() view returns (uint256)"]),
    functionName: "policyCount",
  });
  console.log("policy count before", policyCountBefore);
  await new Promise((resolve) => setTimeout(resolve, 3000));

  const approvePolicyHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [POLICY, 1_000_000n],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approvePolicyHash });

  const purchaseSimulation = await sepoliaPublic.simulateContract({
    account,
    address: POLICY,
    abi: policyAbi,
    functionName: "purchase",
  });
  const policyId = purchaseSimulation.result;
  const purchaseHash = await sepoliaWallet.writeContract(purchaseSimulation.request);
  await sepoliaPublic.waitForTransactionReceipt({ hash: purchaseHash });
  console.log("purchased policy", policyId, purchaseHash);

  const vaultCountBeforePolicy = await sepoliaPublic.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetCount" });
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const approveVaultHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [VAULT, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveVaultHash });

  const addPolicyHash = await sepoliaWallet.writeContract({
    address: VAULT,
    abi: vaultAbi,
    functionName: "addTarget",
    args: [POLICY, policyId, AAVE_USDC, 120n, 120n, 100n, 300n, 2_000_000n, "0x", zeroAddress],
    value: 0n,
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: addPolicyHash });
  const policyTargetId = await sepoliaPublic.readContract({ address: VAULT, abi: vaultAbi, functionName: "targetCount" });
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const depositPolicyHash = await sepoliaWallet.writeContract({
    address: VAULT,
    abi: vaultAbi,
    functionName: "deposit",
    args: [policyTargetId, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: depositPolicyHash });
  console.log("added policy target", policyTargetId);

  for (let i = 0; i < ENS_LABELS.length; i++) {
    const label = ENS_LABELS[i]!;
    const tokenId = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "findTokenId",
      args: [label],
    });
    const expiry = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "getExpiry",
      args: [tokenId],
    });
    names.push({ label, name: `${label}.eth`, tokenId: tokenId.toString(), expiry: Number(expiry), targetId: String(i + 1) });
  }

  const latestSepolia = await sepoliaPublic.getBlockNumber();
  const vaultLogs = await sepoliaPublic.getLogs({ address: VAULT, fromBlock: latestSepolia - 2000n, toBlock: latestSepolia });
  const firstVaultBlock = vaultLogs[0]?.blockNumber ?? latestSepolia - 100n;
  const latestLasna = await lasnaPublic.getBlockNumber();
  const reactiveLogs = await lasnaPublic.getLogs({ address: REACTIVE, fromBlock: latestLasna - 2000n, toBlock: latestLasna });
  const firstReactiveBlock = reactiveLogs[0]?.blockNumber ?? latestLasna - 100n;

  const deployment = {
    network: "Ethereum Sepolia",
    chainId: sepolia.id,
    deployer: account.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      reactive: REACTIVE,
      vault: VAULT,
      reserve: RESERVE,
      ensV2Adapter: ENS_V2_ADAPTER,
      policy: POLICY,
      aaveUsdc: AAVE_USDC,
      ensPaymentToken: V2_PAYMENT,
      ensV2Registrar: V2_REGISTRAR,
      ensV2Registry: V2_REGISTRY,
      callbackProxy: CALLBACK_PROXY,
    },
    blocks: {
      vault: Number(firstVaultBlock) - 5,
      reactive: Number(firstReactiveBlock) - 5,
    },
    ens: names,
    policy: {
      address: POLICY,
      policyId,
      targetId: policyTargetId.toString(),
      premium: "1000000",
      term: "120",
      grace: "300",
      purchaseTx: purchaseHash,
    },
  };

  writeFileSync(join(DEPLOYMENTS, "sepolia.json"), JSON.stringify(deployment, null, 2));
  writeFileSync(
    join(DEPLOYMENTS, "lasna.json"),
    JSON.stringify({ network: "Reactive Lasna", chainId: lasna.id, reactive: REACTIVE, cron: "Cron100" }, null, 2),
  );
  upsertEnv({
    SOLYN_VAULT_ADDRESS: VAULT,
    SOLYN_REACTIVE_ADDRESS: REACTIVE,
    CARE_POLICY_ADDRESS: POLICY,
    ENS_V2_ADAPTER_ADDRESS: ENS_V2_ADAPTER,
    ENS_ADAPTER_ADDRESS: "",
    ETH_RESERVE_ADDRESS: RESERVE,
    ENS_V2_REGISTRAR_ADDRESS: V2_REGISTRAR,
    ENS_V2_REGISTRY_ADDRESS: V2_REGISTRY,
    ENS_PAYMENT_TOKEN_ADDRESS: V2_PAYMENT,
    USDC_ADDRESS: AAVE_USDC,
    SOLYN_DEPLOY_BLOCK: String(Number(firstVaultBlock) - 5),
    SOLYN_REACTIVE_DEPLOY_BLOCK: String(Number(firstReactiveBlock) - 5),
  });
  console.log("finished", JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
