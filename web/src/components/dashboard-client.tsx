"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ArrowUpRight, ExternalLink, Plus, Refresh } from "@/components/icons";
import { EvidenceTimeline } from "@/components/evidence-timeline";
import { FundingHealth } from "@/components/funding-health";
import { TargetActions } from "@/components/target-actions";
import { useWallet } from "@/components/wallet-provider";
import type { ApiConfig, ApiRenewal, ApiTarget, ApiTargetDetail } from "@/lib/api-types";
import { shortHash } from "@/lib/format";
import { formatAmount, formatDate, formatDateTime, statusFor } from "@/lib/target-status";

type RenewalWithTarget = ApiRenewal & {
  target: { id: string; label: string; kind: string };
};

type Filter = "all" | "mine" | "demo";

function toneForLive(status: string | undefined) {
  switch (status) {
    case "active":
    case "renewed":
    case "recovered":
      return "chip-ok";
    case "due":
    case "renewing":
    case "retrying":
    case "grace":
      return "chip-warn";
    case "at_risk":
    case "lapsed":
    case "ownership_changed":
      return "chip-danger";
    default:
      return "chip-muted";
  }
}

function labelForLive(status: string | undefined) {
  switch (status) {
    case "active":
      return "Active";
    case "renewed":
      return "Renewed";
    case "recovered":
      return "Recovered";
    case "due":
      return "Renewal due";
    case "renewing":
      return "Renewing";
    case "retrying":
      return "Retrying";
    case "grace":
      return "In grace";
    case "at_risk":
      return "At risk";
    case "lapsed":
      return "Lapsed";
    case "paused":
      return "Paused";
    case "cancelled":
      return "Cancelled";
    case "ownership_changed":
      return "Owner changed";
    default:
      return status ? status.replace(/_/g, " ") : "Unknown";
  }
}

export function DashboardClient() {
  const { address } = useWallet();
  const [targets, setTargets] = useState<ApiTarget[]>([]);
  const [renewals, setRenewals] = useState<RenewalWithTarget[]>([]);
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApiTargetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [toast, setToast] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [targetsResponse, renewalsResponse, configResponse] = await Promise.all([
        fetch("/api/targets", { cache: "no-store" }),
        fetch("/api/renewals", { cache: "no-store" }),
        fetch("/api/config", { cache: "no-store" }),
      ]);
      if (!targetsResponse.ok) throw new Error("Could not load targets.");
      if (!renewalsResponse.ok) throw new Error("Could not load renewals.");
      if (!configResponse.ok) throw new Error("Could not load contract config.");
      const targetsData = (await targetsResponse.json()) as { targets: ApiTarget[] };
      const renewalsData = (await renewalsResponse.json()) as { renewals: RenewalWithTarget[] };
      const configData = (await configResponse.json()) as ApiConfig;
      setTargets(targetsData.targets);
      setRenewals(renewalsData.renewals);
      setConfig(configData);
      setSelectedId(
        (current) =>
          current ??
          targetsData.targets.find((target) => target.active && !target.cancelled)?.id ??
          targetsData.targets[0]?.id ??
          null,
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load the app data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const createdId = params.get("created");
    if (createdId) setCreated(createdId);
    const targetId = params.get("target");
    if (targetId) setSelectedId(targetId);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    setDetail(null);
    fetch(`/api/targets/${encodeURIComponent(selectedId)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load target detail.");
        return (await response.json()) as ApiTargetDetail;
      })
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((detailError) => {
        if (!cancelled) setError(detailError instanceof Error ? detailError.message : "Detail load failed.");
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  function selectTarget(id: string) {
    setSelectedId(id);
    if (typeof window !== "undefined" && window.innerWidth < 900) {
      window.setTimeout(() => {
        document.getElementById("target-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  }

  const recovery = useMemo(() => {
    if (!detail) return null;
    const ordered = [...detail.renewals].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    let failedAt: string | null = null;
    for (const renewal of ordered) {
      if (renewal.status === "failed") failedAt = renewal.createdAt;
      if (renewal.status === "confirmed" && failedAt) {
        return {
          failedAt,
          confirmedAt: renewal.confirmedAt ?? renewal.createdAt,
        };
      }
    }
    return null;
  }, [detail]);

  const filtered = useMemo(() => {
    if (filter === "all") return targets;
    const normalized = address?.toLowerCase();
    return targets.filter((target) => {
      const isOwner = normalized ? target.owner.toLowerCase() === normalized : false;
      return filter === "mine" ? isOwner : !isOwner;
    });
  }, [address, filter, targets]);

  const stats = useMemo(() => {
    const active = targets.filter((target) => target.active && !target.cancelled).length;
    const attention = targets.filter((target) => {
      const status = statusFor(target).label;
      return status === "In grace" || status === "Lapsed" || status === "At risk" || status === "Retrying";
    }).length;
    const nextTarget =
      [...targets]
        .filter((target) => target.active && !target.cancelled && new Date(target.expiry).getTime() > Date.now())
        .sort((a, b) => new Date(a.expiry).getTime() - new Date(b.expiry).getTime())[0] ?? null;
    return {
      total: targets.length,
      active,
      attention,
      renewals: renewals.length,
      nextTarget,
    };
  }, [renewals.length, targets]);

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1 className="app-page-title">Targets</h1>
          <p className="app-page-sub">
            Live state from Sepolia and Lasna. The API is a read model. The chain is the source of truth.
          </p>
        </div>
        <div className="tabs" role="tablist" aria-label="Target filter">
          {(["all", "mine", "demo"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              className="tab"
              onClick={() => setFilter(value)}
            >
              {value === "all" ? "All" : value === "mine" ? "Mine" : "Demo"}
            </button>
          ))}
        </div>
      </div>

      {created ? (
        <div className="notice notice-ok" style={{ marginBottom: 20 }}>
          Target #{created} was submitted. The indexer will add it to this read model on the next pass.
          You can inspect the transaction on Sepolia now.
        </div>
      ) : null}

      <div className="app-stat-grid">
        <div className="app-stat app-stat-wide">
          <span>Next renewal</span>
          <strong className="app-stat-date">
            {stats.nextTarget ? formatDate(stats.nextTarget.expiry) : "No active renewal"}
          </strong>
          <span className="app-stat-sub">{stats.nextTarget?.label ?? "Add a target to start the clock"}</span>
        </div>
        <div className="app-stat">
          <span>Active</span>
          <strong>{stats.active}</strong>
        </div>
        <div className="app-stat">
          <span>Needs attention</span>
          <strong>{stats.attention}</strong>
        </div>
        <div className="app-stat">
          <span>Renewal records</span>
          <strong>{stats.renewals}</strong>
        </div>
      </div>

      {error ? <div className="notice notice-danger" style={{ marginBottom: 16 }}>{error}</div> : null}
      {toast ? <div className="notice notice-ok" style={{ marginBottom: 16 }}>{toast}</div> : null}

      <div className="app-grid">
        <section className="panel" aria-label="Targets">
          <div className="panel-head">
            <span className="panel-title">{filter === "mine" ? "My targets" : filter === "demo" ? "Demo targets" : "All targets"}</span>
            <div className="row gap-2">
              <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
                <Refresh size={14} />
                Refresh
              </button>
              <Link href="/app/new" className="btn btn-secondary-light btn-sm">
                <Plus size={14} />
                Add
              </Link>
            </div>
          </div>
          {loading ? (
            <div className="empty-state">
              <p>Loading targets...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <h3>No targets here</h3>
              <p>
                {filter === "mine"
                  ? "Connect the owner wallet or add a new target to see it here."
                  : "The indexer has not found a target for this filter."}
              </p>
              <Link href="/app/new" className="btn btn-primary btn-sm">
                Add a target
                <ArrowUpRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="target-list">
              {filtered.map((target) => {
                const status = statusFor(target);
                return (
                  <button
                    key={target.id}
                    type="button"
                    className="target-row"
                    aria-pressed={selectedId === target.id}
                    onClick={() => selectTarget(target.id)}
                  >
                    <span className="target-name">
                      <strong>{target.label}</strong>
                      <span>
                        {target.kind === "ens" ? "ENSv2 name" : "Coverage policy"} · #{target.targetId}
                      </span>
                    </span>
                    <span className="target-cell">
                      <span>Expiry</span>
                      <strong>{formatDate(target.expiry)}</strong>
                    </span>
                    <span className="target-cell">
                      <span>Balance</span>
                      <strong>{formatAmount(target.balance)} USDC</strong>
                    </span>
                    <span className={`chip chip-light ${status.tone}`}>{status.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="target-detail" id="target-detail">
          {detailLoading ? (
            <div className="panel">
              <div className="empty-state">
                <p>Reading live state...</p>
              </div>
            </div>
          ) : detail ? (
            <div className="panel">
              <div className="panel-body">
                <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <span className="metric-label">
                      {detail.target.kind === "ens" ? "ENSv2 target" : "Coverage policy"}
                    </span>
                    <div className="detail-title">{detail.target.label}</div>
                    {detail.target.kind === "policy" ? (
                      <span className="chip chip-light chip-warn" style={{ marginTop: 8 }}>
                        Compressed {detail.target.renewalDuration}s demo term
                      </span>
                    ) : null}
                  </div>
                  <span className={`chip ${toneForLive(detail.live?.status)}`}>
                    {labelForLive(detail.live?.status ?? detail.target.status)}
                  </span>
                </div>

                {detail.target.archived ? (
                  <div className="notice notice-warn" style={{ marginTop: 14 }}>
                    V1 archive. This target was migrated to the live V2 vault. The stored evidence and
                    renewal history are still here, and the on-chain record remains on Sepolia.
                  </div>
                ) : null}

                <div className="detail-metrics">
                  <div className="detail-metric">
                    <span>Expiry</span>
                    <strong>{formatDate(detail.live?.expiry ?? detail.target.expiry)}</strong>
                  </div>
                  <div className="detail-metric">
                    <span>Balance</span>
                    <strong>
                      {detail.live?.balanceFormatted
                        ? `${Number(detail.live.balanceFormatted).toLocaleString("en-US", { maximumFractionDigits: 4 })} ${detail.live.assetSymbol}`
                        : `${formatAmount(detail.target.balance)}`}
                    </strong>
                  </div>
                  <div className="detail-metric">
                    <span>Next check</span>
                    <strong>{formatDateTime(detail.live?.reactiveNextCheck)}</strong>
                  </div>
                  <div className="detail-metric">
                    <span>Renewal quote</span>
                    <strong>
                      {detail.live?.quoteCostFormatted
                        ? `${Number(detail.live.quoteCostFormatted).toLocaleString("en-US", { maximumFractionDigits: 4 })} ${detail.live.assetSymbol}`
                        : "Bounded at creation"}
                    </strong>
                  </div>
                  <div className="detail-metric">
                    <span>Grace deadline</span>
                    <strong>{formatDate(detail.live?.graceDeadline)}</strong>
                  </div>
                  <div className="detail-metric">
                    <span>Owner</span>
                    <strong style={{ fontFamily: "var(--font-label)", fontSize: 11 }}>
                      {shortHash(detail.live?.owner ?? detail.target.owner, 5)}
                    </strong>
                  </div>
                  <div className="detail-metric">
                    <span>Last renewed</span>
                    <strong>{formatDate(detail.live?.lastRenewedAt ?? detail.target.lastRenewedAt)}</strong>
                  </div>
                </div>

                {recovery ? (
                  <div className="notice notice-ok" style={{ marginTop: 14 }}>
                    Recovered after a failed attempt. First failed {formatDateTime(recovery.failedAt)}, then
                    confirmed {formatDateTime(recovery.confirmedAt)}.
                  </div>
                ) : null}

                {detail.live?.warnings?.length ? (
                  <div className="notice notice-warn" style={{ marginTop: 14 }}>
                    {detail.live.warnings.join(" ")}
                  </div>
                ) : null}
                {!detail.target.archived && detail.liveError ? (
                  <div className="notice notice-warn" style={{ marginTop: 14 }}>
                    Live read degraded: {detail.liveError}
                  </div>
                ) : null}

                {!detail.target.archived && detail.live ? (
                  <FundingHealth
                    target={detail.target}
                    live={detail.live}
                    config={config}
                    onDone={(message) => setToast(message)}
                  />
                ) : null}

                {!detail.target.archived ? (
                  <div className="detail-section">
                    <TargetActions
                      target={detail.target}
                      onDone={(message) => {
                        setToast(message);
                        load();
                        if (selectedId) {
                          fetch(`/api/targets/${encodeURIComponent(selectedId)}`, { cache: "no-store" })
                            .then((response) => (response.ok ? response.json() : null))
                            .then((data) => {
                              if (data) setDetail(data as ApiTargetDetail);
                            })
                            .catch(() => undefined);
                        }
                      }}
                    />
                  </div>
                ) : null}

                <div className="detail-section">
                  <details className="evidence-disclosure" open>
                    <summary>
                      Full evidence timeline
                      <span>{detail.evidence.length} steps</span>
                    </summary>
                    <EvidenceTimeline steps={detail.evidence} />
                  </details>
                </div>

                <div className="detail-section">
                  <h3>Renewal history</h3>
                  {detail.renewals.length === 0 ? (
                    <p className="app-page-sub">No renewal records yet.</p>
                  ) : (
                    detail.renewals.slice(0, 7).map((renewal) => (
                      <div className="renewal-row" key={renewal.id}>
                        <span>
                          <strong style={{ display: "block", color: "var(--ink)" }}>
                            {renewal.status.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
                          </strong>
                          <span style={{ display: "block", marginTop: 2 }}>{formatDateTime(renewal.createdAt)}</span>
                        </span>
                        <span style={{ textAlign: "right" }}>
                          {renewal.callbackTxHash ? (
                            <a
                              className="hash-link"
                              href={`https://sepolia.etherscan.io/tx/${renewal.callbackTxHash}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {shortHash(renewal.callbackTxHash, 4)}
                            </a>
                          ) : (
                            <span>pending</span>
                          )}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="detail-section">
                  <h3>Contract</h3>
                  <a
                    href={`https://sepolia.etherscan.io/address/${detail.target.vaultAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="hash-link"
                  >
                    Vault {shortHash(detail.target.vaultAddress, 5)}
                    <ExternalLink size={12} style={{ display: "inline", marginLeft: 4 }} />
                  </a>
                  <a
                    href={`/api/targets/${encodeURIComponent(detail.target.id)}`}
                    className="hash-link"
                    style={{ display: "block", marginTop: 8 }}
                  >
                    Raw target JSON
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="panel">
              <div className="empty-state">
                <h3>Select a target</h3>
                <p>Pick a target to read the live expiry, the vault balance and the proof trail.</p>
              </div>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
