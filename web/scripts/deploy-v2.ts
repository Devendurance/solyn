import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config } from "dotenv";
import {
  createPublicClient,
  createWalletClient,
  encodeAbiParameters,
  formatEther,
  http,
  keccak256,
  parseAbi,
  parseEther,
  toBytes,
  zeroAddress,
  zeroHash,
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

const CRON10_TOPIC = 0x04463f7c1651e6b9774d7f85c85bb94654e3c46ca79b0c16fb16d4183307b687n;
const V2_REGISTRAR = "0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca" as Address;
const V2_REGISTRY = "0x657ea849311d3d5823348dded7c2aaafb3ede09e" as Address;
const V2_PAYMENT = "0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e" as Address;
const AAVE_USDC = "0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8" as Address;
const CALLBACK_PROXY = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4" as Address;
const LASNA_SYSTEM = "0x8888888888888888888888888888888888888888" as Address;

const POLICY_PREMIUM = 1_000_000n;
const POLICY_TERM = 120n;
const POLICY_GRACE = 300n;
const POLICY_DEPOSIT = 9_000_000n;

const ENS_DURATION = 28n * 24n * 60n * 60n;
const ENS_WINDOW = 28n * 24n * 60n * 60n;
const ENS_MIN_INTERVAL = 27n * 24n * 60n * 60n;
const ENS_GRACE = 28n * 24n * 60n * 60n;
const ENS_MAX_COST = 5_000_000n;
const ENS_DEPOSIT = 5_000_000n;
const ENS_LABELS = ["solyn-v2-101", "solyn-v2-202", "solyn-v2-303"];

const v2RegistrarAbi = parseAbi([
  "function isAvailable(string label) view returns (bool)",
  "function MIN_REGISTER_DURATION() view returns (uint64)",
  "function MIN_COMMITMENT_AGE() view returns (uint64)",
  "function getRegisterPrice(string label, uint64 duration, address paymentToken) view returns (uint256 base, uint256 premium)",
  "function getRenewPrice(string label, uint64 duration, address paymentToken) view returns (uint256)",
  "function makeCommitment(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, bytes32 referrer) pure returns (bytes32)",
  "function commit(bytes32 commitment)",
  "function register(string label, address owner, bytes32 secret, address subregistry, address resolver, uint64 duration, address paymentToken, bytes32 referrer) returns (uint256)",
]);

const v2RegistryAbi = parseAbi([
  "function findTokenId(string label) view returns (uint256)",
  "function findOwner(string label) view returns (address)",
  "function getExpiry(uint256 tokenId) view returns (uint64)",
  "function getOwner(uint256 tokenId) view returns (address)",
]);

const erc20Abi = parseAbi([
  "function approve(address spender, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function mint(address to, uint256 amount)",
]);

const policyAbi = parseAbi([
  "function purchase() returns (bytes32)",
  "function policyCount() view returns (uint256)",
]);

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

  const sepoliaBalance = await sepoliaPublic.getBalance({ address: account.address });
  const lasnaBalance = await lasnaPublic.getBalance({ address: account.address });
  console.log(`deployer ${account.address}`);
  console.log(`sepolia ${formatEther(sepoliaBalance)} ETH, lasna ${formatEther(lasnaBalance)} lREACT`);
  if (sepoliaBalance < parseEther("0.05")) throw new Error("not enough Sepolia ETH");
  if (lasnaBalance < parseEther("1.5")) throw new Error("not enough lREACT on Lasna");

  const reactiveArtifact = artifact("SolynReactive");
  const reserveArtifact = artifact("EthReserve");
  const adapterArtifact = artifact("SolynENSv2Adapter");
  const policyArtifact = artifact("CarePolicy");
  const vaultArtifact = artifact("SolynVault");

  console.log("deploying SolynReactive on Lasna");
  const reactiveHash = await lasnaWallet.deployContract({
    abi: reactiveArtifact.abi,
    bytecode: reactiveArtifact.bytecode,
    args: [BigInt(sepolia.id), CRON10_TOPIC, 30n, 600n, 120n],
    maxPriorityFeePerGas: 1n,
  });
  const reactiveReceipt = await lasnaPublic.waitForTransactionReceipt({ hash: reactiveHash });
  const reactiveAddress = reactiveReceipt.contractAddress;
  if (!reactiveAddress) throw new Error("reactive deployment failed");
  console.log(`reactive ${reactiveAddress}`);

  console.log("deploying Sepolia contracts");
  const reserveHash = await sepoliaWallet.deployContract({
    abi: reserveArtifact.abi,
    bytecode: reserveArtifact.bytecode,
    args: [],
  });
  const reserveReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: reserveHash });
  const reserveAddress = reserveReceipt.contractAddress;
  if (!reserveAddress) throw new Error("reserve deployment failed");

  const adapterHash = await sepoliaWallet.deployContract({
    abi: adapterArtifact.abi,
    bytecode: adapterArtifact.bytecode,
    args: [V2_REGISTRY, V2_REGISTRAR, V2_PAYMENT],
  });
  const adapterReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: adapterHash });
  const adapterAddress = adapterReceipt.contractAddress;
  if (!adapterAddress) throw new Error("ENSv2 adapter deployment failed");

  const policyHash = await sepoliaWallet.deployContract({
    abi: policyArtifact.abi,
    bytecode: policyArtifact.bytecode,
    args: [AAVE_USDC, POLICY_PREMIUM, POLICY_TERM, POLICY_GRACE, "CarePlus demo coverage"],
  });
  const policyReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: policyHash });
  const policyAddress = policyReceipt.contractAddress;
  if (!policyAddress) throw new Error("policy deployment failed");

  const vaultHash = await sepoliaWallet.deployContract({
    abi: vaultArtifact.abi,
    bytecode: vaultArtifact.bytecode,
    args: [CALLBACK_PROXY, reactiveAddress, AAVE_USDC, reserveAddress, [adapterAddress, policyAddress]],
  });
  const vaultReceipt = await sepoliaPublic.waitForTransactionReceipt({ hash: vaultHash });
  const vaultAddress = vaultReceipt.contractAddress;
  if (!vaultAddress) throw new Error("vault deployment failed");

  console.log(`reserve ${reserveAddress}`);
  console.log(`ensv2 adapter ${adapterAddress}`);
  console.log(`policy ${policyAddress}`);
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
    value: parseEther("2.5"),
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

  const paymentBalance = await sepoliaPublic.readContract({
    address: V2_PAYMENT,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  if (paymentBalance < 50_000_000n) {
    const mintHash = await sepoliaWallet.writeContract({
      address: V2_PAYMENT,
      abi: erc20Abi,
      functionName: "mint",
      args: [account.address, 100_000_000n - paymentBalance],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: mintHash });
  }

  console.log("registering ENSv2 names");
  const names: { label: string; name: string; tokenId: bigint; expiry: number; targetId: string; registerTx: Hex }[] = [];
  const toRegister: { label: string; commitment: Hex; secret: Hex }[] = [];

  for (const label of ENS_LABELS) {
    const available = await sepoliaPublic.readContract({
      address: V2_REGISTRAR,
      abi: v2RegistrarAbi,
      functionName: "isAvailable",
      args: [label],
    });
    if (available) {
      const secret = keccak256(toBytes(`${label}:solyn:v2:2026`));
      const commitment = await sepoliaPublic.readContract({
        address: V2_REGISTRAR,
        abi: v2RegistrarAbi,
        functionName: "makeCommitment",
        args: [label, account.address, secret, V2_REGISTRY, zeroAddress, ENS_DURATION, zeroHash],
      });
      const hash = await sepoliaWallet.writeContract({
        address: V2_REGISTRAR,
        abi: v2RegistrarAbi,
        functionName: "commit",
        args: [commitment],
      });
      await sepoliaPublic.waitForTransactionReceipt({ hash });
      toRegister.push({ label, commitment, secret });
      console.log(`committed ${label}`);
    } else {
      const owner = await sepoliaPublic.readContract({
        address: V2_REGISTRY,
        abi: v2RegistryAbi,
        functionName: "findOwner",
        args: [label],
      });
      if (owner.toLowerCase() !== account.address.toLowerCase()) {
        throw new Error(`ENSv2 name ${label} is not owned by the deployer`);
      }
      console.log(`${label} is already owned by the deployer`);
    }
  }

  if (toRegister.length > 0) {
    console.log("waiting 65 seconds for the commitment age");
    await new Promise((resolve) => setTimeout(resolve, 65_000));
  }

  for (const item of toRegister) {
    const price = await sepoliaPublic.readContract({
      address: V2_REGISTRAR,
      abi: v2RegistrarAbi,
      functionName: "getRegisterPrice",
      args: [item.label, ENS_DURATION, V2_PAYMENT],
    });
    const cost = price[0] + price[1];
    const approveHash = await sepoliaWallet.writeContract({
      address: V2_PAYMENT,
      abi: erc20Abi,
      functionName: "approve",
      args: [V2_REGISTRAR, cost],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash: approveHash });
    const hash = await sepoliaWallet.writeContract({
      address: V2_REGISTRAR,
      abi: v2RegistrarAbi,
      functionName: "register",
      args: [item.label, account.address, item.secret, V2_REGISTRY, zeroAddress, ENS_DURATION, V2_PAYMENT, zeroHash],
    });
    await sepoliaPublic.waitForTransactionReceipt({ hash });
    console.log(`registered ${item.label}.eth`);
  }

  const approveEnsVaultHash = await sepoliaWallet.writeContract({
    address: V2_PAYMENT,
    abi: erc20Abi,
    functionName: "approve",
    args: [vaultAddress, ENS_DEPOSIT * BigInt(ENS_LABELS.length)],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approveEnsVaultHash });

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
        adapterAddress,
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

    names.push({
      label,
      name: `${label}.eth`,
      tokenId,
      expiry: Number(expiry),
      targetId: targetCount.toString(),
      registerTx: addHash,
    });
    console.log(`added ${label}.eth target ${targetCount} expiry ${new Date(Number(expiry) * 1000).toISOString()}`);
  }

  console.log("purchasing and funding the care policy");
  const approvePolicyHash = await sepoliaWallet.writeContract({
    address: AAVE_USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [policyAddress, POLICY_PREMIUM],
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: approvePolicyHash });

  const purchaseHash = await sepoliaWallet.writeContract({
    address: policyAddress,
    abi: policyAbi,
    functionName: "purchase",
  });
  await sepoliaPublic.waitForTransactionReceipt({ hash: purchaseHash });

  const policyCount = await sepoliaPublic.readContract({
    address: policyAddress,
    abi: policyAbi,
    functionName: "policyCount",
  });
  const policyId = (`0x${policyCount.toString(16).padStart(64, "0")}`) as Hex;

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
    args: [
      policyAddress,
      policyId,
      AAVE_USDC,
      POLICY_TERM,
      POLICY_TERM,
      100n,
      POLICY_GRACE,
      2_000_000n,
      "0x",
      zeroAddress,
    ],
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
      ensV2Adapter: adapterAddress,
      policy: policyAddress,
      aaveUsdc: AAVE_USDC,
      ensPaymentToken: V2_PAYMENT,
      ensV2Registrar: V2_REGISTRAR,
      ensV2Registry: V2_REGISTRY,
      callbackProxy: CALLBACK_PROXY,
    },
    transactions: {
      reactive: reactiveHash,
      reserve: reserveHash,
      ensV2Adapter: adapterHash,
      policy: policyHash,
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
      policy: policyReceipt.blockNumber,
    },
    policy: {
      address: policyAddress,
      policyId,
      targetId: policyTargetCount.toString(),
      premium: POLICY_PREMIUM.toString(),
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
      },
      null,
      2,
    ),
  );

  upsertEnv({
    SOLYN_VAULT_ADDRESS: vaultAddress,
    SOLYN_REACTIVE_ADDRESS: reactiveAddress,
    CARE_POLICY_ADDRESS: policyAddress,
    ENS_V2_ADAPTER_ADDRESS: adapterAddress,
    ENS_ADAPTER_ADDRESS: "",
    ETH_RESERVE_ADDRESS: reserveAddress,
    ENS_V2_REGISTRAR_ADDRESS: V2_REGISTRAR,
    ENS_V2_REGISTRY_ADDRESS: V2_REGISTRY,
    ENS_PAYMENT_TOKEN_ADDRESS: V2_PAYMENT,
    USDC_ADDRESS: AAVE_USDC,
    SOLYN_DEPLOY_BLOCK: vaultReceipt.blockNumber.toString(),
    SOLYN_REACTIVE_DEPLOY_BLOCK: reactiveReceipt.blockNumber.toString(),
    CARE_POLICY_DEPLOY_BLOCK: policyReceipt.blockNumber.toString(),
  });

  console.log("deployment complete");
  console.log(JSON.stringify(deployment, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
