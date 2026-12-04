# Solyn Left Off

## What we are doing

Solyn is live on testnet. Contracts, live loops, indexer, database and API work. The brand system, logo and landing design are complete in Figma. The app frontend is next.

## Done

- Locked product direction and name.
- Wrote PRD, TRD, architecture, project plan, AGENTS and design placeholder.
- Built and tested 80 Foundry tests, including ENSv2, multi-asset vault, invariants, fork and V2 scheduler tests.
- Added targeted mutation testing (8/8 killed), CI, reconciliation and a live canary with optional webhook alerts.
- Deployed a separate V2 staging vault and scheduler. One full renewal cycle confirmed, then paused to conserve funds.
- Built the brand system, logo, landing design and Figma file. Added `DESIGN.md`, `brand/` and `solyn-brand-kit.zip`.
- Added a five-screen mobile flow at 390 px: hero, problem, solution, proof and footer. Added the `Mobile / Flow` board in Figma and mobile screenshots in the brand kit.
- Changed the production alias to `https://trysolyn.vercel.app`.
- Deployed SolynVault, SolynReactive, SolynENSv2Adapter, CarePolicy and EthReserve.
- Renewed three ENSv2 names and the coverage policy through Reactive Lasna.
- Built Next.js API, Drizzle schema, Neon database and two-way event indexer.
- Indexed live events and served target state, health and evidence.
- Wrote `evidence/verification.md` and `evidence/loops.json`.

## Next

1. Get the user's approval on the Figma direction and the font substitution.
2. Build the landing page and app shell in Next.js from `DESIGN.md`.
3. Wire wallet connect, target creation, deposits, pause, cancel and withdraw.
4. Complete the demo video and final judging audit.
5. DoraHacks submission.

## Blockers

- Frontend code is waiting for design approval. The design system and Figma mockup are complete.
- Sepolia has about 0.99 ETH. Lasna gas is low at about 0.15 lREACT. The staging reactive reserve holds about 0.14 lREACT.
- Neon project is temporary and expires 2026-12-07. The user must claim it or supply a permanent Neon database.

## Known issues

- The deployment scripts are working development paths, not yet consolidated into one clean reproducible script. V2 staging uses `pnpm staging:deploy` and `pnpm staging:verify`.
- The API is deployed to Vercel. The VPS cron runs the indexer every five minutes.
- The indexer is current as of the last manual run. VPS cron runs indexer, reconciliation and canary.
- Staging V2 is not wired into the production API. Do not present it as live production.
