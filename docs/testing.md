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

## Targeted mutation testing

Run:

```bash
cd contracts
python3 scripts/mutation_test.py
```

The script applies eight security-critical regressions one at a time: callback sender spoofing, cost cap removal, renewal interval removal, owner-change bypass, missing balance debit, non-advancing renewal acceptance, adapter allowlist bypass and guardian withdrawal. Each mutation must make its named test fail. The script restores the source after every run and writes `evidence/mutation.json`. The current score is 8/8 killed. This is a targeted smoke test, not an exhaustive mutant generator. CI runs it after the normal suite.

## Indexer reconciliation

Run:

```bash
cd web
pnpm tsx scripts/reconcile.ts
```

The script compares stored target state with live chain state, checks indexer lag, and reports reactive and callback reserves and debt. Exit code 1 means a mismatch, debt, or a low reserve. The VPS runs it on a separate cron schedule and writes the report to `~/.local/state/solyn/`.

## Live canary and funding alerts

Run:

```bash
cd web
pnpm tsx scripts/canary.ts
```

The canary checks database reachability, indexer freshness and lag, target expiry and balance agreement with the chain, expired active targets, reserve balances, debt and the latest indexed event. Read-model drift is a warning because a renewal can land between indexer runs. Expired active targets, stale indexing, debt and low reserves are critical. It exits non-zero on a critical finding and POSTs the report to `ALERT_WEBHOOK_URL` when that variable is set. The VPS runs it every fifteen minutes. This is an operational canary for the live testnet deployment, not a separate staging deployment.

## What is not yet implemented

- A separate staging deployment with its own budget and its own V2 scheduler. The live operational canary does not replace that gate.
- The V2 scheduler is implemented in `SolynReactiveV2.sol` with 16 dedicated tests. It is not deployed or wired into the indexer/API. The live demo still uses V1 until V2 passes a canary cycle. V2 covers dynamic cron tiers, a sorted due queue, pending timeouts, funding heartbeats and cycles. Direct external ENSv2/coverage renewal subscriptions are not wired; the next check reconciles live state instead.

## Production gate

Before mainnet:

- Audit the vault, reserve, adapters and reactive scheduler.
- Replace the temporary database with a permanent Neon or managed Postgres instance.
- Run the V2 scheduler on a staging canary for at least a full renewal cycle.
- Promote the live canary to a separate staging deployment with its own alert route.
- Add a multi-target, multi-user load test.
- Publish the final verification report.
