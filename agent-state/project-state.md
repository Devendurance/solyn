# Solyn Project State

## Product

- Solyn is a non-custodial renewal safety net for on-chain commitments.
- Launch targets: ENS names and a reference on-chain coverage policy.
- Core promise: the user does not have to remember, and the system does not pretend a renewal happened when it did not.
- Track: Reactive Omni Buildathon, Set It and Forget It.
- Deadline: 2026-12-05 20:00 UTC.

## Architecture

- Settlement and target layer: Ethereum Sepolia.
- Automation layer: Reactive Lasna.
- Read layer: Next.js API, Drizzle, Neon Postgres, viem indexer.
- Contracts: `SolynVault`, `SolynReactive`, `ENSAdapter`, `CarePolicy`, `IRenewable`.
- The vault holds renewal funds and enforces live expiry, ownership, quote, balance, and maximum cost.
- The reactive contract owns the schedule and retry state machine.
- The indexer is read-only and cannot trigger renewals.

## Decisions

- Backend first. Frontend stays paused until the user updates `DESIGN.md`.
- ENS is the real external integration. The care policy is a real reference service for the high-stakes story.
- Demo timing uses compressed policy terms and a compressed ENS window because ENS requires a 28-day minimum renewal.
- Sepolia only for settlement. No Base Sepolia dependency.
- Testnet only. No mainnet funds.

## Status

- Product direction locked.
- PRD, TRD, architecture, project plan, AGENTS, and design placeholder written.
- Repository initialized next.
- Contracts not started.
- Backend not started.
- Frontend paused by design.

## Funding

- Deployer address: `0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90`.
- Network: Ethereum Sepolia, chain ID 11155111.
- Recommended amount: 0.2 SepETH.
- Private key: local `.keys/deployer.key`, ignored by git, never printed.
