# Solyn Left Off

## Current task: demo video and DoraHacks submission

- Final video is rendered at `evidence/video/solyn-demo-final.mp4` and hosted at `https://trysolyn.vercel.app/solyn-demo.mp4`. GitHub release mirror: `https://github.com/Devendurance/solyn/releases/download/v1.0-demo/solyn-demo.mp4`.
- Runtime 2:49.7, 1920x1080, 30fps, AAC 256k. Under the 3:00 limit.
- ElevenLabs voice: Daniel (`onwK4e9ZLuTAKqWW03F9`), multilingual v2, speed 1.08. All 11 clips are in `evidence/video/audio-eleven/`.
- Full bottom-center captions are burned from `evidence/video/captions.ass`. The style is ivory 38px on a soft blurred plate, sized per cue, with a thin dark outline. The plate is there because the app scenes are white.
- Motion graphics: `evidence/video/motion/ens-motion.mp4`, `expiry-motion.mp4`, `architecture-motion.mp4`.
- Music is "Miss You" by Eugenio Mininni (Mixkit, 3:58), running under the full film with a fade out at the end. The ENS copy says February, matching the 26 Feb 2027 expiry on screen.
- Render pipeline: `evidence/video/make-final-audio.py` builds the audio, `render-final.py` concatenates the segments and burns captions.
- Next: the user writes the detailed submission description and submits the DoraHacks build before 2026-12-05 20:00 UTC. The video link is ready in `docs/submission.md`.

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
- Recorded a real wallet-signed approve and deposit through the deployed V2 app. Balance moved from 4.986299 to 5.486299 ENS test USDC.
- Recorded the median full-loop latency at 12s across 11 samples and API p95 at 68ms for the list and 384ms for a target detail.
- Balanced the evidence page to the latest four steps per target and added `?target=` deep links to the full trail in the app.
- Redeployed production twice after the evidence and polish changes. Latest deployment: `solyn-j6ebm6dpo-endy-s-winning-szn.vercel.app`.
- Migrated the live app to a new V2 vault and V2 scheduler. The three ENS targets moved with their balances, a fresh policy is renewing every 300 seconds, and the first V2 renewal is public.
- Recorded a real wallet-signed 0.5 USDC deposit on V2 target 2 (4.986299 to 5.486299) and refreshed the screenshots.
- Fixed the Vercel Git build by setting the project root directory to `web`. Latest production deployment: `solyn-hiz48vggi-endy-s-winning-szn.vercel.app` (commit `7d2d6f9`).
- Kept the V1 targets as `V1 archive` records in `/evidence`. `/api/targets` filters to the current V2 vault by default.
- Changed the production alias to `https://trysolyn.vercel.app`.
- Deployed SolynVault, SolynReactive, SolynENSv2Adapter, CarePolicy and EthReserve.
- Renewed three ENSv2 names and the coverage policy through Reactive Lasna.
- Built Next.js API, Drizzle schema, Neon database and two-way event indexer.
- Indexed live events and served target state, health and evidence.
- Wrote `evidence/verification.md` and `evidence/loops.json`.

## Next

1. Record the demo video.
2. Final judging audit of README, evidence and claims.
3. DoraHacks submission.
4. The user's own wallet-signed create or deposit on the deployed app.

## Blockers

- The production font files (Editorial New, Satoshi) are not in the repository. The app uses Instrument Serif and DM Sans.
- The old Neon project `solyn` (endpoint `ep-falling-sunset-bd2inws4`) is stale. The app, local `.env.local` and VPS indexer use `solyn-live`. Delete the old project after approval.
- The live V2 policy uses a compressed 300 second term. The policy target was topped up to 5,013 USDC and the Lasna reserve to 331.96 lREACT on 4 December 2026. The policy covers about 17 days and the reserve about 14 days. Both cover the judging window. A natural-term V2 run is still a production gate.
- The V1 reactive reserve, about 3.76 lREACT, is stranded because the V1 contract has no withdraw function. It is testnet only.
- The old Neon project `solyn` is stale and unused. The live project is `solyn-live`. Deletion is pending user approval.
- Sepolia has about 0.99 ETH. Lasna gas is low at about 0.15 lREACT. The staging reactive reserve holds about 0.14 lREACT.
- The live database is the Neon project `solyn-live` (`muddy-tooth-24128999`), endpoint `ep-shiny-meadow-bduen4aa`. The older `solyn` project (`lucky-star-43775296`) is stale and unused. There is no 2026-12-07 expiry. Both projects belong to the Neon org `org-damp-morning-20232305`.

## Known issues

- The deployment scripts are working development paths, not yet consolidated into one clean reproducible script. V2 staging uses `pnpm staging:deploy` and `pnpm staging:verify`.
- The API is deployed to Vercel. The VPS cron runs the indexer every five minutes.
- The indexer is current as of the last manual run. VPS cron runs indexer, reconciliation and canary.
- The staging V2 canary is separate from the live V2 deployment. Do not present the staging canary as live production.
