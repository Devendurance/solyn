"use client";

import { useMemo, useState } from "react";
import { formatEther, parseEther } from "viem";

import { useWallet } from "@/components/wallet-provider";
import { depositToAbi } from "@/lib/abi";
import type { ApiConfig, ApiLiveTarget, ApiTarget } from "@/lib/api-types";
import { sepolia, lasna } from "@/lib/chains";
import { lasnaPublicClient, sepoliaPublicClient } from "@/lib/public-client";

type Props = {
  target: ApiTarget;
  live: ApiLiveTarget;
  config: ApiConfig | null;
  onDone: (message: string) => void;
};

function amount(value: string | null | undefined, decimals = 6) {
  if (!value) return "0";
  const numeric = Number(value) / 10 ** decimals;
  if (!Number.isFinite(numeric)) return "0";
  return numeric.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function FundingHealth({ target, live, config, onDone }: Props) {
  const {
    address,
    isSepolia,
    connect,
    switchToSepolia,
    switchToLasna,
    getWalletClient,
    getLasnaWalletClient,
  } = useWallet();
  const [callbackAmount, setCallbackAmount] = useState("0.005");
  const [reactiveAmount, setReactiveAmount] = useState("0.05");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const metrics = useMemo(() => {
    const balance = Number(live.balance ?? "0");
    const quote = Number(live.quoteCost ?? "0");
    const estimated = quote > 0 ? Math.floor(balance / quote) : null;
    const callbackReserve = Number(formatEther(BigInt(live.callbackReserve || "0")));
    const reactiveReserve = Number(formatEther(BigInt(live.reactiveReserve || "0")));
    const callbackDebt = Number(formatEther(BigInt(live.callbackDebt || "0")));
    const reactiveDebt = Number(formatEther(BigInt(live.reactiveDebt || "0")));
    return {
      balance,
      quote,
      estimated,
      callbackReserve,
      reactiveReserve,
      callbackDebt,
      reactiveDebt,
      callbackLow: callbackReserve < 0.005 || callbackDebt > 0,
      reactiveLow: reactiveReserve < 0.05 || reactiveDebt > 0,
    };
  }, [live]);

  async function topUpCallback() {
    setError(null);
    setMessage(null);
    if (!address) {
      await connect();
      return;
    }
    if (!isSepolia) await switchToSepolia();
    const wallet = getWalletClient();
    const proxy = config?.addresses.callbackProxy;
    if (!wallet || !proxy) {
      setError("The callback proxy is not configured.");
      return;
    }
    setBusy("callback");
    try {
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: proxy as `0x${string}`,
        abi: depositToAbi,
        functionName: "depositTo",
        args: [target.vaultAddress as `0x${string}`],
        value: parseEther(callbackAmount || "0"),
      });
      await sepoliaPublicClient.waitForTransactionReceipt({ hash });
      setMessage("Callback reserve topped up.");
      onDone("Callback reserve topped up. The vault can pay for callback delivery.");
    } catch (topUpError) {
      setError(topUpError instanceof Error ? topUpError.message : "Callback top-up failed.");
    } finally {
      setBusy(null);
    }
  }

  async function topUpReactive() {
    setError(null);
    setMessage(null);
    if (!address) {
      await connect();
      return;
    }
    await switchToLasna();
    const wallet = getLasnaWalletClient();
    const reactive = config?.addresses.reactive;
    if (!wallet || !reactive) {
      setError("The Reactive contract is not configured.");
      return;
    }
    setBusy("reactive");
    try {
      const hash = await wallet.writeContract({
        chain: lasna,
        address: "0x8888888888888888888888888888888888888888",
        abi: depositToAbi,
        functionName: "depositTo",
        args: [reactive as `0x${string}`],
        value: parseEther(reactiveAmount || "0"),
      });
      await lasnaPublicClient.waitForTransactionReceipt({ hash });
      setMessage("Reactive reserve topped up.");
      onDone("Reactive reserve topped up. The scheduler can continue to execute.");
      await switchToSepolia();
    } catch (topUpError) {
      setError(topUpError instanceof Error ? topUpError.message : "Reactive top-up failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="detail-section">
      <h3>Funding health</h3>
      <div className="funding-grid">
        <div className="funding-item">
          <span>Vault balance</span>
          <strong>
            {amount(live.balance)} {live.assetSymbol}
          </strong>
        </div>
        <div className="funding-item">
          <span>Renewal quote</span>
          <strong>{live.quoteCostFormatted ? `${amount(live.quoteCost)} ${live.assetSymbol}` : "Unavailable"}</strong>
        </div>
        <div className="funding-item">
          <span>Estimated renewals</span>
          <strong>{metrics.estimated === null ? "—" : metrics.estimated}</strong>
        </div>
        <div className={`funding-item ${metrics.callbackLow ? "funding-item-warn" : ""}`}>
          <span>Callback reserve</span>
          <strong>{metrics.callbackReserve.toFixed(4)} ETH</strong>
          <small>{metrics.callbackDebt > 0 ? `Debt ${metrics.callbackDebt.toFixed(4)} ETH` : "No debt"}</small>
        </div>
        <div className={`funding-item ${metrics.reactiveLow ? "funding-item-warn" : ""}`}>
          <span>Reactive reserve</span>
          <strong>{metrics.reactiveReserve.toFixed(4)} lREACT</strong>
          <small>{metrics.reactiveDebt > 0 ? `Debt ${metrics.reactiveDebt.toFixed(4)} lREACT` : "No debt"}</small>
        </div>
      </div>

      {metrics.callbackLow || metrics.reactiveLow ? (
        <div className="notice notice-warn" style={{ marginTop: 12 }}>
          One fee reserve is low. Top it up before the next renewal window so the callback or the cron
          can execute.
        </div>
      ) : null}
      {message ? <div className="notice notice-ok" style={{ marginTop: 12 }}>{message}</div> : null}
      {error ? <div className="notice notice-danger" style={{ marginTop: 12 }}>{error}</div> : null}

      <div className="funding-actions">
        <div className="funding-action">
          <div className="field">
            <label htmlFor={`callback-topup-${target.id}`}>Callback reserve (ETH)</label>
            <input
              id={`callback-topup-${target.id}`}
              className="input"
              inputMode="decimal"
              value={callbackAmount}
              onChange={(event) => setCallbackAmount(event.target.value)}
            />
            <small>Sent to the callback proxy for this vault.</small>
          </div>
          <button
            type="button"
            className="btn btn-secondary-light btn-sm"
            onClick={topUpCallback}
            disabled={busy !== null}
          >
            {busy === "callback" ? "Confirming" : "Top up callback"}
          </button>
        </div>
        <div className="funding-action">
          <div className="field">
            <label htmlFor={`reactive-topup-${target.id}`}>Reactive reserve (lREACT)</label>
            <input
              id={`reactive-topup-${target.id}`}
              className="input"
              inputMode="decimal"
              value={reactiveAmount}
              onChange={(event) => setReactiveAmount(event.target.value)}
            />
            <small>Switches to Lasna and deposits to the authorized scheduler.</small>
          </div>
          <button
            type="button"
            className="btn btn-secondary-light btn-sm"
            onClick={topUpReactive}
            disabled={busy !== null}
          >
            {busy === "reactive" ? "Confirming" : "Top up scheduler"}
          </button>
        </div>
      </div>
    </div>
  );
}
