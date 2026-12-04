# Solyn

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

The first targets are ENSv2 names and a reference on-chain coverage policy. A user funds a vault, sets a renewal window, and leaves it alone. A Reactive contract on Lasna owns the schedule and retry state machine. The vault renews the target on Sepolia, verifies the live expiry, and records the proof. If a renewal fails, Solyn retries through the grace period and shows exactly what needs to be fixed.

Status: contracts, live loops, indexer and API are working on testnet. Frontend is paused for design input. Testnet only.

## Why

Renewals fail silently. Uniswap founder Hayden Adams lost `hayden.eth` after a renewal lapse and paid 12.65 ETH to get it back. A retiree lost 24 years of long-term care coverage after two premiums were missed during a hospital stay. A North Carolina family lost coverage after one missed payment.

Solyn removes the manual dependency for renewable on-chain assets and makes every renewal observable.

## Documents

- [PRD.md](PRD.md): product requirements, evidence, scope, acceptance criteria.
- [TRD.md](TRD.md): technical requirements, contracts, schema, API, security, testing.
- [architecture.md](architecture.md): system diagrams, flows, state machine, trust boundaries.
- [Projectplan.md](Projectplan.md): timeline, workstreams, risks, verification checklist.
- [AGENTS.md](AGENTS.md): operating rules.
- [docs/testing.md](docs/testing.md): invariant, fork, two-chain and live testing layers.
- [docs/security.md](docs/security.md): access-control matrix, invariants and known limitations.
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

## Live testnet deployment

| Contract | Address |
|---|---|
| SolynVault (Sepolia) | `0xb94f900f2a025078e759799d6b35c33d1543f044` |
| SolynReactive (Lasna) | `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974` |
| SolynENSv2Adapter (Sepolia) | `0x042e43a3af79dfee0baf730087514b9f82ae1e96` |
| CarePolicy (Sepolia) | `0x6a947b418493688ab24d348b691fdf5196cb541a` |
| EthReserve (Sepolia) | `0x417332f25f55f5996cb1fe3ca9a655b42573da78` |
| ENSv2 ETHRegistrar | `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca` |
| ENSv2 ETHRegistry | `0x657ea849311d3d5823348dded7c2aaafb3ede09e` |

The deployed contracts renewed three ENSv2 names and the demo coverage policy through Reactive Lasna. See [evidence/verification.md](evidence/verification.md) for the loop table and [evidence/loops.json](evidence/loops.json) for the full transaction hashes.

## Build status

- Product and technical docs: complete draft.
- Contracts: deployed and tested. 80 Foundry tests pass, including invariants, an ENSv2 fork test, two-chain cases and the V2 scheduler suite. A targeted mutation test kills 8/8 security regressions.
- Backend: Next.js API, Drizzle schema, Neon database and bidirectional indexer working.
- Frontend: paused until DESIGN.md is updated.
- Live evidence: three ENSv2 renewals and multiple policy renewals recorded, including a real failure and recovery.

## Live API

The backend is deployed at [https://solyn-liart.vercel.app](https://solyn-liart.vercel.app).

- Health and indexer state: `https://solyn-liart.vercel.app/api/health`
- Targets: `https://solyn-liart.vercel.app/api/targets`
- Evidence: `https://solyn-liart.vercel.app/api/evidence`
- Config: `https://solyn-liart.vercel.app/api/config`

A cron job on the VPS runs the indexer every five minutes, reconciliation every fifteen minutes and a live canary four times an hour. The on-chain automation does not depend on the API, the indexer or the canary. The V2 scheduler with dynamic cron tiers and a due queue is implemented and tested; the live demo still uses V1 until V2 passes a canary cycle.

## Verify it yourself

1. Check the live API health and indexer state: `https://solyn-liart.vercel.app/api/health`.
2. Open a target and its transaction trail: `https://solyn-liart.vercel.app/api/targets`.
3. Read the vault and the ENS registry directly:

```bash
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetExpiry(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetBalance(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
```

4. Compare every transaction in [evidence/loops.json](evidence/loops.json) against the Sepolia and Lasna explorers.

The chain is the source of truth. The database and API are a read model.

## Reliability evidence

The live testnet run includes a real failure and recovery. The policy target was deliberately underfunded, the vault rejected a renewal with `insufficient_balance`, the reactive contract scheduled a retry, the owner topped up, and the retry renewed the policy. The full sequence is in [evidence/verification.md](evidence/verification.md).

The frontend is the next checkpoint. It stays paused until `DESIGN.md` is updated.
