"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  encodeAbiParameters,
  formatUnits,
  parseUnits,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";

import {
  ensTokenFaucetAbi,
  ensV2RegistryAbi,
  erc20WriteAbi,
  faucetAbi,
  policyWriteAbi,
  renewableAbi,
  vaultWriteAbi,
} from "@/lib/abi";
import { AAVE_FAUCET, AAVE_USDC, SEPOLIA_EXPLORER } from "@/lib/client-config";
import { sepolia } from "@/lib/chains";
import { sepoliaPublicClient } from "@/lib/public-client";
import type { ApiConfig } from "@/lib/api-types";
import { shortHash } from "@/lib/format";
import { useWallet } from "@/components/wallet-provider";
import { ArrowRight, Check, ExternalLink, Plus } from "@/components/icons";

type Tab = "ens" | "policy";

type EnsInfo = {
  label: string;
  tokenId: bigint;
  owner: Address;
  expiry: bigint;
  asset: Address;
  cost: bigint;
};

type PolicyInfo = {
  premium: bigint;
  term: bigint;
  grace: bigint;
  label: string;
};

type Result = {
  kind: Tab;
  targetId: string;
  addHash: Hex;
  depositHash: Hex;
};

const ENS_MIN_DURATION = 28;

export function NewTargetClient() {
  const { address, isSepolia, connect, switchToSepolia, getWalletClient } = useWallet();
  const [tab, setTab] = useState<Tab>("ens");
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [policyInfo, setPolicyInfo] = useState<PolicyInfo | null>(null);
  const [ensInfo, setEnsInfo] = useState<EnsInfo | null>(null);
  const [ensChecking, setEnsChecking] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const [ens, setEns] = useState({
    label: "",
    windowDays: "60",
    durationDays: "28",
    minIntervalDays: "27",
    graceDays: "28",
    maxCost: "5",
    deposit: "5",
  });

  const [policy, setPolicy] = useState({
    maxCost: "2",
    deposit: "5",
  });

  useEffect(() => {
    fetch("/api/config", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load contract config.");
        return (await response.json()) as ApiConfig;
      })
      .then((data) => setConfig(data))
      .catch((loadError) =>
        setConfigError(loadError instanceof Error ? loadError.message : "Config load failed."),
      );
  }, []);

  useEffect(() => {
    if (!config?.addresses.policy) return;
    Promise.all([
      sepoliaPublicClient.readContract({
        address: config.addresses.policy as Address,
        abi: policyWriteAbi,
        functionName: "PREMIUM",
      }),
      sepoliaPublicClient.readContract({
        address: config.addresses.policy as Address,
        abi: policyWriteAbi,
        functionName: "TERM",
      }),
      sepoliaPublicClient.readContract({
        address: config.addresses.policy as Address,
        abi: policyWriteAbi,
        functionName: "GRACE_PERIOD",
      }),
      sepoliaPublicClient.readContract({
        address: config.addresses.policy as Address,
        abi: policyWriteAbi,
        functionName: "coverageLabel",
      }),
    ])
      .then(([premium, term, grace, label]) =>
        setPolicyInfo({ premium, term, grace, label }),
      )
      .catch(() => setPolicyInfo(null));
  }, [config]);

  const ensDurationSeconds = useMemo(
    () => BigInt(Math.max(1, Number(ens.durationDays) || ENS_MIN_DURATION) * 86400),
    [ens.durationDays],
  );

  async function checkEns() {
    setError(null);
    setMessage(null);
    setEnsInfo(null);
    if (!address) {
      await connect();
      return;
    }
    if (!isSepolia) {
      await switchToSepolia();
      return;
    }
    const vault = config?.addresses.vault;
    const registry = config?.addresses.ensV2Registry;
    const adapter = config?.addresses.ensV2Adapter;
    if (!vault || !registry || !adapter) {
      setError("The ENS adapter is not configured.");
      return;
    }

    const label = ens.label.trim().toLowerCase().replace(/\.eth$/, "");
    if (!label) {
      setError("Enter an ENS name to check.");
      return;
    }
    if (Number(ens.durationDays) < ENS_MIN_DURATION) {
      setError("ENSv2 renewal duration must be at least 28 days.");
      return;
    }
    if (Number(ens.minIntervalDays) > Number(ens.durationDays)) {
      setError("Minimum interval cannot exceed the renewal duration.");
      return;
    }

    setEnsChecking(true);
    try {
      const tokenId = await sepoliaPublicClient.readContract({
        address: registry as Address,
        abi: ensV2RegistryAbi,
        functionName: "findTokenId",
        args: [label],
      });
      if (tokenId === 0n) throw new Error(`No ENSv2 name found for ${label}.eth.`);
      const [owner, expiry] = await Promise.all([
        sepoliaPublicClient.readContract({
          address: registry as Address,
          abi: ensV2RegistryAbi,
          functionName: "getOwner",
          args: [tokenId],
        }),
        sepoliaPublicClient.readContract({
          address: registry as Address,
          abi: ensV2RegistryAbi,
          functionName: "getExpiry",
          args: [tokenId],
        }),
      ]);
      if (owner.toLowerCase() !== address.toLowerCase()) {
        throw new Error(`This wallet does not own ${label}.eth. The live owner is ${shortHash(owner, 5)}.`);
      }
      const data = encodeAbiParameters([{ type: "string" }], [label]);
      const [asset, cost] = await sepoliaPublicClient.readContract({
        address: adapter as Address,
        abi: renewableAbi,
        functionName: "quote",
        args: [(`0x${tokenId.toString(16).padStart(64, "0")}`) as Hex, ensDurationSeconds, data],
      });
      setEnsInfo({ label, tokenId, owner, expiry, asset, cost });
    } catch (checkError) {
      setError(checkError instanceof Error ? checkError.message : "Could not read this ENS name.");
    } finally {
      setEnsChecking(false);
    }
  }

  async function createEnsTarget() {
    setError(null);
    setMessage(null);
    setResult(null);
    if (!ensInfo) {
      setError("Check the name first.");
      return;
    }
    const wallet = getWalletClient();
    const vault = config?.addresses.vault;
    const adapter = config?.addresses.ensV2Adapter;
    if (!wallet || !address) {
      await connect();
      return;
    }
    if (!isSepolia) {
      await switchToSepolia();
      return;
    }
    if (!vault || !adapter) {
      setError("The vault or ENS adapter is not configured.");
      return;
    }

    setPending("Creating ENS target");
    try {
      const windowDays = Number(ens.windowDays);
      const durationDays = Number(ens.durationDays);
      const minDays = Number(ens.minIntervalDays);
      const graceDays = Number(ens.graceDays);
      if (![windowDays, durationDays, minDays, graceDays].every((value) => Number.isFinite(value) && value > 0)) {
        throw new Error("Every limit must be a positive number.");
      }
      if (durationDays < ENS_MIN_DURATION) {
        throw new Error("ENSv2 renewal duration must be at least 28 days.");
      }
      if (minDays > durationDays) {
        throw new Error("Minimum interval cannot exceed the renewal duration.");
      }
      const deposit = parseUnits(ens.deposit || "0", 6);
      const maxCost = parseUnits(ens.maxCost || "0", 6);
      if (maxCost < ensInfo.cost) throw new Error("Maximum cost is below the current quote.");
      if (deposit < ensInfo.cost) throw new Error("Deposit is below the current renewal quote.");

      const allowance = await sepoliaPublicClient.readContract({
        address: ensInfo.asset,
        abi: erc20WriteAbi,
        functionName: "allowance",
        args: [address, vault as Address],
      });
      if (allowance < deposit) {
        const approveHash = await wallet.writeContract({
          chain: sepolia,
          address: ensInfo.asset,
          abi: erc20WriteAbi,
          functionName: "approve",
          args: [vault as Address, deposit],
        });
        await sepoliaPublicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      const data = encodeAbiParameters([{ type: "string" }], [ensInfo.label]);
      const addHash = await wallet.writeContract({
        chain: sepolia,
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "addTarget",
        args: [
          adapter as Address,
          (`0x${ensInfo.tokenId.toString(16).padStart(64, "0")}`) as Hex,
          ensInfo.asset,
          BigInt(Math.max(1, Number(ens.windowDays) || 1) * 86400),
          ensDurationSeconds,
          BigInt(Math.max(0, Number(ens.minIntervalDays) || 0) * 86400),
          BigInt(Math.max(1, Number(ens.graceDays) || 1) * 86400),
          maxCost,
          data,
          zeroAddress,
        ],
      });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash: addHash });
      const targetId = await sepoliaPublicClient.readContract({
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "targetCount",
      });
      const depositHash = await wallet.writeContract({
        chain: sepolia,
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "deposit",
        args: [targetId, deposit],
      });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash: depositHash });
      setResult({ kind: "ens", targetId: targetId.toString(), addHash, depositHash });
      setMessage("ENS target created and funded.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create the ENS target.");
    } finally {
      setPending(null);
    }
  }

  async function createPolicyTarget() {
    setError(null);
    setMessage(null);
    setResult(null);
    const wallet = getWalletClient();
    const vault = config?.addresses.vault;
    const policyAddress = config?.addresses.policy;
    const usdc = config?.addresses.usdc;
    if (!wallet || !address) {
      await connect();
      return;
    }
    if (!isSepolia) {
      await switchToSepolia();
      return;
    }
    if (!vault || !policyAddress || !usdc) {
      setError("The vault or policy is not configured.");
      return;
    }
    if (!policyInfo) {
      setError("Could not read the policy terms.");
      return;
    }

    setPending("Creating coverage policy");
    try {
      const premium = policyInfo.premium;
      const deposit = parseUnits(policy.deposit || "0", 6);
      const maxCost = parseUnits(policy.maxCost || "0", 6);
      if (maxCost === 0n || deposit === 0n) throw new Error("Maximum cost and deposit must be greater than zero.");
      if (maxCost < premium) throw new Error("Maximum cost is below the policy premium.");
      if (deposit < premium) throw new Error("Deposit is below the policy premium.");

      const policyAllowance = await sepoliaPublicClient.readContract({
        address: usdc as Address,
        abi: erc20WriteAbi,
        functionName: "allowance",
        args: [address, policyAddress as Address],
      });
      if (policyAllowance < premium) {
        const approvePolicyHash = await wallet.writeContract({
          chain: sepolia,
          address: usdc as Address,
          abi: erc20WriteAbi,
          functionName: "approve",
          args: [policyAddress as Address, premium],
        });
        await sepoliaPublicClient.waitForTransactionReceipt({ hash: approvePolicyHash });
      }

      const purchaseSimulation = await sepoliaPublicClient.simulateContract({
        account: address,
        address: policyAddress as Address,
        abi: policyWriteAbi,
        functionName: "purchase",
      });
      const policyId = purchaseSimulation.result;
      const purchaseHash = await wallet.writeContract(purchaseSimulation.request);
      await sepoliaPublicClient.waitForTransactionReceipt({ hash: purchaseHash });

      const vaultAllowance = await sepoliaPublicClient.readContract({
        address: usdc as Address,
        abi: erc20WriteAbi,
        functionName: "allowance",
        args: [address, vault as Address],
      });
      if (vaultAllowance < deposit) {
        const approveVaultHash = await wallet.writeContract({
          chain: sepolia,
          address: usdc as Address,
          abi: erc20WriteAbi,
          functionName: "approve",
          args: [vault as Address, deposit],
        });
        await sepoliaPublicClient.waitForTransactionReceipt({ hash: approveVaultHash });
      }

      const addHash = await wallet.writeContract({
        chain: sepolia,
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "addTarget",
        args: [
          policyAddress as Address,
          policyId,
          usdc as Address,
          policyInfo.term,
          policyInfo.term,
          0n,
          policyInfo.grace,
          maxCost,
          "0x",
          zeroAddress,
        ],
      });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash: addHash });
      const targetId = await sepoliaPublicClient.readContract({
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "targetCount",
      });
      const depositHash = await wallet.writeContract({
        chain: sepolia,
        address: vault as Address,
        abi: vaultWriteAbi,
        functionName: "deposit",
        args: [targetId, deposit],
      });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash: depositHash });
      setResult({ kind: "policy", targetId: targetId.toString(), addHash, depositHash });
      setMessage("Coverage policy created and funded.");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create the policy target.");
    } finally {
      setPending(null);
    }
  }

  async function getTestUsdc(kind: "aave" | "ens") {
    setError(null);
    setMessage(null);
    if (!config) {
      setError("Contract config is still loading.");
      return;
    }
    if (!address) {
      await connect();
      return;
    }
    if (!isSepolia) {
      await switchToSepolia();
      return;
    }
    const wallet = getWalletClient();
    if (!wallet) return;
    setPending(kind === "aave" ? "Minting test USDC" : "Minting ENS test USDC");
    try {
      const hash =
        kind === "aave"
          ? await wallet.writeContract({
              chain: sepolia,
              address: AAVE_FAUCET,
              abi: faucetAbi,
              functionName: "mint",
              args: [AAVE_USDC, address, 20_000_000n],
            })
          : await wallet.writeContract({
              chain: sepolia,
              address: config?.addresses.ensPaymentToken as Address,
              abi: ensTokenFaucetAbi,
              functionName: "mint",
              args: [address, 20_000_000n],
            });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash });
      setMessage("Test USDC minted to your wallet.");
    } catch (mintError) {
      setError(
        mintError instanceof Error
          ? mintError.message
          : "The faucet rejected the request. Use the official testnet faucet.",
      );
    } finally {
      setPending(null);
    }
  }

  if (configError) {
    return <div className="notice notice-danger">{configError}</div>;
  }

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1 className="app-page-title">New target</h1>
          <p className="app-page-sub">
            Add an ENSv2 name or a coverage policy. The vault holds only the renewal funds.
          </p>
        </div>
        <Link href="/app" className="btn btn-secondary-light btn-sm">
          Back to targets
          <ArrowRight size={14} />
        </Link>
      </div>

      {!address ? (
        <div className="notice" style={{ marginBottom: 20 }}>
          Connect a wallet to create a target. You can still inspect the demo targets read-only.
          <button type="button" className="btn btn-ghost" onClick={connect} style={{ marginLeft: "auto" }}>
            Connect wallet
          </button>
        </div>
      ) : !isSepolia ? (
        <div className="notice notice-warn" style={{ marginBottom: 20 }}>
          Target creation writes to Sepolia.
          <button type="button" className="btn btn-ghost" onClick={switchToSepolia}>
            Switch network
          </button>
        </div>
      ) : null}

      <div className="tabs" role="tablist" aria-label="Target kind" style={{ marginBottom: 20 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ens"}
          className="tab"
          onClick={() => setTab("ens")}
        >
          ENSv2 name
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "policy"}
          className="tab"
          onClick={() => setTab("policy")}
        >
          Coverage policy
        </button>
      </div>

      {message ? <div className="notice notice-ok" style={{ marginBottom: 16 }}>{message}</div> : null}
      {error ? <div className="notice notice-danger" style={{ marginBottom: 16 }}>{error}</div> : null}

      {result ? (
        <div className="notice notice-ok" style={{ marginBottom: 16, flexDirection: "column", alignItems: "stretch", gap: 8 }}>
          <strong style={{ fontSize: 13 }}>Target #{result.targetId} is on chain.</strong>
          <span>
            The indexer will add it to the app on the next pass. You can verify the transactions now.
          </span>
          <div className="row gap-4 wrap">
            <a
              className="hash-link"
              href={`${SEPOLIA_EXPLORER}/tx/${result.addHash}`}
              target="_blank"
              rel="noreferrer"
            >
              Add transaction <ExternalLink size={12} style={{ display: "inline" }} />
            </a>
            <a
              className="hash-link"
              href={`${SEPOLIA_EXPLORER}/tx/${result.depositHash}`}
              target="_blank"
              rel="noreferrer"
            >
              Deposit transaction <ExternalLink size={12} style={{ display: "inline" }} />
            </a>
            <Link className="hash-link" href="/app">
              Back to targets
            </Link>
          </div>
        </div>
      ) : null}

      <div className="app-grid">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">{tab === "ens" ? "ENSv2 name" : "Coverage policy"}</span>
            <span className="chip chip-muted">Sepolia</span>
          </div>
          <div className="panel-body">
            {tab === "ens" ? (
              <div className="stack gap-6">
                <div className="field">
                  <label htmlFor="ens-label">ENS name</label>
                  <input
                    id="ens-label"
                    className="input"
                    placeholder="solyn-v2-101.eth"
                    value={ens.label}
                    onChange={(event) => setEns((current) => ({ ...current, label: event.target.value }))}
                  />
                  <small>
                    The name must already exist on ENSv2 and be owned by the connected wallet. Solyn never
                    takes ownership.
                  </small>
                </div>
                <div className="row gap-2">
                  <button type="button" className="btn btn-secondary-light btn-sm" onClick={checkEns} disabled={ensChecking}>
                    {ensChecking ? "Checking" : "Check name"}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => getTestUsdc("ens")}>
                    Get ENS test USDC
                  </button>
                </div>

                {ensInfo ? (
                  <div className="notice" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
                    <div className="row" style={{ justifyContent: "space-between" }}>
                      <strong style={{ fontSize: 13, color: "var(--ink)" }}>{ensInfo.label}.eth</strong>
                      <span className="chip chip-light chip-ok">Owned by you</span>
                    </div>
                    <div className="detail-metrics" style={{ marginTop: 0 }}>
                      <div className="detail-metric">
                        <span>Expiry</span>
                        <strong>{new Date(Number(ensInfo.expiry) * 1000).toLocaleDateString("en-GB")}</strong>
                      </div>
                      <div className="detail-metric">
                        <span>Current quote</span>
                        <strong>{formatUnits(ensInfo.cost, 6)} USDC</strong>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="ens-window">Renewal window (days)</label>
                    <input
                      id="ens-window"
                      className="input"
                      inputMode="numeric"
                      value={ens.windowDays}
                      onChange={(event) => setEns((current) => ({ ...current, windowDays: event.target.value }))}
                    />
                    <small>How early Solyn may renew.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="ens-duration">Renewal duration (days)</label>
                    <input
                      id="ens-duration"
                      className="input"
                      inputMode="numeric"
                      value={ens.durationDays}
                      onChange={(event) => setEns((current) => ({ ...current, durationDays: event.target.value }))}
                    />
                    <small>Minimum 28 days for ENSv2.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="ens-min">Minimum interval (days)</label>
                    <input
                      id="ens-min"
                      className="input"
                      inputMode="numeric"
                      value={ens.minIntervalDays}
                      onChange={(event) => setEns((current) => ({ ...current, minIntervalDays: event.target.value }))}
                    />
                    <small>Stops duplicate renewals in one window.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="ens-grace">Grace period (days)</label>
                    <input
                      id="ens-grace"
                      className="input"
                      inputMode="numeric"
                      value={ens.graceDays}
                      onChange={(event) => setEns((current) => ({ ...current, graceDays: event.target.value }))}
                    />
                    <small>Retries continue through grace.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="ens-max">Maximum cost (USDC)</label>
                    <input
                      id="ens-max"
                      className="input"
                      inputMode="decimal"
                      value={ens.maxCost}
                      onChange={(event) => setEns((current) => ({ ...current, maxCost: event.target.value }))}
                    />
                    <small>If the quote exceeds this, Solyn fails safely.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="ens-deposit">Deposit (USDC)</label>
                    <input
                      id="ens-deposit"
                      className="input"
                      inputMode="decimal"
                      value={ens.deposit}
                      onChange={(event) => setEns((current) => ({ ...current, deposit: event.target.value }))}
                    />
                    <small>Funds stay in the vault and are withdrawable.</small>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-ink"
                  onClick={createEnsTarget}
                  disabled={!ensInfo || Boolean(pending)}
                >
                  <Plus size={16} />
                  {pending || "Create ENS target"}
                </button>
              </div>
            ) : (
              <div className="stack gap-6">
                <div className="notice" style={{ flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong style={{ fontSize: 13, color: "var(--ink)" }}>Reference coverage policy</strong>
                    <span className="chip chip-light chip-warn">{policyInfo ? Number(policyInfo.term) : 300} second term</span>
                  </div>
                  <p>
                    This is the live reference policy contract. It is a compressed demo: the term is{" "}
                    {policyInfo ? Number(policyInfo.term) : 300} seconds, so you can watch a full renewal
                    in the app. The premium and grace are read from chain.
                  </p>
                  {policyInfo ? (
                    <div className="detail-metrics" style={{ marginTop: 4 }}>
                      <div className="detail-metric">
                        <span>Premium</span>
                        <strong>{formatUnits(policyInfo.premium, 6)} USDC</strong>
                      </div>
                      <div className="detail-metric">
                        <span>Grace</span>
                        <strong>{Number(policyInfo.grace)}s</strong>
                      </div>
                    </div>
                  ) : null}
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => getTestUsdc("aave")}>
                  Get test USDC
                </button>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="policy-max">Maximum cost (USDC)</label>
                    <input
                      id="policy-max"
                      className="input"
                      inputMode="decimal"
                      value={policy.maxCost}
                      onChange={(event) => setPolicy((current) => ({ ...current, maxCost: event.target.value }))}
                    />
                    <small>Must cover the premium.</small>
                  </div>
                  <div className="field">
                    <label htmlFor="policy-deposit">Deposit (USDC)</label>
                    <input
                      id="policy-deposit"
                      className="input"
                      inputMode="decimal"
                      value={policy.deposit}
                      onChange={(event) => setPolicy((current) => ({ ...current, deposit: event.target.value }))}
                    />
                    <small>Funds stay in the vault and are withdrawable.</small>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-ink"
                  onClick={createPolicyTarget}
                  disabled={!policyInfo || Boolean(pending)}
                >
                  <Plus size={16} />
                  {pending || "Create policy target"}
                </button>
              </div>
            )}
          </div>
        </section>

        <aside className="panel">
          <div className="panel-body">
            <span className="metric-label">Before you sign</span>
            <div className="detail-title">What the vault will hold</div>
            <div className="stack gap-4" style={{ marginTop: 18 }}>
              <div className="proof-line" style={{ paddingTop: 0 }}>
                <span className="proof-line-icon">
                  <Check size={17} />
                </span>
                <div>
                  <strong>The name stays yours</strong>
                  <span>The vault can only pay the renewal. It never takes ownership.</span>
                </div>
              </div>
              <div className="proof-line">
                <span className="proof-line-icon">
                  <Check size={17} />
                </span>
                <div>
                  <strong>The cost is bounded</strong>
                  <span>The maximum cost is checked again at execution time.</span>
                </div>
              </div>
              <div className="proof-line">
                <span className="proof-line-icon">
                  <Check size={17} />
                </span>
                <div>
                  <strong>The proof is public</strong>
                  <span>Every renewal links the origin, Reactive and callback transactions.</span>
                </div>
              </div>
            </div>
            <div className="notice" style={{ marginTop: 20 }}>
              Creating a target writes to Sepolia and spends test USDC. The indexer updates this read
              model every five minutes.
            </div>
            <a
              href="https://github.com/Devendurance/solyn/blob/main/docs/security.md"
              target="_blank"
              rel="noreferrer"
              className="hash-link"
              style={{ display: "inline-flex", gap: 4, marginTop: 16 }}
            >
              Read the security model
              <ExternalLink size={12} />
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}
