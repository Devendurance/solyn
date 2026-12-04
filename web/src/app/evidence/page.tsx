import type { Metadata } from "next";
import Link from "next/link";

import { SiteNav } from "@/components/site-nav";
import { SiteFooter } from "@/components/site-footer";
import { EvidenceTimeline } from "@/components/evidence-timeline";
import { CopyButton } from "@/components/copy-button";
import { ArrowUpRight, ExternalLink } from "@/components/icons";
import { getEvidencePageData } from "@/lib/evidence-page";
import { liveV2 } from "@/lib/live-v2";
import { stagingCanary } from "@/lib/staging";
import { formatDate, formatDateTime } from "@/lib/target-status";
import { shortHash } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Evidence — Solyn",
  description: "Every Solyn renewal, failure and recovery, with the full transaction trail.",
};

const statusTone: Record<string, string> = {
  confirmed: "chip-ok",
  failed: "chip-danger",
  requested: "chip-warn",
};

export default async function EvidencePage() {
  const data = await getEvidencePageData();

  return (
    <>
      <SiteNav />
      <main id="main">
        <section className="section section-dark evidence-hero">
          <div className="container">
            <span className="eyebrow eyebrow-dark">Evidence</span>
            <h1 className="h2" style={{ marginTop: 16, maxWidth: 900 }}>
              Every renewal, failure and recovery, with the full transaction trail.
            </h1>
            <p className="lead lead-dark" style={{ marginTop: 18 }}>
              The chain is the source of truth. This page reads the indexed events, then links every step
              to Sepolia or Lasna. If the database and the chain disagree, the chain wins.
            </p>
            <div className="evidence-summary">
              <div className="evidence-summary-item">
                <strong>{data.counts.ensTargets}</strong>
                <span>ENS targets</span>
              </div>
              <div className="evidence-summary-item">
                <strong>{data.counts.policyRenewals}</strong>
                <span>Confirmed policy renewals</span>
              </div>
              <div className="evidence-summary-item">
                <strong>{data.counts.failedAttempts}</strong>
                <span>Failed attempts</span>
              </div>
              <div className="evidence-summary-item">
                <strong>{data.counts.recovered}</strong>
                <span>Failure recovered</span>
              </div>
              <div className="evidence-summary-item">
                <strong>{data.counts.tests}</strong>
                <span>Foundry tests</span>
              </div>
            </div>
            {!data.databaseHealthy ? (
              <div className="notice notice-warn" style={{ marginTop: 20 }}>
                The read model is unavailable. The rejection record and the committed evidence files are
                still public.
              </div>
            ) : null}
          </div>
        </section>

        <section className="section section-light">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Live loops</span>
              <h2 className="h2">Follow the origin, the Reactive check and the callback.</h2>
              <p className="body" style={{ marginTop: 14 }}>
                Each card shows the latest four steps. Open a target for the complete trail. The V1
                records stay visible after the V2 cutover.
              </p>
            </div>
            <div className="evidence-target-grid">
              {data.targets.map((target) => (
                <article className="panel evidence-target-card" key={target.id}>
                  <div className="panel-head">
                    <div>
                      <span className="metric-label">
                        {target.kind === "ens" ? "ENSv2 target" : "Coverage policy"}
                      </span>
                      <h3 className="detail-title" style={{ fontSize: 22 }}>{target.label}</h3>
                    </div>
                    <span className={`chip chip-light ${target.archived ? "chip-muted" : target.cancelled ? "chip-muted" : target.active ? "chip-ok" : "chip-muted"}`}>
                      {target.archived ? "V1 archive" : target.cancelled ? "Cancelled" : target.active ? "Active" : "Paused"}
                    </span>
                  </div>
                  <div className="panel-body">
                    <div className="row gap-6 wrap" style={{ marginBottom: 16 }}>
                      <span className="app-page-sub">Expiry {formatDate(target.expiry)}</span>
                      <span className="app-page-sub">Target #{target.targetId}</span>
                      <span className="app-page-sub">{target.owner === "0x0000000000000000000000000000000000000000" ? "" : shortHash(target.owner, 4)}</span>
                    </div>
                    <EvidenceTimeline steps={target.evidence} />
                    <div className="row gap-4 wrap" style={{ marginTop: 16 }}>
                      <span className="app-page-sub">
                        {target.evidenceTotal} steps recorded
                      </span>
                      <Link
                        href={`/app?target=${encodeURIComponent(target.id)}`}
                        className="hash-link"
                      >
                        Open the full trail
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-paper">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow">Recent ledger</span>
              <h2 className="h2">A renewal row is not proof until the hashes resolve.</h2>
            </div>
            <div className="panel">
              <div className="evidence-ledger-head">
                <span>Target</span>
                <span>Status</span>
                <span>Expiry</span>
                <span>Reactive</span>
                <span>Callback</span>
              </div>
              {data.ledger.map((row) => (
                <div className="evidence-ledger-row" key={row.id}>
                  <span className="evidence-ledger-target">
                    <strong>{row.label}</strong>
                    <span>{row.kind === "ens" ? "ENSv2" : "Policy"} · {formatDateTime(row.createdAt)}</span>
                  </span>
                  <span>
                    <span className={`chip chip-light ${statusTone[row.status] ?? "chip-muted"}`}>
                      {row.status}
                    </span>
                  </span>
                  <span className="evidence-ledger-expiry">
                    {row.oldExpiry && row.newExpiry
                      ? `${formatDate(row.oldExpiry)} → ${formatDate(row.newExpiry)}`
                      : "No expiry change"}
                  </span>
                  <span className="evidence-ledger-hash">
                    {row.reactiveTxHash ? (
                      <>
                        <a
                          href={`https://lasna.reactscan.net/tx/${row.reactiveTxHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hash-link"
                        >
                          {shortHash(row.reactiveTxHash, 4)}
                        </a>
                        <CopyButton value={row.reactiveTxHash} label="Copy Reactive hash" />
                      </>
                    ) : (
                      <span className="muted">none</span>
                    )}
                  </span>
                  <span className="evidence-ledger-hash">
                    {row.callbackTxHash ? (
                      <>
                        <a
                          href={`https://sepolia.etherscan.io/tx/${row.callbackTxHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="hash-link"
                        >
                          {shortHash(row.callbackTxHash, 4)}
                        </a>
                        <CopyButton value={row.callbackTxHash} label="Copy callback hash" />
                      </>
                    ) : (
                      <span className="muted">pending</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-light">
          <div className="container evidence-reject-grid">
            <div>
              <span className="eyebrow">Rejected invalid caller</span>
              <h2 className="h2" style={{ marginTop: 14 }}>
                A direct call cannot renew.
              </h2>
              <p className="body" style={{ marginTop: 16 }}>
                The deployer sent a direct EOA call to the V1 vault callback. The caller was not the
                callback proxy, so the V1 vault reverted with <code>NotAuthorized(address,address)</code>.
                The transaction is public.
              </p>
              <a
                href={data.invalidCaller.explorer}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost"
                style={{ marginTop: 16 }}
              >
                View the reverted transaction
                <ArrowUpRight size={15} />
              </a>
            </div>
            <div className="panel evidence-reject-card">
              <div className="panel-body">
                <div className="evidence-step-meta">
                  <span className="chip chip-light chip-danger">reverted</span>
                  <span className="mono">{data.invalidCaller.selector}</span>
                </div>
                <div className="detail-metrics" style={{ marginTop: 16 }}>
                  <div className="detail-metric">
                    <span>Error</span>
                    <strong>{data.invalidCaller.reason}</strong>
                  </div>
                  <div className="detail-metric">
                    <span>Chain</span>
                    <strong>Sepolia</strong>
                  </div>
                </div>
                <div className="evidence-ledger-hash" style={{ marginTop: 16 }}>
                  <a
                    href={data.invalidCaller.explorer}
                    target="_blank"
                    rel="noreferrer"
                    className="hash-link"
                  >
                    {shortHash(data.invalidCaller.transactionHash, 6)}
                  </a>
                  <CopyButton value={data.invalidCaller.transactionHash} label="Copy rejected transaction hash" />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-paper" id="v2">
          <div className="container">
            <span className="eyebrow">Live V2</span>
            <h2 className="h2" style={{ marginTop: 14 }}>
              The due queue and dynamic cron tier, on the production vault.
            </h2>
            <p className="lead" style={{ marginTop: 16 }}>
              The live dashboard now uses this V2 vault and V2 scheduler. The three ENS targets moved
              with their balances, and a fresh coverage policy renews every 300 seconds. The V1 vault
              is the archive. Nothing here is a mock.
            </p>
            <div className="evidence-summary" style={{ marginTop: 28 }}>
              <div className="evidence-summary-item">
                <strong>3</strong>
                <span>ENS targets migrated</span>
              </div>
              <div className="evidence-summary-item">
                <strong>13.758897</strong>
                <span>ENS test USDC moved</span>
              </div>
              <div className="evidence-summary-item">
                <strong>300s</strong>
                <span>Live policy term</span>
              </div>
            </div>
            <div className="panel" style={{ marginTop: 24 }}>
              <div className="evidence-ledger-head">
                <span>Contract</span>
                <span>Address</span>
                <span>Status</span>
              </div>
              {Object.entries(liveV2.contracts).map(([name, address]) => (
                <div className="evidence-ledger-row" key={name} style={{ gridTemplateColumns: "160px 1fr 100px" }}>
                  <span className="evidence-ledger-target"><strong>{name}</strong></span>
                  <span className="evidence-ledger-hash">
                    <span className="mono">{address}</span>
                    <CopyButton value={address} label={`Copy live V2 ${name} address`} />
                  </span>
                  <span><span className="chip chip-light chip-ok">Sourcify</span></span>
                </div>
              ))}
            </div>
            <div className="row gap-6 wrap" style={{ marginTop: 16 }}>
              <a
                href={`https://lasna.reactscan.net/tx/${liveV2.firstRenewal.reactiveTx}`}
                target="_blank"
                rel="noreferrer"
                className="hash-link"
              >
                First V2 check
              </a>
              <a
                href={`https://sepolia.etherscan.io/tx/${liveV2.firstRenewal.callbackTx}`}
                target="_blank"
                rel="noreferrer"
                className="hash-link"
              >
                First V2 renewal
              </a>
              <a
                href="https://github.com/Devendurance/solyn/blob/main/evidence/live-v2.json"
                target="_blank"
                rel="noreferrer"
                className="hash-link"
              >
                live-v2.json <ExternalLink size={12} style={{ display: "inline" }} />
              </a>
            </div>
            <p className="body" style={{ marginTop: 20 }}>
              The earlier staging canary is a separate deployment. Its first cycle is at{" "}
              <a
                href={`https://lasna.reactscan.net/tx/${stagingCanary.renewal.reactiveTx}`}
                target="_blank"
                rel="noreferrer"
                className="hash-link"
              >
                {shortHash(stagingCanary.renewal.reactiveTx, 4)}
              </a>{" "}
              and{" "}
              <a
                href={`https://sepolia.etherscan.io/tx/${stagingCanary.renewal.callbackTx}`}
                target="_blank"
                rel="noreferrer"
                className="hash-link"
              >
                {shortHash(stagingCanary.renewal.callbackTx, 4)}
              </a>
              . It is not the live vault.
            </p>
          </div>
        </section>

        <section className="section section-dark">
          <div className="container">
            <div className="section-heading">
              <span className="eyebrow eyebrow-dark">Verify yourself</span>
              <h2 className="h2">Do not take our word for it.</h2>
            </div>
            <div className="evidence-verify-grid">
              <div className="panel evidence-verify-card">
                <div className="panel-body">
                  <h3>Read the vault</h3>
                  <pre className="evidence-code">
{`cast call 0x922e635e8d0e183235dedb7bb8c8c9f317d6d949 \\
  'targetExpiry(uint256)(uint256)' 1 \\
  --rpc-url https://ethereum-sepolia-rpc.publicnode.com`}
                  </pre>
                </div>
              </div>
              <div className="panel evidence-verify-card">
                <div className="panel-body">
                  <h3>Read the files</h3>
                  <p className="body" style={{ marginTop: 8 }}>
                    The full loop snapshot and the rejection record are committed in the repository.
                  </p>
                  <div className="stack gap-2" style={{ marginTop: 12 }}>
                    <a
                      href="https://github.com/Devendurance/solyn/blob/main/evidence/loops.json"
                      target="_blank"
                      rel="noreferrer"
                      className="hash-link"
                    >
                      loops.json <ExternalLink size={12} style={{ display: "inline" }} />
                    </a>
                    <a
                      href="https://github.com/Devendurance/solyn/blob/main/evidence/rejections.json"
                      target="_blank"
                      rel="noreferrer"
                      className="hash-link"
                    >
                      rejections.json <ExternalLink size={12} style={{ display: "inline" }} />
                    </a>
                    <a
                      href="https://github.com/Devendurance/solyn/blob/main/evidence/live-v2.json"
                      target="_blank"
                      rel="noreferrer"
                      className="hash-link"
                    >
                      live-v2.json <ExternalLink size={12} style={{ display: "inline" }} />
                    </a>
                    <Link href="/app" className="hash-link">
                      Open the app
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
