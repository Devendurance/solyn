"use client";

import { useMemo, useState } from "react";
import { erc20WriteAbi, vaultWriteAbi } from "@/lib/abi";
import { sepoliaPublicClient } from "@/lib/public-client";
import { formatUnits, parseEther, parseUnits } from "viem";

import { sepolia } from "@/lib/chains";

import { useWallet } from "@/components/wallet-provider";
import type { ApiTarget } from "@/lib/api-types";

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

  const owner = address?.toLowerCase() === target.owner.toLowerCase();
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

  if (!address) {
    return (
      <div className="notice">
        Connect a wallet to manage this target. Demo targets stay read-only until you connect the owner.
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

  if (!owner) {
    return (
      <div className="notice">
        This target is owned by another wallet. You can inspect it read-only. Deposits are disabled here
        to keep the demo clean.
      </div>
    );
  }

  return (
    <div className="stack gap-3">
      <div className="detail-actions">
        <button type="button" className="btn btn-secondary-light btn-sm" onClick={() => setPanel("deposit")}>
          Add funds
        </button>
        <button type="button" className="btn btn-secondary-light btn-sm" onClick={() => setPanel("withdraw")}>
          Withdraw
        </button>
        <button type="button" className="btn btn-secondary-light btn-sm" onClick={toggleActive} disabled={busy}>
          {target.active ? "Pause" : "Resume"}
        </button>
        {!target.cancelled ? (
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

      {error ? <div className="notice notice-danger">{error}</div> : null}
    </div>
  );
}
