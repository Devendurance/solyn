# Solyn Left Off

## What we are doing

Solyn is live on testnet. Contracts, live loops, indexer, database and API work. The responsive frontend is built and deployed, with wallet connect, target dashboard and create-target flows.

## Done

- Locked product direction and name.
- Wrote PRD, TRD, architecture, project plan, AGENTS and design placeholder.
- Built and tested 80 Foundry tests, including ENSv2, multi-asset vault, invariants, fork and V2 scheduler tests.
- Added targeted mutation testing (8/8 killed), CI, reconciliation and a live canary with optional webhook alerts.
- Deployed a separate V2 staging vault and scheduler. One full renewal cycle confirmed, then paused to conserve funds.
- Built the brand system, logo, landing design and Figma file. Added `DESIGN.md`, `brand/` and `solyn-brand-kit.zip`.
- Added a five-screen mobile flow at 390 px: hero, problem, solution, proof and footer. Added the `Mobile / Flow` board in Figma and mobile screenshots in the brand kit.
- Built the Next.js frontend: landing page, target dashboard, create ENS and policy flows, wallet connect, direct-chain writes, Lenis smooth scroll and reveal-on-scroll.
- Added custom icons, a skip link, responsive checks at 320, 390, 768 and 1440, and 23 web tests.
- Deployed the frontend to `https://trysolyn.vercel.app`.
- Changed the production alias to `https://trysolyn.vercel.app`.
- Deployed SolynVault, SolynReactive, SolynENSv2Adapter, CarePolicy and EthReserve.
- Renewed three ENSv2 names and the coverage policy through Reactive Lasna.
- Built Next.js API, Drizzle schema, Neon database and two-way event indexer.
- Indexed live events and served target state, health and evidence.
- Wrote `evidence/verification.md` and `evidence/loops.json`.

## Next

1. Review the live frontend on desktop and mobile.
2. Run one real wallet-signed create or deposit flow on the deployed app.
3. Record the demo video and capture the final screenshots.
4. Final judging audit of README, evidence and claims.
5. DoraHacks submission.

## Blockers

- The production font files (Editorial New, Satoshi) are not in the repository. The app uses Instrument Serif and DM Sans.
- Sepolia has about 0.99 ETH. Lasna gas is low at about 0.15 lREACT. The staging reactive reserve holds about 0.14 lREACT.
- Neon project is temporary and expires 2026-12-07. The user must claim it or supply a permanent Neon database.

## Known issues

- The deployment scripts are working development paths, not yet consolidated into one clean reproducible script. V2 staging uses `pnpm staging:deploy` and `pnpm staging:verify`.
- The API is deployed to Vercel. The VPS cron runs the indexer every five minutes.
- The indexer is current as of the last manual run. VPS cron runs indexer, reconciliation and canary.
- Staging V2 is not wired into the production API. Do not present it as live production.
