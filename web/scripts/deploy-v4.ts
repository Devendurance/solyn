import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  formatEther,
  http,
  parseAbi,
  parseEther,
  zeroAddress,
  type Abi,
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

const CRON100_TOPIC = 0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70n;
const V2_REGISTRAR = "0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca" as Address;
const V2_REGISTRY = "0x657ea849311d3d5823348dded7c2aaafb3ede09e" as Address;
const V2_PAYMENT = "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e" as Address;
const AAVE_USDC = "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8" as Address;
const CALLBACK_PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4" as Address;
const LASNA_SYSTEM = "0x8888888888888888888888888888888888888888" as Address;
const ENS_V2_ADAPTER = "0x042e43a3af79dfee0baf730087514b9f82ae1e96" as Address;
const POLICY = "0x6a947b418493688ab24d348b691fdf5196cb541a" as Address;

const POLICY_TERM = 120n;
const POLICY_GRACE = 300n;
const POLICY_DEPOSIT = 8_000_000n;

const ENS_DURATION = 28n * 24n * 60n * 60n;
const ENS_WINDOW = 28n * 24n * 60n * 60n;
const ENS_MIN_INTERVAL = 27n * 24n * 60n * 60n;
const ENS_GRACE = 28n * 24n * 60n * 60n;
const ENS_MAX_COST = 5_000_000n;
const ENS_DEPOSIT = 5_000_000n;
const ENS_LABELS = ["solyn-v2-101", "solyn-v2-202", "solyn-v2-303"];

const v2RegistryAbi = parseAbi([
  "function findTokenId(string label) view returns (uint256)",
  "function getExpiry(uint256 tokenId) view returns (uint64)",
  "function getOwner(uint256 tokenId) view returns (address)",
]);

const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);

const policyPurchaseAbi = parseAbi(["function purchase() returns (bytes32)"]);

const vaultAbi = parseAbi([
  "function addTarget(address adapter, bytes32 targetKey, address asset, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, bytes data, address guardian) payable returns (uint256)",
  "function deposit(uint256 targetId, uint256 amount)",
  "function targetCount() view returns (uint256)",
]);

const reserveAbi = parseAbi(["function setVault(address vault)"]);
const reactiveAbi = parseAbi(["function setVault(address vault)"]);
const systemAbi = parseAbi(["function depositTo(address account) payable"]);
const proxyAbi = parseAbi(["function depositTo(address account) payable"]);

type Artifact = { abi: Abi; bytecode: Hex };

function artifact(name: string): Artifact {
  const path = join(ROOT, "contracts", "out", `${name}.sol`, `${name}.json`);
  if (!existsSync(path)) throw new Error(`missing artifact ${path}. Run forge build first.`);
  const json = JSON.parse(readFileSync(path, "utf8")) as { abi: Abi; bytecode: { object: Hex } };
  return { abi: json.abi, bytecode: json.bytecode.object };
}

function privateKey(): Hex {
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
    const key = match[1];
    if (key && key in values) {
      seen.add(key);
      return `${key}=${values[key]}`;
    }
    return line;
  });
  for (const [key, value] of Object.entries(values)) {
    if (!seen.has(key)) updated.push(`${key}=${value}`);
  }
  writeFileSync(ENV_FILE, updated.join("\n"));
}

async function main() {
  const account = privateKeyToAccount(privateKey());
  const sepoliaPublic = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaPublic = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });
  const sepoliaWallet = createWalletClient({ account, chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaWallet = createWalletClient({ account, chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  console.log(`deployer ${account.address}`);
  console.log(`sepolia ${formatEther(await sepoliaPublic.getBalance({ address: account.address }))} ETH`);
  console.log(`lasna ${formatEther(await lasnaPublic.getBalance({ address: account.address }))} lREACT`);

  const reactiveArtifact = artifact("SolynReactive");
  const reserveArtifact = artifact("EthReserve");
  const vaultArtifact = artifact("SolynVault");

  console.log("deploying SolynReactive with Cron100");
  const reactiveHash = await lasnaWallet.deployContract({
    abi: reactiveArtifact.abi,
    bytecode: reactiveArtifact.bytecode,
    args: [BigInt(sepolia.id), CRON100_TOPIC, 30n, 600n, 120n],
    maxPriorityFeePerGas: 1n,
  });
  const reactiveReceipt = await lasnaPublic.waitForTransactionReceipt({ hash: reactiveHash });
  const reactiveAddress = reactiveReceipt.contractAddress;
  if (!reactiveAddress) throw new Error("reactive deployment failed");
  console.log(`reactive ${reactiveAddress}`);

  const reserveHash = await sepoliaWallet.deployContract({
    abi: reserveArtifact.abi,
    bytecode: reserveArtifact.bytecode,
    args: [],
  });
  const reserveReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: reserveHash });
  const reserveAddress = reserveReceipt.contractAddress;
  if (!reserveAddress) throw new Error("reserve deployment failed");

  const vaultHash = await sepoliaWallet.deployContract({
    abi: vaultArtifact.abi,
    bytecode: vaultArtifact.bytecode,
    args: [CALLBACK_PROXY, reactiveAddress, AAVE_USDC, reserveAddress, [ENS_V2_ADAPTER, POLICY]],
  });
  const vaultReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: vaultHash });
  const vaultAddress = vaultReceipt.contractAddress;
  if (!vaultAddress) throw new Error("vault deployment failed");
  console.log(`reserve ${reserveAddress}`);
  console.log(`vault ${vaultAddress}`);

  const reserveSetHash = await sepoliaWallet.writeContract({
    address: reserveAddress,
    abi: reserveAbi,
    functionName: "setVault",
    args: [vaultAddress],
    maxPriorityFeePerGas: 1n,
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: reserveSetHash });

  const reactiveSetHash = await lasnaWallet.writeContract({
    address: reactiveAddress,
    abi: reactiveAbi,
    functionName: "setVault",
    args: [vaultAddress],
    maxPriorityFeePerGas: 1n,
  });
  await lasnaPublic.waitForTransactionReceipt({ hash: reactiveSetHash });

  const fundReactiveHash = await lasnaWallet.writeContract({
    address: LASNA_SYSTEM,
    abi: systemAbi,
    functionName: "depositTo",
    args: [reactiveAddress],
    value: parseEther("6"),
    maxPriorityFeePerGas: 1n,
  });
  await lasnaPublic.waitForTransactionReceipt({ hash: fundReactiveHash });

  const fundVaultHash = await sepoliaWallet.writeContract({
    address: CALLBACK_PROXY,
    abi: proxyAbi,
    functionName: "depositTo",
    args: [vaultAddress],
    value: parseEther("0.02"),
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: fundVaultHash });

  const mockBalance = await sepoliaPublic.readContract({
    address: V2_PAYMENT,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  if (mockBalance < 20_000_000n) {
    const mintHash = await sepoliaWallet.writeContract({
      address: V2_PAYMENT,
      abi: erc20Abi,
      functionName: "mint",
      args: [account.address, 30_000_000n - mockBalance],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: mintHash });
  }

  const approveEnsHash = await sepoliaWallet.writeContract({
    address: V2_PAYMENT,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, ENS_DEPOSIT * BigInt(ENS_LABELS.length)],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveEnsHash });

  const names: { label: string; name: string; tokenId: string; expiry: number; targetId: string }[] = [];

  for (const label of ENS_LABELS) {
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
    const owner = await sepoliaPublic.readContract({
      address: V2_REGISTRY,
      abi: v2RegistryAbi,
      functionName: "getOwner",
      args: [tokenId],
    });
    if (owner.toLowerCase() !== account.address.toLowerCase()) throw new Error(`ENSv2 owner mismatch for ${label}`);
    if (Number(expiry) === 0) throw new Error(`ENSv2 expiry missing for ${label}`);

    const data = encodeAbiParameters([{ type: "string" }], [label]);
    const addHash = await sepoliaWallet.writeContract({
      address: vaultAddress,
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

    const targetCount = await sepoliaPublic.readContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "targetCount",
    });
    const depositHash = await sepoliaWallet.writeContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "deposit",
      args: [targetCount, ENS_DEPOSIT],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: depositHash });

    names.push({ label, name: `${label}.eth`, tokenId: tokenId.toString(), expiry: Number(expiry), targetId: targetCount.toString() });
    console.log(`added ${label}.eth target ${targetCount}`);
  }

  console.log("purchasing a fresh policy and adding it to the new vault");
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
    abi: policyPurchaseAbi,
    functionName: "purchase",
  });
  const policyId = purchaseSimulation.result;
  const purchaseHash = await sepoliaWallet.writeContract(purchaseSimulation.request);
  await sepoliaPublic.waitForTransactionReceipt({ hash: purchaseHash });

  const approveVaultHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveVaultHash });

  const addPolicyHash = await sepoliaWallet.writeContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "addTarget",
    args: [POLICY, policyId, AAVE_USDC, POLICY_TERM, POLICY_TERM, 100n, POLICY_GRACE, 2_000_000n, "0x", zeroAddress],
    value: 0n,
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: addPolicyHash });

  const policyTargetCount = await sepoliaPublic.readContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "targetCount",
  });
  const depositPolicyHash = await sepoliaWallet.writeContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "deposit",
    args: [policyTargetCount, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: depositPolicyHash });

  const deployment = {
    network: "Ethereum Sepolia",
    chainId: sepolia.id,
    deployer: account.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      reactive: reactiveAddress,
      vault: vaultAddress,
      reserve: reserveAddress,
      ensV2Adapter: ENS_V2_ADAPTER,
      policy: POLICY,
      aaveUsdc: AAVE_USDC,
      ensPaymentToken: V2_PAYMENT,
      ensV2Registrar: V2_REGISTRAR,
      ensV2Registry: V2_REGISTRY,
      callbackProxy: CALLBACK_PROXY,
    },
    transactions: {
      reactive: reactiveHash,
      reserve: reserveHash,
      vault: vaultHash,
      reserveSetVault: reserveSetHash,
      reactiveSetVault: reactiveSetHash,
      fundReactive: fundReactiveHash,
      fundVault: fundVaultHash,
      policyPurchase: purchaseHash,
      policyTarget: addPolicyHash,
      policyDeposit: depositPolicyHash,
    },
    blocks: {
      vault: vaultReceipt.blockNumber,
      reactive: reactiveReceipt.blockNumber,
    },
    policy: {
      address: POLICY,
      policyId,
      targetId: policyTargetCount.toString(),
      term: POLICY_TERM.toString(),
      grace: POLICY_GRACE.toString(),
      purchaseTx: purchaseHash,
    },
    ens: names,
  };

  writeFileSync(join(DEPLOYMENTS, "sepolia.json"), JSON.stringify(deployment, null, 2));
  writeFileSync(
    join(DEPLOYMENTS, "lasna.json"),
    JSON.stringify(
      {
        network: "Reactive Lasna",
        chainId: lasna.id,
        reactive: reactiveAddress,
        tx: reactiveHash,
        block: reactiveReceipt.blockNumber,
        cron: "Cron100",
      },
      null,
      2,
    ),
  );

  upsertEnv({
    SOLYN_VAULT_ADDRESS: vaultAddress,
    SOLYN_REACTIVE_ADDRESS: reactiveAddress,
    CARE_POLICY_ADDRESS: POLICY,
    ENS_V2_ADAPTER_ADDRESS: ENS_V2_ADAPTER,
    ENS_ADAPTER_ADDRESS: "",
    ETH_RESERVE_ADDRESS: reserveAddress,
    ENS_V2_REGISTRAR_ADDRESS: V2_REGISTRAR,
    ENS_V2_REGISTRY_ADDRESS: V2_REGISTRY,
    ENS_PAYMENT_TOKEN_ADDRESS: V2_PAYMENT,
    USDC_ADDRESS: AAVE_USDC,
    SOLYN_DEPLOY_BLOCK: vaultReceipt.blockNumber.toString(),
    SOLYN_REACTIVE_DEPLOY_BLOCK: reactiveReceipt.blockNumber.toString(),
  });

  console.log("deployment complete");
  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
