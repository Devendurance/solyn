# Solyn Left Off

## What we are doing

Solyn is live on testnet. Contracts, live loops, indexer, database and API work. The frontend is paused until the user updates `DESIGN.md`.

## Done

- Locked product direction and name.
- Wrote PRD, TRD, architecture, project plan, AGENTS and design placeholder.
- Built and tested 57 Foundry tests, including ENSv2, multi-asset vault and full loop tests.
- Deployed SolynVault, SolynReactive, SolynENSv2Adapter, CarePolicy and EthReserve.
- Renewed three ENSv2 names and the coverage policy through Reactive Lasna.
- Built Next.js API, Drizzle schema, Neon database and two-way event indexer.
- Indexed live events and served target state, health and evidence.
- Wrote `evidence/verification.md` and `evidence/loops.json`.

## Next

1. Commit and push the contracts, backend, deployments and evidence.
2. Deploy the API to Vercel and configure the indexer schedule.
3. Pause for the user to update `DESIGN.md`.
4. Build the frontend against the API and live chain reads.
5. Complete the README, verification guide and demo video.
6. Final judging audit and DoraHacks submission.

## Blockers

- Frontend is intentionally paused pending `DESIGN.md`.
- Sepolia ETH is low after deployment. More may be needed for a redeploy or extended live demo.
- Neon project is temporary and expires 2026-12-07. The user must claim it or supply a permanent Neon database.

## Known issues

- The deployment scripts are a working development path, not yet consolidated into one clean reproducible script.
- The API is running locally. Vercel deployment is pending.
- The indexer is run manually. A scheduled job is pending.
