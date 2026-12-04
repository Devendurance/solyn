# Solyn Project State

## Product

- Solyn is a non-custodial renewal safety net for on-chain commitments.
- Launch targets: ENSv2 names and a reference on-chain coverage policy.
- Core promise: the user does not have to remember, and the system does not pretend a renewal happened when it did not.
- Track: Reactive Omni Buildathon, Set It and Forget It.
- Deadline: 2026-12-05 20:00 UTC.

## Architecture

- Settlement and target layer: Ethereum Sepolia.
- Automation layer: Reactive Lasna with Cron100.
- Read layer: Next.js API, Drizzle, Neon Postgres, viem indexer.
- Contracts: `SolynVault`, `SolynReactive`, `SolynENSv2Adapter`, `CarePolicy`, `EthReserve`, legacy `ENSAdapter`.
- The vault holds ETH in `EthReserve` and supports multiple ERC20 assets for policy and ENS renewals.
- The reactive contract owns the schedule and retry state machine.
- The indexer is read-only and cannot trigger renewals.

## Live deployment

- Live V2 vault: `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949`
- Live V2 reactive: `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b`
- Live V2 policy: `0xd345585caac249fb7aa097804b159b6b12d3c7d3`
- Live V2 reserve: `0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e`
- V1 archive vault: `0xb94f900f2a025078e759799d6b35c33d1543f044`
- V1 archive reactive: `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974`
- ENSv2 adapter: `0x042e43a3af79dfee0baf730087514b9f82ae1e96`
- V1 archive policy: `0x6a947b418493688ab24d348b691fdf5196cb541a`
- V1 archive reserve: `0x417332f25f55f5996cb1fe3ca9a655b42573da78`
- Staging V2 vault: `0xa6c493a2c33d622a401662b5682ab63f837207c5`
- Staging V2 reactive: `0x45c99212476cdecf89ab6843dc579e76ea31457b`
- Staging policy: `0x8f831ccd411b01b145c545ecb7a7ee7c488b934f`
- Staging reserve: `0xc249a1658482b660bed4944df5ba02b02576cb01`
- ENSv2 registrar: `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca`
- ENSv2 registry: `0x657ea849311d3d5823348dded7c2aaafb3ede09e`
- ENSv2 payment token: `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e`

## Evidence

- Three V1 ENSv2 renewals confirmed at 12:07:12 UTC.
- First live V2 renewal: `0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45`.
- Policy renewals continue on the compressed term. The `/evidence` summary counts 13 confirmed policy renewals and 3 failed attempts in SQL at the last check.
- Evidence files: `evidence/verification.md`, `evidence/loops.json`, `evidence/rejections.json`, `evidence/latency.json`, `evidence/api-latency.json`, `evidence/e2e-signed-deposit.json`.
- 80 Foundry tests pass, including invariants, an ENSv2 fork test, two-chain cases and 16 V2 scheduler tests. Targeted mutation test kills 8/8 security regressions.
- 25 web tests and 8 Playwright smoke tests pass. Frontend lint, typecheck and production build pass.
- A real wallet-signed deposit through the deployed V2 app moved the target balance from 4.986299 to 5.486299 ENS test USDC. The policy target was topped up to 51 USDC for the live demo.
- Full-loop latency: median 12s, p95 21s across 11 samples. API p95: 68ms list, 384ms detail.
- All live and staging contracts verified on Sourcify.
- `/evidence` shows the latest four steps per target, the V1 archive, the rejection record, the live V2 cutover, the earlier V2 canary and deep links to the full trail in `/app?target=...`.
- Backend typecheck, lint, tests and production build pass.
- Neon database indexed with 15 reactive events, 16 vault events, 4 policy events.

## Decisions

- Backend first. Frontend stays paused until the user updates `DESIGN.md`.
- ENSv2 is the live ENS integration. ENSv1 controller is not authorized on Sepolia.
- Cron100 is the demo and production default.
- The policy is a reference renewable service for the coverage story.
- Testnet only.

## Status

- Product, technical docs, contracts, live loops, indexer, database and API are working.
- API and frontend deployed to Vercel: `https://trysolyn.vercel.app`. Latest production deployment: `solyn-hiz48vggi-endy-s-winning-szn.vercel.app` (commit `7d2d6f9`).
- Live database: Neon project `solyn-live` (`muddy-tooth-24128999`), endpoint `ep-shiny-meadow-bduen4aa`, org `org-damp-morning-20232305`. The older `solyn` project is unused.
- VPS cron indexes every five minutes, reconciles every fifteen minutes and runs the live canary four times an hour.
- Live failure and recovery confirmed: insufficient balance, retry, top-up, successful renewal.
- The live app uses the V2 vault and V2 scheduler. The earlier staging canary remains separate.
- Brand system, logo, desktop landing design, mobile flow, Figma mockup, responsive frontend and wallet flows are complete.
- Final submission docs/video and frontend are next.

## Funding

- Deployer: `0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90`.
- Private key: local `.keys/deployer.key`, ignored, never printed.
- Live V2 reactive reserve: about 332 lREACT after the judging top-ups. Policy target: about 5,013 USDC. Callback reserve: about 0.07 ETH. V1 archive reserve: about 3.76 lREACT, stranded.
- Deployer balances: about 0.99 Sepolia ETH and about 0.15 Lasna lREACT.
- Sepolia has enough for a frontend deploy and short demo. Lasna gas is low.
