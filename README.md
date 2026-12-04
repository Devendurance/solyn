# Solyn

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

The first targets are ENS names and a reference on-chain coverage policy. A user funds a vault, sets a renewal window, and leaves it alone. A Reactive contract on Lasna owns the schedule and retry state machine. The vault renews the target on Sepolia, verifies the live expiry, and records the proof. If a renewal fails, Solyn retries through the grace period and shows exactly what needs to be fixed.

Status: build in progress. Testnet only.

## Why

Renewals fail silently. Uniswap founder Hayden Adams lost `hayden.eth` after a renewal lapse and paid 12.65 ETH to get it back. A retiree lost 24 years of long-term care coverage after two premiums were missed during a hospital stay. A North Carolina family lost coverage after one missed payment.

Solyn removes the manual dependency for renewable on-chain assets and makes every renewal observable.

## Documents

- [PRD.md](PRD.md): product requirements, evidence, scope, acceptance criteria.
- [TRD.md](TRD.md): technical requirements, contracts, schema, API, security, testing.
- [architecture.md](architecture.md): system diagrams, flows, state machine, trust boundaries.
- [Projectplan.md](Projectplan.md): timeline, workstreams, risks, verification checklist.
- [AGENTS.md](AGENTS.md): operating rules.
- [DESIGN.md](DESIGN.md): design system placeholder. Frontend work is paused until it is updated.

## Repository layout

```
contracts/    Foundry contracts and tests
web/          Next.js backend and later frontend
scripts/      deployment and evidence scripts
deployments/  public deployment records
evidence/     live loop evidence
agent-state/  session state
```

## Networks

- Settlement: Ethereum Sepolia, chain ID 11155111.
- Automation: Reactive Lasna, chain ID 5318007.

## Build status

- Product and technical docs: complete draft.
- Contracts: not started.
- Backend: not started.
- Frontend: paused for design input.
- Live evidence: none yet.

No transaction hashes or contract addresses will be published until they are real and verified on-chain.
