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
- Verified all live and staging contracts on Sourcify with exact-match metadata.
- Added `/evidence`, full target evidence timelines, copyable hashes, guardian controls, rule updates, funding health and reserve top-ups.
- Added 8 Playwright smoke tests and 25 web unit tests.
- Recorded a real wallet-signed approve and deposit through the deployed app. Balance moved from 4.486299 to 4.986299 ENS test USDC.
- Recorded the median full-loop latency at 12s across 11 samples and API p95 at 68ms for the list and 384ms for a target detail.
- Balanced the evidence page to the latest four steps per target and added `?target=` deep links to the full trail in the app.
- Redeployed production twice after the evidence and polish changes. Latest deployment: `solyn-j6ebm6dpo-endy-s-winning-szn.vercel.app`.
- Changed the production alias to `https://trysolyn.vercel.app`.
- Deployed SolynVault, SolynReactive, SolynENSv2Adapter, CarePolicy and EthReserve.
- Renewed three ENSv2 names and the coverage policy through Reactive Lasna.
- Built Next.js API, Drizzle schema, Neon database and two-way event indexer.
- Indexed live events and served target state, health and evidence.
- Wrote `evidence/verification.md` and `evidence/loops.json`.

## Next

1. Review the new evidence page, guardian controls and funding health in the live app.
2. Decide whether to migrate the live dashboard to V2. This needs a new vault with both adapters and more lREACT for the scheduler reserve.
3. Record the demo video and capture the final screenshots.
4. Final judging audit of README, evidence and claims.
5. DoraHacks submission.

## Blockers

- The production font files (Editorial New, Satoshi) are not in the repository. The app uses Instrument Serif and DM Sans.
- The old Neon project `solyn` (endpoint `ep-falling-sunset-bd2inws4`) is stale. The app, local `.env.local` and VPS indexer use `solyn-live`. Delete the old project after approval.
- The live dashboard still uses V1. V2 is a verified staging canary. A V2 live migration requires a new vault and more lREACT.
- Sepolia has about 0.99 ETH. Lasna gas is low at about 0.15 lREACT. The staging reactive reserve holds about 0.14 lREACT.
- The live database is the Neon project `solyn-live` (`muddy-tooth-24128999`), endpoint `ep-shiny-meadow-bduen4aa`. The older `solyn` project (`lucky-star-43775296`) is stale and unused. There is no 2026-12-07 expiry. Both projects belong to the Neon org `org-damp-morning-20232305`.

## Known issues

- The deployment scripts are working development paths, not yet consolidated into one clean reproducible script. V2 staging uses `pnpm staging:deploy` and `pnpm staging:verify`.
- The API is deployed to Vercel. The VPS cron runs the indexer every five minutes.
- The indexer is current as of the last manual run. VPS cron runs indexer, reconciliation and canary.
- Staging V2 is not wired into the production API. Do not present it as live production.
