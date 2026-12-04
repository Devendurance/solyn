import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";

import { SiteNav } from "@/components/site-nav";
import { SiteFooter } from "@/components/site-footer";
import { SmoothScroll } from "@/components/smooth-scroll";
import { RevealController } from "@/components/reveal-controller";
import { Logo } from "@/components/logo";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  ExternalLink,
  Refresh,
  Shield,
} from "@/components/icons";
import { formatAmount, formatDate, getLandingData, truncateHash } from "@/lib/landing";
import { invalidCallerRejection } from "@/lib/rejection";

export const dynamic = "force-dynamic";

const delay = (ms: number): CSSProperties => ({ "--reveal-delay": `${ms}ms` }) as CSSProperties;

export default async function HomePage() {
  const data = await getLandingData();
  const target = data.solutionTarget;
  const targetKind = target.kind === "ens" ? "ENSv2 name" : "Coverage policy";
  const targetAsset = target.kind === "ens" ? "ENS USDC" : "Aave USDC";
  const statusLabel = target.cancelled ? "Cancelled" : target.active ? "Active" : "Paused";
  const statusTone = target.cancelled ? "chip-danger" : target.active ? "chip-ok" : "chip-muted";

  return (
    <>
      <SmoothScroll />
      <RevealController />
      <SiteNav />

      <main id="main">
        <section className="hero">
          <div className="hero-bg">
            <Image src="/images/hero-glass.jpg" alt="" fill priority sizes="100vw" />
          </div>
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="eyebrow eyebrow-dark" data-reveal>
                Non-custodial renewal safety net
              </span>
              <h1 className="hero-title" data-reveal style={delay(60)}>
                The renewal was a few dollars. The loss cost <em>12.65 ETH.</em>
              </h1>
              <p className="hero-lead" data-reveal style={delay(120)}>
                Solyn watches the live expiry of your ENS name or on-chain policy. It renews inside your
                limits, retries through grace, and records the proof. You keep ownership.
              </p>
              <div className="hero-actions" data-reveal style={delay(180)}>
                <Link href="/app/new?kind=ens" className="btn btn-primary">
                  Add a name
                  <ArrowUpRight size={16} />
                </Link>
                <Link href="#proof" className="btn btn-secondary">
                  See the live evidence
                  <ArrowRight size={16} />
                </Link>
              </div>
              <p className="hero-note" data-reveal style={delay(240)}>
                Testnet demo. No mainnet funds. Unaudited.
              </p>
            </div>

            <div className="hero-visual" data-reveal style={delay(160)}>
              <div className="hero-frame">
                <Image
                  src="/images/hero-ribbon.jpg"
                  alt="A glossy violet ribbon of light folding through a black field"
                  fill
                  priority
                  sizes="(max-width: 900px) 100vw, 46vw"
                />
              </div>
              <div className="hero-float">
                <div className="hero-float-label">
                  <span>Renewal proof</span>
                  <span className={`chip ${statusTone}`} style={{ height: 22, padding: "0 8px", fontSize: 9 }}>
                    {statusLabel}
                  </span>
                </div>
                <div className="hero-float-title">{target.label}</div>
                <div className="hero-float-meta">
                  <span>
                    Expiry <strong>{formatDate(target.expiry)}</strong>
                  </span>
                  <span>
                    Balance <strong>{formatAmount(target.balance)}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="container proof-strip" data-reveal style={delay(260)}>
            <div className="proof-item">
              <strong>{data.stats.ensRenewals}</strong>
              <span>ENS renewals</span>
            </div>
            <div className="proof-item">
              <strong>{data.stats.policyRenewals}</strong>
              <span>Confirmed policy renewals</span>
            </div>
            <div className="proof-item">
              <strong>{data.stats.recovered}</strong>
              <span>Failure recovered</span>
            </div>
            <div className="proof-item">
              <strong>Testnet</strong>
              <span>Sepolia and Lasna</span>
            </div>
          </div>
        </section>

        <section className="section section-light" id="problem">
          <div className="container">
            <div className="section-heading" data-reveal>
              <span className="eyebrow">The problem</span>
              <h2 className="h2">Renewals fail silently.</h2>
            </div>
            <div className="problem-grid" style={{ marginTop: 40 }}>
              <div className="stack gap-6">
                <p className="lead" data-reveal>
                  You pay the same bill for years. Then one cycle slips. A hospital stay. A move. A card
                  change. A busy week.
                </p>
                <p className="body" data-reveal style={delay(80)}>
                  The service does not call. The reminder was not seen. The automatic payment you thought
                  was on was not on. The consequence arrives later, when the name is gone or the coverage
                  has lapsed.
                </p>
              </div>
              <div className="failure-timeline" data-reveal style={delay(120)}>
                <div className="failure-row">
                  <span className="failure-dot" />
                  <div>
                    <strong>Renewal due</strong>
                    <span>The date arrives. Nothing happens.</span>
                  </div>
                </div>
                <div className="failure-row">
                  <span className="failure-dot" />
                  <div>
                    <strong>Grace period</strong>
                    <span>The reminder was not seen.</span>
                  </div>
                </div>
                <div className="failure-row">
                  <span className="failure-dot" />
                  <div>
                    <strong>Lapse</strong>
                    <span>The loss is discovered after the fact.</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="case-grid">
              <article className="case-card" data-reveal>
                <span className="case-number">12.65 ETH</span>
                <span className="case-label">hayden.eth</span>
                <p>
                  The Uniswap founder lost the name to a lapse. It went to public auction. He bought it
                  back for 12.65 ETH.
                </p>
              </article>
              <article className="case-card" data-reveal style={delay(80)}>
                <span className="case-number">24 years</span>
                <span className="case-label">Long-term care</span>
                <p>
                  A retiree paid premiums for 24 years. Two missed payments during a hospital stay
                  cancelled the policy.
                </p>
              </article>
              <article className="case-card" data-reveal style={delay(160)}>
                <span className="case-number">$15,000 to $20,000</span>
                <span className="case-label">One missed payment</span>
                <p>
                  A North Carolina family lost coverage after one missed payment. A treatment was
                  postponed.
                </p>
              </article>
            </div>
            <p className="boundary-line" data-reveal>
              The same pattern shows up in traditional coverage. Solyn does not pay traditional insurers.
              It renews on-chain commitments.
            </p>
          </div>
        </section>

        <section className="section section-dark">
          <div className="container agitation">
            <div>
              <span className="eyebrow eyebrow-dark" data-reveal>
                The gap
              </span>
              <h2 className="agitation-quote" data-reveal style={{ marginTop: 24 }}>
                The bill is small.
                <br />
                The loss is not.
              </h2>
            </div>
            <div className="stack gap-6">
              <p className="agitation-body" data-reveal style={delay(100)}>
                A calendar reminder depends on you seeing it. A card autopay depends on the card working.
                A custodial renewal service depends on you handing over the thing you are trying to
                protect. Each one moves the failure. None of them removes it.
              </p>
              <p className="agitation-body" data-reveal style={delay(160)}>
                The math is asymmetric. The renewal is a small payment once a year. The loss is the name,
                the coverage, or the access, gone in a single cycle.
              </p>
            </div>
          </div>
          <div className="container agitation-foot" data-reveal>
            <span>The reminder is not a safety net.</span>
            <span>Renewal is a reliability problem, not a memory problem.</span>
          </div>
        </section>

        <section className="section section-light" id="solution">
          <div className="container">
            <div className="section-header">
              <div className="section-heading">
                <span className="eyebrow" data-reveal>
                  The solution
                </span>
                <h2 className="h2" data-reveal style={delay(60)}>
                  Solyn does the renewal. You keep the thing.
                </h2>
              </div>
              <p className="lead" data-reveal style={delay(120)}>
                Add a name or policy. Fund a vault. Set the window, the duration, the grace period and the
                maximum cost. Solyn checks the live state before it pays.
              </p>
            </div>

            <div className="solution-grid">
              <div className="solution-copy">
                <p className="body" data-reveal>
                  A Reactive contract on Lasna owns the schedule and the retry state machine. When the
                  target enters its window, the vault checks the live expiry and ownership, pays the exact
                  cost, and records the new expiry.
                </p>
                <p className="body" data-reveal style={delay(60)}>
                  If the renewal fails, Solyn retries through grace and shows you the shortfall, the
                  deadline and the next attempt. The vault never holds the name or the policy. It holds
                  only the renewal funds. You can pause, cancel or withdraw at any time.
                </p>
                <div className="proof-lines" data-reveal style={delay(100)}>
                  <div className="proof-line">
                    <span className="proof-line-icon">
                      <Shield size={18} />
                    </span>
                    <div>
                      <strong>Live state, not a guess</strong>
                      <span>The vault reads expiry and ownership before it pays.</span>
                    </div>
                  </div>
                  <div className="proof-line">
                    <span className="proof-line-icon">
                      <Clock size={18} />
                    </span>
                    <div>
                      <strong>Your limits, not ours</strong>
                      <span>A maximum cost stops a price spike.</span>
                    </div>
                  </div>
                  <div className="proof-line">
                    <span className="proof-line-icon">
                      <Refresh size={18} />
                    </span>
                    <div>
                      <strong>A failure path you can see</strong>
                      <span>Failed attempts, retries and recoveries are recorded.</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="solution-card" data-reveal style={delay(80)}>
                <div className="solution-card-head">
                  <div>
                    <div className="metric-label">Target / {targetKind}</div>
                    <div className="solution-target">{target.label}</div>
                  </div>
                  <span className={`chip ${statusTone}`}>{statusLabel}</span>
                </div>
                <div className="solution-metrics">
                  <div>
                    <div className="metric-label">Expiry</div>
                    <div className="metric-value">{formatDate(target.expiry)}</div>
                  </div>
                  <div>
                    <div className="metric-label">Balance</div>
                    <div className="metric-value">{formatAmount(target.balance)}</div>
                  </div>
                  <div>
                    <div className="metric-label">Asset</div>
                    <div className="metric-value">{targetAsset}</div>
                  </div>
                  <div>
                    <div className="metric-label">Owner</div>
                    <div className="metric-value">You</div>
                  </div>
                </div>
                <div className="timeline">
                  {[
                    ["Window opens", "The live expiry enters your renewal window.", "Set by you"],
                    ["Live state checked", "Expiry and owner match the target.", "On chain"],
                    ["Renewal paid", "The exact quote, capped by your maximum.", "Exact cost"],
                    ["Proof recorded", "Old and new expiry, transaction hash.", "Sepolia + Lasna"],
                  ].map(([title, sub, time]) => (
                    <div className="timeline-row" key={title}>
                      <span className="timeline-dot" />
                      <div>
                        <div className="timeline-title">{title}</div>
                        <div className="timeline-sub">{sub}</div>
                      </div>
                      <span className="timeline-time">{time}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-dark" id="how-it-works">
          <div className="container">
            <div className="section-heading" data-reveal>
              <span className="eyebrow eyebrow-dark">How it works</span>
              <h2 className="h2">Five steps. Then it keeps watch.</h2>
              <p className="lead lead-dark" style={{ marginTop: 8 }}>
                No Solyn server sits in the execution path. The schedule and the retry state machine live
                on Reactive.
              </p>
            </div>
            <div className="steps" style={{ marginTop: 56 }}>
              {[
                ["Add", "Connect a wallet. Add an ENS name or an on-chain policy."],
                ["Fund", "Deposit the renewal asset into a dedicated vault."],
                ["Set your limits", "Choose the window, duration, grace and maximum cost."],
                ["Solyn watches", "A Reactive contract checks the live expiry and triggers the renewal."],
                ["Renewed, with proof", "The vault pays, the expiry moves, and every step is recorded."],
              ].map(([title, body], index) => (
                <div className="step" key={title} data-reveal style={delay(index * 70)}>
                  <span className="step-dot" />
                  <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="step-title">{title}</span>
                  <p className="step-body">{body}</p>
                </div>
              ))}
            </div>
            <div className="steps-foot" data-reveal>
              <span>You can pause, cancel or withdraw at any time.</span>
              <span>Testnet only. Unaudited.</span>
            </div>
          </div>
        </section>

        <section className="section section-light" id="proof">
          <div className="container">
            <div className="section-header">
              <div className="section-heading">
                <span className="eyebrow" data-reveal>
                  Evidence
                </span>
                <h2 className="h2" data-reveal style={delay(60)}>
                  Do not take our word for it. Check the chain.
                </h2>
              </div>
              <p className="lead" data-reveal style={delay(120)}>
                Solyn has renewed three ENSv2 names on Sepolia and multiple policy terms through Reactive
                Lasna. One policy renewal failed with insufficient_balance. The retry was scheduled, the
                owner topped up, and the next attempt succeeded.
              </p>
            </div>

            <div className="proof-layout">
              <div>
                <div className="stat-grid" data-reveal>
                  <div className="stat">
                    <strong>{data.stats.ensRenewals}</strong>
                    <span>ENS renewals</span>
                  </div>
                  <div className="stat">
                    <strong>{data.stats.policyRenewals}</strong>
                    <span>Confirmed policy renewals</span>
                  </div>
                  <div className="stat">
                    <strong>{data.stats.failedAttempts}</strong>
                    <span>Failed attempts</span>
                  </div>
                  <div className="stat">
                    <strong>{data.stats.tests}</strong>
                    <span>Foundry tests</span>
                  </div>
                </div>
                <div className="stack gap-3" data-reveal style={{ marginTop: 24, alignItems: "flex-start", ...delay(80) }}>
                  <p className="body">
                    A real failure and recovery are public. Duplicate and invalid callbacks are rejected
                    on chain.
                  </p>
                  <Link href="/evidence" className="btn btn-ghost">
                    Read the full evidence
                    <ArrowUpRight size={15} />
                  </Link>
                  <a
                    href="/evidence#v2"
                    className="hash-link"
                  >
                    V2 scheduler live on the production vault
                    <ExternalLink size={12} style={{ display: "inline", marginLeft: 4 }} />
                  </a>
                </div>
              </div>

              <div className="evidence-card" data-reveal style={delay(100)}>
                <div className="evidence-head">
                  <div>
                    <div className="metric-label">Recent renewals</div>
                    <div className="evidence-title">The proof trail</div>
                  </div>
                  <span className="chip chip-ok">{data.apiHealthy ? "Indexed" : "Cached"}</span>
                </div>
                {data.latest.map((renewal) => {
                  const confirmed = renewal.status === "confirmed";
                  return (
                    <div className="evidence-row" key={renewal.id}>
                      <span className="mono" style={{ color: confirmed ? "var(--mint)" : "var(--coral)" }}>
                        {confirmed ? "Confirmed" : renewal.status}
                      </span>
                      <span>
                        <span style={{ display: "block", color: "var(--ivory)" }}>{renewal.label}</span>
                        <span className="chain">
                          {confirmed
                            ? `${formatDate(renewal.oldExpiry)} → ${formatDate(renewal.newExpiry)}`
                            : "No expiry change"}
                        </span>
                      </span>
                      {renewal.callbackTx ? (
                        <a
                          className="hash-link"
                          href={`https://sepolia.etherscan.io/tx/${renewal.callbackTx}`}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`View ${renewal.label} callback transaction`}
                        >
                          {truncateHash(renewal.callbackTx)}
                        </a>
                      ) : (
                        <span className="mono">pending</span>
                      )}
                    </div>
                  );
                })}
                <div className="evidence-row">
                  <span className="mono" style={{ color: "var(--coral)" }}>
                    Rejected
                  </span>
                  <span>
                    <span style={{ display: "block", color: "var(--ivory)" }}>Direct EOA callback</span>
                    <span className="chain">{invalidCallerRejection.reason}</span>
                  </span>
                  <a
                    className="hash-link"
                    href={invalidCallerRejection.explorer}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="View the rejected invalid caller transaction"
                  >
                    {truncateHash(invalidCallerRejection.transactionHash)}
                  </a>
                </div>
                <div className="evidence-foot">
                  <span>Sepolia + Lasna</span>
                  <a
                    href="https://github.com/Devendurance/solyn/blob/main/evidence/loops.json"
                    target="_blank"
                    rel="noreferrer"
                    className="hash-link"
                    style={{ color: "var(--ion-soft)" }}
                  >
                    Raw JSON
                    <ExternalLink size={12} style={{ display: "inline", marginLeft: 4 }} />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-paper" id="trust">
          <div className="container">
            <div className="section-heading" data-reveal>
              <span className="eyebrow">Trust</span>
              <h2 className="h2">The questions a careful person asks.</h2>
            </div>
            <div className="faq-grid" style={{ marginTop: 40 }}>
              {[
                [
                  "The vault never holds the name",
                  "It can only pay the renewal. You can pause, cancel or withdraw at any time.",
                ],
                [
                  "What if the price rises?",
                  "You set a maximum cost. If the quote exceeds it, Solyn fails safely and tells you the gap.",
                ],
                [
                  "What if the renewal fails?",
                  "Solyn records the reason, retries with backoff, and shows the deadline. You can top up or pay manually.",
                ],
                [
                  "What if I sell the name?",
                  "The vault checks the live owner before every renewal. If ownership changed, it stops.",
                ],
                [
                  "Is it audited?",
                  "No. Solyn is testnet only and unaudited. Every claim links to a transaction you can verify.",
                ],
                [
                  "Is this insurance?",
                  "No. Solyn does not adjudicate claims, replace insurers, or cover losses. It renews a specific on-chain commitment.",
                ],
              ].map(([question, answer], index) => (
                <div className="faq-item" key={question} data-reveal style={delay(index * 50)}>
                  <h3>{question}</h3>
                  <p>{answer}</p>
                </div>
              ))}
            </div>
            <p className="boundary-line" data-reveal>
              The chain is the source of truth. The database and API are a read model.
            </p>
          </div>
        </section>

        <section className="cta">
          <div className="cta-bg">
            <Image src="/images/hero-glass.jpg" alt="" fill sizes="100vw" />
          </div>
          <div className="container cta-inner">
            <Logo tone="dark" wordmark={false} />
            <h2 data-reveal>Keep what you can&apos;t replace.</h2>
            <p data-reveal style={delay(60)}>
              Add a name. Fund the vault. Set the limits. Let Solyn watch the expiry.
            </p>
            <div className="cta-actions" data-reveal style={delay(120)}>
              <Link href="/app/new?kind=ens" className="btn btn-primary">
                Add a name
                <ArrowUpRight size={16} />
              </Link>
              <Link href="#proof" className="btn btn-secondary">
                Read the evidence
                <ArrowRight size={16} />
              </Link>
            </div>
            <p className="hero-note" data-reveal style={delay(160)}>
              Testnet only. No mainnet funds.
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
