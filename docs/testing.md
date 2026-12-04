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
- targeted mutation smoke test
- web lint, typecheck, unit tests and production build
- Playwright smoke tests on the landing, app, new target and evidence pages

`.github/workflows/security.yml` runs Slither as an advisory job.

## Browser smoke tests

Run:

```bash
cd web
pnpm exec playwright install chromium
PLAYWRIGHT_BASE_URL=http://localhost:3400 pnpm test:e2e
```

The committed Playwright suite covers the landing page, the mobile menu, the app dashboard, the funding health panel, the evidence timeline, the new target tabs and the dedicated evidence page. It uses API route mocks for the app screens and the real server-rendered landing page.

## Signed UI deposit

Run:

```bash
cd web
E2E_DEPOSIT_AMOUNT=0.5 pnpm e2e:signed
```

The script opens the deployed app, connects a local EIP-1193 shim backed by the deployer key, selects a live ENS target and deposits 0.5 ENS test USDC through the app UI. It waits for the approval and deposit receipts, then writes `evidence/e2e-signed-deposit.json` and a screenshot. The key is read from `.keys/deployer.key` and is never placed in the browser page. This spends testnet funds. Do not run it in CI.

## Production alias

`trysolyn.vercel.app` is a pinned Vercel alias, not the project's default production domain. `.github/workflows/alias.yml` runs when Vercel reports a successful status for `main`, finds the matching production deployment and reassigns the alias.

One-time setup: add a `VERCEL_TOKEN` repository secret with access to the `endy-s-winning-szn` scope. Without the secret the workflow skips and the alias stays unchanged.

Manual fallback:

```bash
cd web
vercel alias set <deployment-url> trysolyn.vercel.app
```

## Source verification

Run:

```bash
./scripts/verify-contracts.sh
```

The script verifies the live and staging contracts on Sourcify with their constructor arguments. The live results are listed in `evidence/verification.md`.

## Latency

Run:

```bash
cd web
pnpm latency
pnpm latency:api
```

`pnpm latency` reads the committed loop snapshot, fetches the Reactive and callback block timestamps, and writes `evidence/latency.json`. `pnpm latency:api` measures the production API with five warmup rounds and thirty measured rounds and writes `evidence/api-latency.json`.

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

The script compares stored target state with live chain state, checks indexer lag, and reports reactive and callback reserves and debt. Balance and expiry drift are warnings because a renewal can land between indexer runs. Exit code 1 means a non-drift mismatch, debt, or a low reserve. The VPS runs it on a separate cron schedule and writes the report to `~/.local/state/solyn/`.

## Live canary and funding alerts

Run:

```bash
cd web
pnpm tsx scripts/canary.ts
```

The canary checks database reachability, indexer freshness and lag, target expiry and balance agreement with the chain, expired active targets, reserve balances, debt and the latest indexed event. Read-model drift is a warning because a renewal can land between indexer runs. Expired active targets, stale indexing, debt and low reserves are critical. It exits non-zero on a critical finding and POSTs the report to `ALERT_WEBHOOK_URL` when that variable is set. The VPS runs it every fifteen minutes. This is an operational canary for the live testnet deployment, not a separate staging deployment.

## V2 staging canary

The separate V2 staging deployment ran one full renewal cycle on 4 December 2026.

- Staging vault: `0xa6c493a2c33d622a401662b5682ab63f837207c5`
- Staging V2 reactive: `0x45c99212476cdecf89ab6843dc579e76ea31457b`
- Staging policy: `0x8f831ccd411b01b145c545ecb7a7ee7c488b934f`
- Reactive transaction: `0xc295ddd94becb40d93d27b42691282b85ded420a11b3f54aed3f225dd4b5e8eb`
- Callback transaction: `0x67057954d013291f2e9d202e8dc1491589923ae6ef64accdecb96b2befab10b9`
- Expiry moved from `1796397708` to `1796398008`.
- Reactive and callback debt stayed at zero.
- The target was paused after the cycle to conserve testnet funds.

The full record is in `evidence/staging.json` and `deployments/staging.json`. This is a separate canary. The live app now uses a different V2 vault, recorded in `evidence/live-v2.json`. A longer run across a full natural renewal cycle is still a production gate.

The deployment and verification commands are:

```bash
cd web
pnpm staging:deploy
pnpm staging:verify
```

The deploy command spends testnet funds and deploys new contracts. Do not run it on every check. The verify command is read-only and exits non-zero if the staging vault, the policy and the reserves do not agree.

## What is not yet implemented

- A long staging run across a full natural renewal cycle. The one-cycle canary passed, but it used a compressed 300 second policy term.
- The V2 scheduler is live on the V2 vault. The earlier staging canary remains separate. V2 covers dynamic cron tiers, a sorted due queue, pending timeouts, funding heartbeats and cycles. Direct external ENSv2/coverage renewal subscriptions are not wired; the next check reconciles live state instead.
- The live V2 policy runs on a compressed 300 second term. A natural-term V2 run is still a production gate.
- The Playwright app tests use mocked API routes. The signed UI deposit covers the real wallet path, but it is not part of CI because it spends testnet funds.

## Production gate

Before mainnet:

- Audit the vault, reserve, adapters and reactive scheduler.
- Replace the temporary database with a permanent Neon or managed Postgres instance.
- Run the live V2 scheduler on a natural renewal term and a separate alert route.
- Keep the staging canary as a separate deployment with its own alert route.
- Add a multi-target, multi-user load test.
- Publish the final verification report.
