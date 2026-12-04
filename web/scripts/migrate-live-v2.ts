import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  formatUnits,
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
const EVIDENCE = join(ROOT, "evidence");
const ENV_FILE = join(process.cwd(), ".env.local");
const KEY_FILE = join(ROOT, ".keys", "deployer.key");

const V1_VAULT = "0xb94f900f2a025078e759799d6b35c33d1543f044" as Address;
const V1_REACTIVE = "0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974" as Address;
const ENS_V2_ADAPTER = "0x042e43a3af79dfee0baf730087514b9f82ae1e96" as Address;
const AAVE_USDC = "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8" as Address;
const ENS_PAYMENT = "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e" as Address;
const CALLBACK_PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4" as Address;
const LASNA_SYSTEM = "0x8888888888888888888888888888888888888888" as Address;
const CRON100_TOPIC = 0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70n;

const POLICY_PREMIUM = 1_000_000n;
const POLICY_TERM = 300n;
const POLICY_WINDOW = 180n;
const POLICY_MIN_INTERVAL = 100n;
const POLICY_GRACE = 600n;
const POLICY_MAX_COST = 2_000_000n;
const POLICY_DEPOSIT = 5_000_000n;
const REACTIVE_FUNDING = parseEther("0.5");
const CALLBACK_FUNDING = parseEther("0.02");

const vaultAbi = parseAbi([
  "function targetCount() view returns (uint256)",
  "function targets(uint256) view returns (address owner, address guardian, address adapter, bytes32 targetKey, address asset, uint256 expiry, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, uint256 balance, uint256 lastRenewedAt, uint256 lastRenewedExpiry, bool active, bool cancelled, bytes data)",
  "function addTarget(address adapter, bytes32 targetKey, address asset, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, bytes data, address guardian) payable returns (uint256)",
  "function deposit(uint256 targetId, uint256 amount)",
  "function withdraw(uint256 targetId, uint256 amount)",
  "function pause(uint256 targetId)",
  "function targetBalance(uint256 targetId) view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "event Renewed(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry, uint256 cost, address asset, uint256 timestamp)",
  "event RenewalFailed(uint256 indexed targetId, string reason, uint256 cost, uint256 balance)",
]);
const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);
const faucetAbi = parseAbi(["function mint(address token, address to, uint256 amount)"]);
const policyAbi = parseAbi([
  "function purchase() returns (bytes32)",
  "function expiryOf(bytes32 policyId) view returns (uint256)",
  "function ownerOf(bytes32 policyId) view returns (address)",
  "function PREMIUM() view returns (uint256)",
  "function TERM() view returns (uint256)",
  "event PolicyRenewed(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium, address indexed payer)",
]);
const reserveAbi = parseAbi(["function setVault(address vault)"]);
const reactiveAbi = parseAbi([
  "function setVault(address vault)",
  "function vault() view returns (address)",
  "function targetCount() view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targetNextCheck(uint256 targetId) view returns (uint256)",
  "function targetFailureCount(uint256 targetId) view returns (uint256)",
]);
const systemAbi = parseAbi(["function depositTo(address account) payable"]);
const proxyAbi = parseAbi(["function depositTo(address account) payable"]);
const payerAbi = parseAbi([
  "function reserves(address account) view returns (uint256)",
  "function debt(address account) view returns (uint256)",
]);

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

function explorerTx(chainId: number, hash: string): string {
  return chainId === sepolia.id
    ? `https://sepolia.etherscan.io/tx/${hash}`
    : `https://lasna.reactscan.net/tx/${hash}`;
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const deployOnly = process.argv.includes("--deploy");
  const account = privateKeyToAccount(privateKey());
  const sepoliaPublic = createPublicClient({ chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaPublic = createPublicClient({ chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });
  const sepoliaWallet = createWalletClient({ account, chain: sepolia, transport: http(sepolia.rpcUrls.default.http[0]) });
  const lasnaWallet = createWalletClient({ account, chain: lasna, transport: http(lasna.rpcUrls.default.http[0]) });

  const [sepoliaBalance, lasnaBalance] = await Promise.all([
    sepoliaPublic.getBalance({ address: account.address }),
    lasnaPublic.getBalance({ address: account.address }),
  ]);
  console.log(`deployer ${account.address}`);
  console.log(`sepolia ${formatEther(sepoliaBalance)} ETH`);
  console.log(`lasna ${formatEther(lasnaBalance)} lREACT`);

  const count = await sepoliaPublic.readContract({ address: V1_VAULT, abi: vaultAbi, functionName: "targetCount" });
  const v1Targets: {
    id: bigint;
    adapter: Address;
    targetKey: Hex;
    asset: Address;
    expiry: bigint;
    window: bigint;
    duration: bigint;
    minInterval: bigint;
    grace: bigint;
    maxCost: bigint;
    balance: bigint;
    data: Hex;
    active: boolean;
    cancelled: boolean;
  }[] = [];
  for (let id = 1n; id <= count; id++) {
    const t = await sepoliaPublic.readContract({ address: V1_VAULT, abi: vaultAbi, functionName: "targets", args: [id] });
    v1Targets.push({
      id,
      adapter: t[2],
      targetKey: t[3],
      asset: t[4],
      expiry: t[5],
      window: t[6],
      duration: t[7],
      minInterval: t[8],
      grace: t[9],
      maxCost: t[10],
      balance: t[11],
      data: t[16],
      active: t[14],
      cancelled: t[15],
    });
  }

  const ensTargets = v1Targets.filter(
    (target) => target.adapter.toLowerCase() === ENS_V2_ADAPTER.toLowerCase() && target.active && !target.cancelled,
  );
  if (ensTargets.length !== 3) throw new Error(`expected 3 active ENS targets, found ${ensTargets.length}`);
  const totalEns = ensTargets.reduce((sum, target) => sum + target.balance, 0n);
  console.log("V1 ENS targets", ensTargets.map((t) => ({ id: t.id.toString(), balance: formatUnits(t.balance, 6), expiry: t.expiry.toString() })));
  console.log("total ENS balance to move", formatUnits(totalEns, 6));

  const [v1Reserve, v1Debt, usdcBalance, ensBalance] = await Promise.all([
    lasnaPublic.readContract({ address: LASNA_SYSTEM, abi: payerAbi, functionName: "reserves", args: [V1_REACTIVE] }),
    lasnaPublic.readContract({ address: LASNA_SYSTEM, abi: payerAbi, functionName: "debt", args: [V1_REACTIVE] }),
    sepoliaPublic.readContract({ address: AAVE_USDC, abi: erc20Abi, functionName: "balanceOf", args: [account.address] }),
    sepoliaPublic.readContract({ address: ENS_PAYMENT, abi: erc20Abi, functionName: "balanceOf", args: [account.address] }),
  ]);
  console.log("V1 reserve", formatEther(v1Reserve), "debt", formatEther(v1Debt));
  console.log("deployer USDC", formatUnits(usdcBalance, 6), "ENS USDC", formatUnits(ensBalance, 6));

  if (!deployOnly) {
    console.log("dry run only. Re-run with --deploy to execute.");
    return;
  }
  if (sepoliaBalance < parseEther("0.15")) throw new Error("need at least 0.15 Sepolia ETH");
  if (lasnaBalance < parseEther("0.6")) throw new Error("need at least 0.6 lREACT");

  const reserveArtifact = artifact("EthReserve");
  const policyArtifact = artifact("CarePolicy");
  const vaultArtifact = artifact("SolynVault");
  const reactiveArtifact = artifact("SolynReactiveV2");

  console.log("deploying live V2 EthReserve");
  const reserveHash = await sepoliaWallet.deployContract({
    abi: reserveArtifact.abi,
    bytecode: reserveArtifact.bytecode,
    args: [],
  });
  const reserveReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: reserveHash });
  const reserveAddress = reserveReceipt.contractAddress;
  if (!reserveAddress) throw new Error("reserve deployment failed");
  console.log("reserve", reserveAddress);

  console.log("deploying live V2 CarePolicy");
  const policyHash = await sepoliaWallet.deployContract({
    abi: policyArtifact.abi,
    bytecode: policyArtifact.bytecode,
    args: [AAVE_USDC, POLICY_PREMIUM, POLICY_TERM, POLICY_GRACE, "Solyn live coverage 001"],
  });
  const policyReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: policyHash });
  const policyAddress = policyReceipt.contractAddress;
  if (!policyAddress) throw new Error("policy deployment failed");
  console.log("policy", policyAddress);

  console.log("deploying live V2 SolynReactiveV2");
  const reactiveHash = await lasnaWallet.deployContract({
    abi: reactiveArtifact.abi,
    bytecode: reactiveArtifact.bytecode,
    args: [BigInt(sepolia.id), [{ topic: CRON100_TOPIC, interval: 300n }], 30n, 300n, 180n, 8n, parseEther("0.1")],
    maxPriorityFeePerGas: 1n,
  });
  const reactiveReceipt = await lasnaPublic.waitForTransactionReceipt({ hash: reactiveHash });
  const reactiveAddress = reactiveReceipt.contractAddress;
  if (!reactiveAddress) throw new Error("reactive deployment failed");
  console.log("reactive", reactiveAddress);

  console.log("deploying live V2 SolynVault");
  const vaultHash = await sepoliaWallet.deployContract({
    abi: vaultArtifact.abi,
    bytecode: vaultArtifact.bytecode,
    args: [CALLBACK_PROXY, reactiveAddress, AAVE_USDC, reserveAddress, [ENS_V2_ADAPTER, policyAddress]],
  });
  const vaultReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: vaultHash });
  const vaultAddress = vaultReceipt.contractAddress;
  if (!vaultAddress) throw new Error("vault deployment failed");
  console.log("vault", vaultAddress);

  const reserveSetHash = await sepoliaWallet.writeContract({
    address: reserveAddress,
    abi: reserveAbi,
    functionName: "setVault",
    args: [vaultAddress],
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
    value: REACTIVE_FUNDING,
    maxPriorityFeePerGas: 1n,
  });
  await lasnaPublic.waitForTransactionReceipt({ hash: fundReactiveHash });

  const fundVaultHash = await sepoliaWallet.writeContract({
    address: CALLBACK_PROXY,
    abi: proxyAbi,
    functionName: "depositTo",
    args: [vaultAddress],
    value: CALLBACK_FUNDING,
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: fundVaultHash });

  console.log("withdrawing V1 ENS balances");
  const withdrawHashes: Hex[] = [];
  for (const target of ensTargets) {
    const hash = await sepoliaWallet.writeContract({
      address: V1_VAULT,
      abi: vaultAbi,
      functionName: "withdraw",
      args: [target.id, target.balance],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash });
    withdrawHashes.push(hash);
    console.log("withdrew target", target.id.toString(), formatUnits(target.balance, 6), hash);
  }

  console.log("pausing V1 ENS targets");
  const pauseHashes: Hex[] = [];
  for (const target of ensTargets) {
    const hash = await sepoliaWallet.writeContract({
      address: V1_VAULT,
      abi: vaultAbi,
      functionName: "pause",
      args: [target.id],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash });
    pauseHashes.push(hash);
  }

  const approveEnsHash = await sepoliaWallet.writeContract({
    address: ENS_PAYMENT,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, totalEns],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveEnsHash });

  console.log("adding ENS targets to the live V2 vault");
  const ensTargetIds: { label: string; targetId: string; balance: string; expiry: string }[] = [];
  for (const target of ensTargets) {
    const { result: newId, request } = await sepoliaPublic.simulateContract({
      account,
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "addTarget",
      args: [
        ENS_V2_ADAPTER,
        target.targetKey,
        target.asset,
        target.window,
        target.duration,
        target.minInterval,
        target.grace,
        target.maxCost,
        target.data,
        zeroAddress,
      ],
    });
    const addHash = await sepoliaWallet.writeContract(request);
    await sepoliaPublic.waitForTransactionReceipt({ hash: addHash });
    const depositHash = await sepoliaWallet.writeContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "deposit",
      args: [newId, target.balance],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: depositHash });
    const expiry = await sepoliaPublic.readContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "targetExpiry",
      args: [newId],
    });
    ensTargetIds.push({ label: target.targetKey, targetId: newId.toString(), balance: target.balance.toString(), expiry: expiry.toString() });
    console.log("added ENS target", newId.toString(), "expiry", expiry.toString());
  }

  if (usdcBalance < POLICY_PREMIUM + POLICY_DEPOSIT) {
    const mintHash = await sepoliaWallet.writeContract({
      address: "0xC959483DBa39aa9E78757139af0e9a2EDEb3f42D" as Address,
      abi: faucetAbi,
      functionName: "mint",
      args: [AAVE_USDC, account.address, 10_000_000n],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: mintHash });
  }

  console.log("purchasing the live V2 policy");
  const approvePremiumHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [policyAddress, POLICY_PREMIUM],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approvePremiumHash });
  const purchaseSim = await sepoliaPublic.simulateContract({
    account,
    address: policyAddress,
    abi: policyAbi,
    functionName: "purchase",
  });
  const policyId = purchaseSim.result;
  const purchaseHash = await sepoliaWallet.writeContract(purchaseSim.request);
  const purchaseReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: purchaseHash });
  const initialExpiry = await sepoliaPublic.readContract({
    address: policyAddress,
    abi: policyAbi,
    functionName: "expiryOf",
    args: [policyId],
  });
  console.log("policy id", policyId, "expiry", initialExpiry.toString());

  const approveVaultHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveVaultHash });

  const { result: policyTargetId, request: addPolicyRequest } = await sepoliaPublic.simulateContract({
    account,
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "addTarget",
    args: [
      policyAddress,
      policyId,
      AAVE_USDC,
      POLICY_WINDOW,
      POLICY_TERM,
      POLICY_MIN_INTERVAL,
      POLICY_GRACE,
      POLICY_MAX_COST,
      "0x",
      zeroAddress,
    ],
  });
  const addPolicyHash = await sepoliaWallet.writeContract(addPolicyRequest);
  await sepoliaPublic.waitForTransactionReceipt({ hash: addPolicyHash });
  const depositPolicyHash = await sepoliaWallet.writeContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "deposit",
    args: [policyTargetId, POLICY_DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: depositPolicyHash });
  console.log("added policy target", policyTargetId.toString());

  let renewalTx: string | null = null;
  let finalExpiry = initialExpiry;
  const deadline = Date.now() + 15 * 60 * 1000;
  while (Date.now() < deadline) {
    finalExpiry = await sepoliaPublic.readContract({
      address: policyAddress,
      abi: policyAbi,
      functionName: "expiryOf",
      args: [policyId],
    });
    if (finalExpiry > initialExpiry) break;
    await sleep(15_000);
  }
  if (finalExpiry > initialExpiry) {
    const logs = await sepoliaPublic.getContractEvents({
      address: policyAddress,
      abi: policyAbi,
      eventName: "PolicyRenewed",
      args: { policyId },
      fromBlock: purchaseReceipt.blockNumber,
      toBlock: "latest",
    });
    renewalTx = logs.at(-1)?.transactionHash ?? null;
  }

  const [reactiveReserve, reactiveDebt, callbackReserve, callbackDebt, newPolicyBalance] = await Promise.all([
    lasnaPublic.readContract({ address: LASNA_SYSTEM, abi: payerAbi, functionName: "reserves", args: [reactiveAddress] }),
    lasnaPublic.readContract({ address: LASNA_SYSTEM, abi: payerAbi, functionName: "debt", args: [reactiveAddress] }),
    sepoliaPublic.readContract({ address: CALLBACK_PROXY, abi: payerAbi, functionName: "reserves", args: [vaultAddress] }),
    sepoliaPublic.readContract({ address: CALLBACK_PROXY, abi: payerAbi, functionName: "debt", args: [vaultAddress] }),
    sepoliaPublic.readContract({
      address: vaultAddress,
      abi: vaultAbi,
      functionName: "targetBalance",
      args: [policyTargetId],
    }),
  ]);

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "live-v2",
    network: "Ethereum Sepolia and Reactive Lasna",
    chainIds: { sepolia: sepolia.id, lasna: lasna.id },
    deployer: account.address,
    contracts: {
      vault: vaultAddress,
      reactive: reactiveAddress,
      reserve: reserveAddress,
      policy: policyAddress,
      aaveUsdc: AAVE_USDC,
      ensPaymentToken: ENS_PAYMENT,
      ensV2Adapter: ENS_V2_ADAPTER,
      callbackProxy: CALLBACK_PROXY,
    },
    blocks: {
      vault: vaultReceipt.blockNumber.toString(),
      reactive: reactiveReceipt.blockNumber.toString(),
      policy: policyReceipt.blockNumber.toString(),
    },
    policy: {
      policyId,
      premium: POLICY_PREMIUM.toString(),
      term: POLICY_TERM.toString(),
      window: POLICY_WINDOW.toString(),
      minInterval: POLICY_MIN_INTERVAL.toString(),
      grace: POLICY_GRACE.toString(),
      maxCost: POLICY_MAX_COST.toString(),
      initialExpiry: initialExpiry.toString(),
      finalExpiry: finalExpiry.toString(),
      targetId: policyTargetId.toString(),
      targetBalance: newPolicyBalance.toString(),
      renewalTx,
      renewalExplorer: renewalTx ? explorerTx(sepolia.id, renewalTx) : null,
    },
    ens: ensTargetIds.map((target, index) => ({
      ...target,
      sourceTargetId: ensTargets[index]!.id.toString(),
      oldBalance: ensTargets[index]!.balance.toString(),
    })),
    moved: {
      ensAsset: ENS_PAYMENT,
      amount: totalEns.toString(),
      withdrawTxHashes: withdrawHashes,
      pauseTxHashes: pauseHashes,
    },
    reserves: {
      reactive: reactiveReserve.toString(),
      reactiveDebt: reactiveDebt.toString(),
      callback: callbackReserve.toString(),
      callbackDebt: callbackDebt.toString(),
    },
    transactions: {
      reserve: reserveHash,
      policy: policyHash,
      reactive: reactiveHash,
      vault: vaultHash,
      reserveSetVault: reserveSetHash,
      reactiveSetVault: reactiveSetHash,
      fundReactive: fundReactiveHash,
      fundVault: fundVaultHash,
      approveEns: approveEnsHash,
      approvePremium: approvePremiumHash,
      purchase: purchaseHash,
      approveVault: approveVaultHash,
      addPolicyTarget: addPolicyHash,
      depositPolicy: depositPolicyHash,
    },
    status: finalExpiry > initialExpiry ? "passed" : "pending",
  };

  writeFileSync(join(DEPLOYMENTS, "live-v2.json"), JSON.stringify(report, null, 2));
  writeFileSync(join(EVIDENCE, "live-v2.json"), JSON.stringify(report, null, 2));
  upsertEnv({
    SOLYN_VAULT_ADDRESS: vaultAddress,
    SOLYN_REACTIVE_ADDRESS: reactiveAddress,
    CARE_POLICY_ADDRESS: policyAddress,
    ETH_RESERVE_ADDRESS: reserveAddress,
    SOLYN_DEPLOY_BLOCK: vaultReceipt.blockNumber.toString(),
    SOLYN_REACTIVE_DEPLOY_BLOCK: reactiveReceipt.blockNumber.toString(),
    CARE_POLICY_DEPLOY_BLOCK: policyReceipt.blockNumber.toString(),
    USDC_ADDRESS: AAVE_USDC,
    ENS_PAYMENT_TOKEN_ADDRESS: ENS_PAYMENT,
    ENS_V2_ADAPTER_ADDRESS: ENS_V2_ADAPTER,
    ENS_ADAPTER_ADDRESS: "",
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.status !== "passed") process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
