import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  createPublicClient,
  createWalletClient,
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
const EVIDENCE = join(ROOT, "evidence");
const KEY_FILE = join(ROOT, ".keys", "deployer.key");

const CRON100_TOPIC = 0xb49937fb8970e19fd46d48f7e3fb00d659deac0347f79cd7cb542f0fc1503c70n;
const AAVE_USDC = "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8" as Address;
const AAVE_FAUCET = "0xC959483DBa39aa9E78757139af0e9a2EDEb3f42D" as Address;
const CALLBACK_PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4" as Address;
const LASNA_SYSTEM = "0x8888888888888888888888888888888888888888" as Address;

const PREMIUM = 1_000_000n;
const TERM = 300n;
const GRACE = 600n;
const WINDOW = 600n;
const MIN_INTERVAL = 60n;
const MAX_COST = 2_000_000n;
const DEPOSIT = 5_000_000n;
const REACTIVE_FUNDING = parseEther("0.3");
const CALLBACK_FUNDING = parseEther("0.02");

const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);
const faucetAbi = parseAbi(["function mint(address token, address to, uint256 amount)"]);
const policyAbi = parseAbi([
  "function purchase() returns (bytes32)",
  "function expiryOf(bytes32 policyId) view returns (uint256)",
  "event PolicyPurchased(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium)",
  "event PolicyRenewed(bytes32 indexed policyId, address indexed owner, uint256 coverageUntil, uint256 premium, address indexed payer)",
]);
const vaultAbi = parseAbi([
  "function addTarget(address adapter, bytes32 targetKey, address asset, uint256 renewalWindow, uint256 renewalDuration, uint256 minRenewalInterval, uint256 gracePeriod, uint256 maxCost, bytes data, address guardian) payable returns (uint256)",
  "function deposit(uint256 targetId, uint256 amount)",
  "function targetCount() view returns (uint256)",
  "function targetExpiry(uint256 targetId) view returns (uint256)",
  "function targetBalance(uint256 targetId) view returns (uint256)",
  "event Renewed(uint256 indexed targetId, uint256 oldExpiry, uint256 newExpiry, uint256 cost, address asset, uint256 timestamp)",
]);
const reserveAbi = parseAbi(["function setVault(address vault)"]);
const reactiveAbi = parseAbi(["function setVault(address vault)"]);
const systemAbi = parseAbi(["function depositTo(address account) payable"]);
const proxyAbi = parseAbi(["function depositTo(address account) payable"]);
const payerAbi = parseAbi(["function reserves(address account) view returns (uint256)", "function debt(address account) view returns (uint256)"]);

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

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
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
  if (sepoliaBalance < parseEther("0.08")) throw new Error("staging needs at least 0.08 Sepolia ETH");
  if (lasnaBalance < parseEther("0.35")) throw new Error("staging needs at least 0.35 lREACT");

  const reserveArtifact = artifact("EthReserve");
  const policyArtifact = artifact("CarePolicy");
  const vaultArtifact = artifact("SolynVault");
  const reactiveArtifact = artifact("SolynReactiveV2");

  console.log("deploying staging EthReserve");
  const reserveHash = await sepoliaWallet.deployContract({
    abi: reserveArtifact.abi,
    bytecode: reserveArtifact.bytecode,
    args: [],
  });
  const reserveReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: reserveHash });
  const reserveAddress = reserveReceipt.contractAddress;
  if (!reserveAddress) throw new Error("reserve deployment failed");
  console.log(`reserve ${reserveAddress}`);

  console.log("deploying staging CarePolicy");
  const policyHash = await sepoliaWallet.deployContract({
    abi: policyArtifact.abi,
    bytecode: policyArtifact.bytecode,
    args: [AAVE_USDC, PREMIUM, TERM, GRACE, "Solyn staging policy 001"],
  });
  const policyReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: policyHash });
  const policyAddress = policyReceipt.contractAddress;
  if (!policyAddress) throw new Error("policy deployment failed");
  console.log(`policy ${policyAddress}`);

  console.log("deploying SolynReactiveV2 with Cron100");
  const reactiveHash = await lasnaWallet.deployContract({
    abi: reactiveArtifact.abi,
    bytecode: reactiveArtifact.bytecode,
    args: [BigInt(sepolia.id), [{ topic: CRON100_TOPIC, interval: 300n }], 30n, 300n, 180n, 8n, parseEther("0.1")],
    maxPriorityFeePerGas: 1n,
  });
  const reactiveReceipt = await lasnaPublic.waitForTransactionReceipt({ hash: reactiveHash });
  const reactiveAddress = reactiveReceipt.contractAddress;
  if (!reactiveAddress) throw new Error("reactive deployment failed");
  console.log(`reactive ${reactiveAddress}`);

  console.log("deploying staging SolynVault");
  const vaultHash = await sepoliaWallet.deployContract({
    abi: vaultArtifact.abi,
    bytecode: vaultArtifact.bytecode,
    args: [CALLBACK_PROXY, reactiveAddress, AAVE_USDC, reserveAddress, [policyAddress]],
  });
  const vaultReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: vaultHash });
  const vaultAddress = vaultReceipt.contractAddress;
  if (!vaultAddress) throw new Error("vault deployment failed");
  console.log(`vault ${vaultAddress}`);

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

  const usdcBalance = await sepoliaPublic.readContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  if (usdcBalance < 10_000_000n) {
    const mintHash = await sepoliaWallet.writeContract({
      address: AAVE_FAUCET,
      abi: faucetAbi,
      functionName: "mint",
      args: [AAVE_USDC, account.address, 10_000_000n],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: mintHash });
  }

  const approvePolicyHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [policyAddress, PREMIUM],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approvePolicyHash });

  const purchaseSimulation = await sepoliaPublic.simulateContract({
    account,
    address: policyAddress,
    abi: policyAbi,
    functionName: "purchase",
  });
  const policyId = purchaseSimulation.result;
  const purchaseHash = await sepoliaWallet.writeContract(purchaseSimulation.request);
  const purchaseReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: purchaseHash });
  console.log(`policy id ${policyId}`);

  const initialPolicyExpiry = await sepoliaPublic.readContract({
    address: policyAddress,
    abi: policyAbi,
    functionName: "expiryOf",
    args: [policyId],
  });

  const approveVaultHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveVaultHash });

  const addTargetHash = await sepoliaWallet.writeContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "addTarget",
    args: [policyAddress, policyId, AAVE_USDC, WINDOW, TERM, MIN_INTERVAL, GRACE, MAX_COST, "0x", zeroAddress],
    value: 0n,
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: addTargetHash });

  const targetId = await sepoliaPublic.readContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "targetCount",
  });

  const depositHash = await sepoliaWallet.writeContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "deposit",
    args: [targetId, DEPOSIT],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: depositHash });

  const addedExpiry = await sepoliaPublic.readContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "targetExpiry",
    args: [targetId],
  });
  console.log(`staging target ${targetId} added with expiry ${addedExpiry}`);
  console.log("waiting for the V2 cron tick to renew the staging policy");

  let renewed = false;
  const deadline = Date.now() + 9 * 60 * 1000;
  while (Date.now() < deadline) {
    const expiry = await sepoliaPublic.readContract({
      address: policyAddress,
      abi: policyAbi,
      functionName: "expiryOf",
      args: [policyId],
    });
    if (expiry > initialPolicyExpiry) {
      renewed = true;
      console.log(`renewed. new expiry ${expiry}`);
      break;
    }
    await sleep(15_000);
  }

  const finalExpiry = await sepoliaPublic.readContract({
    address: policyAddress,
    abi: policyAbi,
    functionName: "expiryOf",
    args: [policyId],
  });
  const finalBalance = await sepoliaPublic.readContract({
    address: vaultAddress,
    abi: vaultAbi,
    functionName: "targetBalance",
    args: [targetId],
  });

  const renewalLogs = await sepoliaPublic.getContractEvents({
    address: policyAddress,
    abi: policyAbi,
    eventName: "PolicyRenewed",
    args: { policyId },
    fromBlock: purchaseReceipt.blockNumber,
    toBlock: "latest",
  });
  const renewalTx = renewalLogs.at(-1)?.transactionHash ?? null;

  const [reactiveReserve, reactiveDebt, callbackReserve, callbackDebt] = await Promise.all([
    lasnaPublic.readContract({
      address: LASNA_SYSTEM,
      abi: payerAbi,
      functionName: "reserves",
      args: [reactiveAddress],
    }),
    lasnaPublic.readContract({
      address: LASNA_SYSTEM,
      abi: payerAbi,
      functionName: "debt",
      args: [reactiveAddress],
    }),
    sepoliaPublic.readContract({
      address: CALLBACK_PROXY,
      abi: payerAbi,
      functionName: "reserves",
      args: [vaultAddress],
    }),
    sepoliaPublic.readContract({
      address: CALLBACK_PROXY,
      abi: payerAbi,
      functionName: "debt",
      args: [vaultAddress],
    }),
  ]);

  const report = {
    generatedAt: new Date().toISOString(),
    mode: "staging-v2-canary",
    network: "Ethereum Sepolia and Reactive Lasna",
    chainIds: { sepolia: sepolia.id, lasna: lasna.id },
    deployer: account.address,
    contracts: {
      vault: vaultAddress,
      reactive: reactiveAddress,
      reserve: reserveAddress,
      policy: policyAddress,
      aaveUsdc: AAVE_USDC,
      callbackProxy: CALLBACK_PROXY,
    },
    policy: {
      policyId,
      premium: PREMIUM.toString(),
      term: TERM.toString(),
      grace: GRACE.toString(),
      initialExpiry: initialPolicyExpiry.toString(),
      finalExpiry: finalExpiry.toString(),
    },
    target: {
      targetId: targetId.toString(),
      window: WINDOW.toString(),
      duration: TERM.toString(),
      minInterval: MIN_INTERVAL.toString(),
      maxCost: MAX_COST.toString(),
      deposit: DEPOSIT.toString(),
      finalBalance: finalBalance.toString(),
    },
    renewal: {
      renewed,
      transactionHash: renewalTx,
      explorer: renewalTx ? `https://sepolia.etherscan.io/tx/${renewalTx}` : null,
      addedExpiry: addedExpiry.toString(),
      finalExpiry: finalExpiry.toString(),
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
      policyPurchase: purchaseHash,
      addTarget: addTargetHash,
      deposit: depositHash,
    },
    reserves: {
      reactive: reactiveReserve.toString(),
      reactiveDebt: reactiveDebt.toString(),
      callback: callbackReserve.toString(),
      callbackDebt: callbackDebt.toString(),
    },
    status: renewed ? "passed" : "pending",
  };

  if (!renewed) report.status = "pending";
  writeFileSync(join(DEPLOYMENTS, "staging.json"), JSON.stringify(report, null, 2));
  writeFileSync(join(EVIDENCE, "staging.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!renewed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
