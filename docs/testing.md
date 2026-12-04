# Solyn Testing Guide

## Layers

### 1. Unit and state tests

Run:

```bash
cd contracts
forge test
```

The suite covers target creation, deposits, withdrawals, pause, resume, cancel, guardian permissions, renewal success, duplicate callbacks, invalid callers, insufficient balance, cost caps, ownership changes, expiry, lapsed targets and adapter failures.

### 2. Invariant and stateful fuzz tests

Run:

```bash
cd contracts
forge test --match-contract SolynVaultInvariantTest -vv
```

The handler fuzzes deposits, withdrawals, renewals, pauses, resumes, cancellations and time warps. The invariants check reserve accounting, ERC20 solvency, expiry monotonicity and cancelled-target freezes. The last local run executed 2,048 handler calls with zero reverts.

### 3. Fork tests against real ENSv2

Run:

```bash
cd contracts
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com \
  forge test --match-contract SolynENSv2ForkTest -vv
```

The test pins a Sepolia block, deploys the real ENSv2 adapter, vault and ETH reserve, adds `solyn-v2-101.eth`, and renews it through the real `ETHRegistrar` and `ETHRegistry`. It impersonates the real callback proxy so the vault authorization path is exercised without spending real funds.

### 4. Two-chain local harness

Run:

```bash
cd contracts
forge test --match-contract SolynLoopTest -vv
```

The harness runs the actual `SolynReactive` and `SolynVault` with the system contract, callback proxy and adapter boundaries simulated. It covers normal renewal, duplicate callback, paused target, stale callback after grace, insufficient balance and live retry recovery.

## Live evidence

The testnet deployment has real ENSv2 and policy renewals, including a real failure and recovery. See `evidence/verification.md` and `evidence/loops.json`.

## CI

`.github/workflows/ci.yml` runs:

- `forge fmt --check`
- `forge test`, including the invariant and fork tests
- web lint, typecheck, unit tests and production build

`.github/workflows/security.yml` runs Slither as an advisory job.

## Indexer reconciliation

Run:

```bash
cd web
pnpm tsx scripts/reconcile.ts
```

The script compares stored target state with live chain state, checks indexer lag, and reports reactive and callback reserves and debt. Exit code 1 means a mismatch, debt, or a low reserve. The VPS runs it on a separate cron schedule.

## What is not yet implemented

- Mutation testing is not wired into CI.
- The staging canary is currently the live testnet deployment. A separate canary deployment with its own budget should be used before mainnet.
- The V2 scheduler is implemented in `SolynReactiveV2.sol` with 16 dedicated tests. It is not deployed or wired into the indexer/API. The live demo still uses V1 until V2 passes a canary cycle. V2 covers dynamic cron tiers, a sorted due queue, pending timeouts, funding heartbeats and cycles. Direct external ENSv2/coverage renewal subscriptions are not wired; the next check reconciles live state instead.

## Production gate

Before mainnet:

- Audit the vault, reserve, adapters and reactive scheduler.
- Replace the temporary database with a permanent Neon or managed Postgres instance.
- Run the V2 scheduler on a staging canary for at least a full renewal cycle.
- Add alerting for debt, low reserves, missed heartbeats and indexer lag.
- Add a multi-target, multi-user load test.
- Publish the final verification report.
