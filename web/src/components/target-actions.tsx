"use client";

import { useMemo, useState } from "react";
import { formatUnits, parseEther, parseUnits, zeroAddress } from "viem";

import { useWallet } from "@/components/wallet-provider";
import { erc20WriteAbi, vaultWriteAbi } from "@/lib/abi";
import type { ApiTarget } from "@/lib/api-types";
import { sepolia } from "@/lib/chains";
import { sepoliaPublicClient } from "@/lib/public-client";

type Props = {
  target: ApiTarget;
  onDone: (message: string) => void;
};

type Panel = "deposit" | "withdraw" | null;

function decimalsFor(asset: string) {
  return asset === "eth" ? 18 : 6;
}

export function TargetActions({ target, onDone }: Props) {
  const { address, isSepolia, connect, switchToSepolia, getWalletClient } = useWallet();
  const [panel, setPanel] = useState<Panel>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [guardianAddress, setGuardianAddress] = useState(target.guardian ?? "");
  const [rule, setRule] = useState({
    windowDays: String(Math.max(1, Math.round(target.renewalWindow / 86400))),
    durationDays: String(Math.max(1, Math.round(target.renewalDuration / 86400))),
    minDays: String(Math.max(0, Math.round(target.minRenewalInterval / 86400))),
    graceDays: String(Math.max(1, Math.round(target.gracePeriod / 86400))),
    maxCost: formatUnits(BigInt(target.maxCost || "0"), 6),
  });

  const owner = address?.toLowerCase() === target.owner.toLowerCase();
  const guardian = target.guardian?.toLowerCase();
  const isGuardian =
    Boolean(address) &&
    Boolean(guardian) &&
    guardian !== zeroAddress.toLowerCase() &&
    address?.toLowerCase() === guardian;
  const decimals = decimalsFor(target.asset);
  const balance = useMemo(() => formatUnits(BigInt(target.balance), decimals), [decimals, target.balance]);

  async function wait(hash: `0x${string}`) {
    await sepoliaPublicClient.waitForTransactionReceipt({ hash });
  }

  async function submitDeposit() {
    const wallet = getWalletClient();
    if (!wallet || !address) {
      await connect();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (target.asset === "eth") {
        const value = parseEther(amount || "0");
        const hash = await wallet.writeContract({
          chain: sepolia,
          address: target.vaultAddress as `0x${string}`,
          abi: vaultWriteAbi,
          functionName: "depositETH",
          args: [BigInt(target.targetId)],
          value,
        });
        await wait(hash);
      } else {
        const units = parseUnits(amount || "0", decimals);
        const token = target.asset as `0x${string}`;
        const allowance = await sepoliaPublicClient.readContract({
          address: token,
          abi: erc20WriteAbi,
          functionName: "allowance",
          args: [address, target.vaultAddress as `0x${string}`],
        });
        if (allowance < units) {
          const approveHash = await wallet.writeContract({
            chain: sepolia,
            address: token,
            abi: erc20WriteAbi,
            functionName: "approve",
            args: [target.vaultAddress as `0x${string}`, units],
          });
          await wait(approveHash);
        }
        const hash = await wallet.writeContract({
          chain: sepolia,
          address: target.vaultAddress as `0x${string}`,
          abi: vaultWriteAbi,
          functionName: "deposit",
          args: [BigInt(target.targetId), units],
        });
        await wait(hash);
      }
      setPanel(null);
      setAmount("");
      onDone("Deposit confirmed. The vault balance is updated on chain.");
    } catch (depositError) {
      setError(depositError instanceof Error ? depositError.message : "Deposit failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitWithdraw() {
    const wallet = getWalletClient();
    if (!wallet) {
      await connect();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const units = target.asset === "eth" ? parseEther(amount || "0") : parseUnits(amount || "0", decimals);
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: target.vaultAddress as `0x${string}`,
        abi: vaultWriteAbi,
        functionName: "withdraw",
        args: [BigInt(target.targetId), units],
      });
      await wait(hash);
      setPanel(null);
      setAmount("");
      onDone("Withdrawal confirmed. The funds are back in your wallet.");
    } catch (withdrawError) {
      setError(withdrawError instanceof Error ? withdrawError.message : "Withdrawal failed.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive() {
    const wallet = getWalletClient();
    if (!wallet) {
      await connect();
      return;
    }
    if (!owner && isGuardian && !target.active) {
      setError("Only the owner can resume a paused target.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: target.vaultAddress as `0x${string}`,
        abi: vaultWriteAbi,
        functionName: target.active ? "pause" : "resume",
        args: [BigInt(target.targetId)],
      });
      await wait(hash);
      onDone(target.active ? "Target paused. The automation will not renew it." : "Target resumed.");
    } catch (activeError) {
      setError(activeError instanceof Error ? activeError.message : "Update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelTarget() {
    const wallet = getWalletClient();
    if (!wallet) {
      await connect();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: target.vaultAddress as `0x${string}`,
        abi: vaultWriteAbi,
        functionName: "cancel",
        args: [BigInt(target.targetId)],
      });
      await wait(hash);
      setConfirmCancel(false);
      onDone("Target cancelled. The renewal rule is frozen.");
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : "Cancel failed.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRule() {
    const wallet = getWalletClient();
    if (!wallet) {
      await connect();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const windowDays = Number(rule.windowDays);
      const durationDays = Number(rule.durationDays);
      const minDays = Number(rule.minDays);
      const graceDays = Number(rule.graceDays);
      if (![windowDays, durationDays, minDays, graceDays].every((value) => Number.isFinite(value) && value >= 0)) {
        throw new Error("Every rule value must be a valid number.");
      }
      if (windowDays <= 0 || durationDays <= 0 || graceDays <= 0) {
        throw new Error("Window, duration and grace must be greater than zero.");
      }
      if (minDays > durationDays) throw new Error("Minimum interval cannot exceed the duration.");
      const maxCost = parseUnits(rule.maxCost || "0", 6);
      if (maxCost === 0n) throw new Error("Maximum cost must be greater than zero.");
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: target.vaultAddress as `0x${string}`,
        abi: vaultWriteAbi,
        functionName: "updateRule",
        args: [
          BigInt(target.targetId),
          BigInt(Math.round(windowDays * 86400)),
          BigInt(Math.round(durationDays * 86400)),
          BigInt(Math.round(minDays * 86400)),
          BigInt(Math.round(graceDays * 86400)),
          maxCost,
        ],
      });
      await wait(hash);
      onDone("Renewal rule updated. The next check uses the new limits.");
    } catch (ruleError) {
      setError(ruleError instanceof Error ? ruleError.message : "Rule update failed.");
    } finally {
      setBusy(false);
    }
  }

  async function updateGuardian() {
    const wallet = getWalletClient();
    if (!wallet) {
      await connect();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = guardianAddress.trim();
      if (next && !/^0x[0-9a-fA-F]{40}$/.test(next)) {
        throw new Error("Enter a valid guardian address or leave it empty to remove it.");
      }
      const hash = await wallet.writeContract({
        chain: sepolia,
        address: target.vaultAddress as `0x${string}`,
        abi: vaultWriteAbi,
        functionName: "setGuardian",
        args: [BigInt(target.targetId), (next || zeroAddress) as `0x${string}`],
      });
      await wait(hash);
      onDone(next ? "Guardian updated. The guardian can top up and pause." : "Guardian removed.");
    } catch (guardianError) {
      setError(guardianError instanceof Error ? guardianError.message : "Guardian update failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!address) {
    return (
      <div className="notice">
        Connect a wallet to manage this target. Demo targets stay read-only until you connect the owner or
        guardian.
        <button type="button" className="btn btn-ghost" onClick={connect} style={{ marginLeft: "auto" }}>
          Connect
        </button>
      </div>
    );
  }

  if (address && !isSepolia) {
    return (
      <div className="notice notice-warn">
        This app writes to Ethereum Sepolia.
        <button type="button" className="btn btn-ghost" onClick={switchToSepolia}>
          Switch network
        </button>
      </div>
    );
  }

  if (!owner && !isGuardian) {
    return (
      <div className="notice">
        This target is owned by another wallet. You can inspect it read-only. Deposits are disabled here
        to keep the demo clean.
      </div>
    );
  }

  return (
    <div className="stack gap-3">
      {isGuardian && !owner ? (
        <div className="notice notice-ok">
          You are the guardian for this target. You can top up the vault and pause the automation. You
          cannot withdraw, cancel or change the rule.
        </div>
      ) : null}

      <div className="detail-actions">
        <button type="button" className="btn btn-ink btn-sm" onClick={() => setPanel("deposit")}>
          Add funds
        </button>
        {owner ? (
          <button type="button" className="btn btn-secondary-light btn-sm" onClick={() => setPanel("withdraw")}>
            Withdraw
          </button>
        ) : null}
        {owner || target.active ? (
          <button type="button" className="btn btn-secondary-light btn-sm" onClick={toggleActive} disabled={busy}>
            {target.active ? "Pause" : "Resume"}
          </button>
        ) : null}
        {owner && !target.cancelled ? (
          confirmCancel ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={cancelTarget} disabled={busy}>
              Confirm cancel
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary-light btn-sm"
              onClick={() => setConfirmCancel(true)}
              disabled={busy}
            >
              Cancel target
            </button>
          )
        ) : null}
        {owner ? (
          <button
            type="button"
            className="btn btn-secondary-light btn-sm"
            onClick={() => setManageOpen((value) => !value)}
          >
            {manageOpen ? "Close rules" : "Manage rules"}
          </button>
        ) : null}
      </div>

      {panel ? (
        <div className="notice" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong style={{ fontSize: 12, color: "var(--ink)" }}>
              {panel === "deposit" ? "Add funds" : "Withdraw funds"}
            </strong>
            <span className="mono">{panel === "deposit" ? "Balance " + balance : "Available " + balance}</span>
          </div>
          <div className="field">
            <label htmlFor={`amount-${target.id}`}>
              Amount {target.asset === "eth" ? "ETH" : "USDC"}
            </label>
            <input
              id={`amount-${target.id}`}
              className="input"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
            <small>
              {panel === "deposit"
                ? "The vault holds the renewal funds. It never holds the name or the policy."
                : "Only the owner can withdraw. Unused funds return to your wallet."}
            </small>
          </div>
          <div className="row gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={panel === "deposit" ? submitDeposit : submitWithdraw}
              disabled={busy || !amount}
            >
              {busy ? "Confirming" : panel === "deposit" ? "Deposit" : "Withdraw"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPanel(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}

      {manageOpen && owner ? (
        <div className="notice" style={{ flexDirection: "column", alignItems: "stretch", gap: 14 }}>
          <div>
            <strong style={{ display: "block", fontSize: 12, color: "var(--ink)" }}>Renewal rule</strong>
            <small>Window, duration, minimum interval and grace are in days. Cost is USDC.</small>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor={`rule-window-${target.id}`}>Window</label>
              <input
                id={`rule-window-${target.id}`}
                className="input"
                inputMode="numeric"
                value={rule.windowDays}
                onChange={(event) => setRule((current) => ({ ...current, windowDays: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor={`rule-duration-${target.id}`}>Duration</label>
              <input
                id={`rule-duration-${target.id}`}
                className="input"
                inputMode="numeric"
                value={rule.durationDays}
                onChange={(event) => setRule((current) => ({ ...current, durationDays: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor={`rule-min-${target.id}`}>Minimum interval</label>
              <input
                id={`rule-min-${target.id}`}
                className="input"
                inputMode="numeric"
                value={rule.minDays}
                onChange={(event) => setRule((current) => ({ ...current, minDays: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor={`rule-grace-${target.id}`}>Grace</label>
              <input
                id={`rule-grace-${target.id}`}
                className="input"
                inputMode="numeric"
                value={rule.graceDays}
                onChange={(event) => setRule((current) => ({ ...current, graceDays: event.target.value }))}
              />
            </div>
            <div className="field">
              <label htmlFor={`rule-max-${target.id}`}>Maximum cost (USDC)</label>
              <input
                id={`rule-max-${target.id}`}
                className="input"
                inputMode="decimal"
                value={rule.maxCost}
                onChange={(event) => setRule((current) => ({ ...current, maxCost: event.target.value }))}
              />
            </div>
          </div>
          <button type="button" className="btn btn-ink btn-sm" onClick={updateRule} disabled={busy}>
            {busy ? "Confirming" : "Update rule"}
          </button>

          <div className="detail-section" style={{ marginTop: 4, paddingTop: 14 }}>
            <strong style={{ display: "block", fontSize: 12, color: "var(--ink)" }}>Guardian</strong>
            <small>The guardian can top up and pause. They cannot withdraw or redirect funds.</small>
            <div className="field" style={{ marginTop: 8 }}>
              <label htmlFor={`guardian-${target.id}`}>Guardian address</label>
              <input
                id={`guardian-${target.id}`}
                className="input"
                placeholder={zeroAddress}
                value={guardianAddress}
                onChange={(event) => setGuardianAddress(event.target.value)}
              />
              <small>Leave empty and save to remove the guardian.</small>
            </div>
            <button type="button" className="btn btn-secondary-light btn-sm" onClick={updateGuardian} disabled={busy}>
              {busy ? "Confirming" : "Save guardian"}
            </button>
          </div>
        </div>
      ) : null}

      {error ? <div className="notice notice-danger">{error}</div> : null}
    </div>
  );
}
