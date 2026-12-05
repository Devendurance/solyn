<div align="center">

<img src="brand/exports/figma/figma-brand-cover.png" alt="Solyn cover art. Keep what you can't replace. A non-custodial renewal safety net for on-chain commitments." width="100%">

# Solyn

<p align="center">
  Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.
</p>

<p align="center">
  Fund a vault, set a renewal window and a maximum cost, then walk away. A Reactive contract on Lasna owns the schedule and retry state. The vault on Sepolia re-checks the live expiry, owner, quote, balance and cap before it pays. You keep ownership.
</p>

<p align="center">
  <a href="https://trysolyn.vercel.app"><img src="https://img.shields.io/badge/Live%20demo-trysolyn.vercel.app-7c3aed?style=flat-square" alt="Live demo"></a>
  <a href="https://youtu.be/zuVhfjCH3Bw"><img src="https://img.shields.io/badge/Watch%20demo-YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="Watch the demo on YouTube"></a>
  <a href="https://x.com/geniusendy/status/2129286472981492055"><img src="https://img.shields.io/badge/X%20launch%20thread-geniusendy-000000?style=flat-square&logo=x&logoColor=white" alt="X launch thread"></a>
  <a href="https://dorahacks.io/hackathon/reactive-omni-buildathon"><img src="https://img.shields.io/badge/Reactive%20Omni%20Buildathon-Set%20It%20and%20Forget%20It-0e7490?style=flat-square" alt="Reactive Omni Buildathon, Set It and Forget It track"></a>
  <a href="#testing-and-verification"><img src="https://img.shields.io/badge/Foundry%20tests-80%20passing-brightgreen?style=flat-square" alt="80 Foundry tests passing"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License"></a>
</p>

<p align="center">
  <a href="#watch-the-demo">Demo video</a> |
  <a href="#how-solyn-works">How it works</a> |
  <a href="#gallery">Gallery</a> |
  <a href="https://trysolyn.vercel.app/evidence">Live evidence</a> |
  <a href="https://x.com/geniusendy/status/2129286472981492055">X launch thread</a> |
  <a href="docs/submission.md">Submission pack</a>
</p>

<p align="center">
  <em>Testnet only. Unaudited. Set it once. Let the chain remember.</em>
</p>

</div>

Status: contracts, live loops, indexer and API are working on testnet. The responsive frontend is built and connected to the read model and the wallet. Testnet only. Live app: [https://trysolyn.vercel.app](https://trysolyn.vercel.app)

## Watch the demo

<p align="center">
  <a href="https://youtu.be/zuVhfjCH3Bw"><img src="https://img.youtube.com/vi/zuVhfjCH3Bw/maxresdefault.jpg" alt="Watch the Solyn demo video on YouTube" width="720"></a>
</p>

<p align="center">
  <em>Solyn demo video, 2:49. Full spoken captions are burned in. The film walks the live V2 cycle on Sepolia and Lasna, the ENS proof, failure and recovery, guardian and owner controls, and the test evidence.</em>
</p>

<p align="center">
  Hosted mirror: [MP4, 2:49](https://trysolyn.vercel.app/solyn-demo.mp4) |
  [GitHub release mirror](https://github.com/Devendurance/solyn/releases/download/v1.0-demo/solyn-demo.mp4) |
  [Video transcript](docs/submission.md)
</p>

## Why renewals fail

Renewals fail silently. Uniswap founder Hayden Adams lost `hayden.eth` after a renewal lapse and paid 12.65 ETH to get it back. A retiree lost 24 years of long-term care coverage after two premiums were missed during a hospital stay. A North Carolina family lost coverage after one missed payment.

Solyn removes the manual dependency for renewable on-chain assets and makes every renewal observable.

<p align="center">
  <img src="brand/exports/frontend/landing-desktop-hero.png" alt="Solyn landing page hero. The renewal was a few dollars. The loss cost 12.65 ETH." width="720">
</p>

<p align="center">
  <em>The landing page puts the cost of one missed renewal up front, then links straight to the live evidence.</em>
</p>

## How Solyn works

1. Add a target. Connect a wallet, add an ENSv2 name or the reference coverage policy, and choose the renewal asset.
2. Fund and bound it. Deposit renewal funds into the vault and set the renewal window, duration, minimum interval, grace period and maximum cost.
3. Lasna watches the date. The Reactive scheduler owns the due queue, the next check, the retry backoff, the pending callback timeout and the funding heartbeat. When the target enters its window, it requests a callback.
4. The vault decides. Before paying, the vault re-checks the live expiry, owner, quote, balance, active state and cost cap. If every guard passes, it pays the exact renewal cost.
5. Proof lands on chain. The new expiry is recorded on Sepolia. The origin transaction, the Reactive check and the callback are separate public transactions that anyone can follow.
6. Failure stays visible. If a renewal fails, the vault records the reason, the scheduler retries through the grace period, and the app shows exactly what to fix, usually a top-up.

<p align="center">
  <a href="https://trysolyn.vercel.app/app/new"><img src="brand/exports/frontend/new-target-desktop.png" alt="Create a new ENSv2 target in Solyn. The form sets the renewal window, duration, minimum interval, grace period, maximum cost and deposit." width="720"></a>
</p>

<p align="center">
  <em>Creating a target writes to Sepolia and spends testnet funds. The name stays yours, the cost stays bounded by your cap, and every renewal links to its public proof.</em>
</p>

## Key features

- Renew ENSv2 names and on-chain coverage policies from one vault engine, with the same pattern open to any future `IRenewable` adapter.
- Fund targets in test ERC20 assets per target, and set a window, duration, interval, grace period and maximum cost for each one.
- Follow balance, live quote, reserves, debt, next check and funding health for every target in the dashboard.
- Read the full renewal trail per target, with copyable hashes, explorer links and the final on-chain expiry. Solyn never marks a renewal complete because a callback was requested.
- Recover in the open. A failed renewal records its reason, the scheduler retries with backoff, and a top-up lets the next attempt succeed.
- Split control safely. A guardian can top up and pause only. The owner can update the rule, set a guardian, cancel or withdraw. Pause, cancel, withdraw and emergency recovery work without the automation.
- Keep ownership at all times. The vault holds renewal funds only and never takes or transfers ownership of a name or policy.

## Architecture and trust model

The chain is the source of truth. The database and API are a read model, so a renewal is only ever reported complete after the new expiry is read back from Sepolia.

```mermaid
flowchart LR
  U["Owner wallet"] -->|"funds the vault, sets limits"| V["SolynVault on Sepolia"]
  V -->|"target, expiry and cycle state"| R["SolynReactiveV2 on Lasna"]
  R -->|"requests callback when due"| P["Callback proxy on Sepolia"]
  P --> V
  V -->|"pays exact renewal if guards pass"| T["ENSv2 or coverage policy"]
  T -->|"new live expiry"| V
  V -->|"events"| I["Indexer and API read model"]
  I --> A["Web app and evidence page"]
```

- Settlement chain: Ethereum Sepolia, chain ID 11155111. The vault, reserves, adapter and policy live here.
- Automation chain: Reactive Lasna, chain ID 5318007. The scheduler, due queue and retry state live here. The live deployment runs on Lasna testnet, not Reactive mainnet.
- Callback authority: the vault accepts callbacks only from the official callback proxy and only from the one reactive contract wired by the deployer. That wiring happens once.
- Adapters are allowlisted. A target is bound to one adapter, one renewal function and one maximum cost.
- The indexer is idempotent, with unique keys on chain ID, transaction hash and log index, a last successfully indexed block, and reorg handling.

## Tech stack

| Layer | Choice | Role |
|---|---|---|
| Contracts | Solidity 0.8.29, Foundry, official Reactive Omni library | Vault guards, V2 scheduler, ENSv2 adapter, reference coverage policy and reserve |
| Networks | Ethereum Sepolia and Reactive Lasna, testnet only | Settlement on Sepolia, scheduling and callbacks from Lasna |
| Frontend | Next.js App Router, TypeScript strict mode, viem | Landing page, dashboard, create-target flow, evidence page, direct-chain wallet writes |
| Backend | Drizzle ORM, Neon Postgres, Zod | Read model, indexer state and public API |
| Indexer | Two-way Sepolia and Lasna event indexer | Idempotent ingestion, reconciliation and freshness checks |
| Testing | Foundry, web unit tests, Playwright smoke tests | Invariants, ENSv2 fork test, two-chain harness, mutation testing, signed UI deposit |

## Gallery

<p align="center">
  <a href="https://trysolyn.vercel.app/"><img src="brand/exports/frontend/landing-desktop-hero.png" alt="Solyn landing page on desktop" width="640"></a>
</p>

<p align="center">
  <em>Landing page. The problem comes first, the 12.65 ETH loss sets the stakes, and the live proof card shows a real target before anyone connects a wallet.</em>
</p>

<p align="center">
  <a href="https://trysolyn.vercel.app/app"><img src="brand/exports/frontend/app-desktop.png" alt="Solyn target dashboard with live targets, balances and renewal history" width="640"></a>
</p>

<p align="center">
  <em>Target dashboard. Every target shows its expiry, balance, next check, renewal quote and history. This capture was taken during testnet testing, so balances and states keep moving as cycles run. Open the live app for the current chain state.</em>
</p>

<p align="center">
  <a href="https://trysolyn.vercel.app/app/new"><img src="brand/exports/frontend/new-target-desktop.png" alt="Create target form with renewal window, duration, grace period, maximum cost and deposit" width="640"></a>
</p>

<p align="center">
  <em>Create target flow. Window, duration, minimum interval, grace, maximum cost and deposit are all set before signing, with the vault rules stated plainly on the right.</em>
</p>

<p align="center">
  <a href="https://trysolyn.vercel.app/"><img src="brand/exports/mobile/mobile-flow.png" alt="Solyn mobile flow at 390 pixels wide, showing hero, problem, solution, proof and footer screens" width="640"></a>
</p>

<p align="center">
  <em>Mobile flow at 390 pixels. Hero, problem, solution, proof and footer stay readable in one scroll, with the same proof-first story as desktop.</em>
</p>

## Live testnet deployment

The live app uses the V2 vault and the V2 scheduler.

| Live V2 contract | Network | Address |
|---|---|---|
| SolynVault V2 | Sepolia | `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949` |
| SolynReactiveV2 | Lasna | `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b` |
| SolynENSv2Adapter | Sepolia | `0x042e43a3af79dfee0baf730087514b9f82ae1e96` |
| CarePolicy V2 | Sepolia | `0xd345585caac249fb7aa097804b159b6b12d3c7d3` |
| EthReserve V2 | Sepolia | `0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e` |
| Callback proxy | Sepolia | `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4` |
| ENSv2 ETHRegistrar | Sepolia | `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca` |
| ENSv2 ETHRegistry | Sepolia | `0x657ea849311d3d5823348dded7c2aaafb3ede09e` |

Explorer patterns: Sepolia at [sepolia.etherscan.io](https://sepolia.etherscan.io), Lasna at [lasna.reactscan.net](https://lasna.reactscan.net).

The V2 vault holds the three ENSv2 targets and the live coverage policy. The first V2 renewal is public at [0x84f5…9b45](https://sepolia.etherscan.io/tx/0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45), requested by Reactive Lasna at [0x308e…394c](https://lasna.reactscan.net/tx/0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c). See [evidence/verification.md](evidence/verification.md) and [evidence/live-v2.json](evidence/live-v2.json).

### V1 archive

| Contract | Network | Address |
|---|---|---|
| SolynVault V1 | Sepolia | `0xb94f900f2a025078e759799d6b35c33d1543f044` |
| SolynReactive V1 | Lasna | `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974` |
| CarePolicy V1 | Sepolia | `0x6a947b418493688ab24d348b691fdf5196cb541a` |
| EthReserve V1 | Sepolia | `0x417332f25f55f5996cb1fe3ca9a655b42573da78` |

The V1 targets were withdrawn and paused during the V2 cutover. Their records remain in `/evidence` and in [evidence/loops.json](evidence/loops.json). The three completed ENSv2 renewals sit in this archive. The contracts are verified on Sourcify with exact-match metadata.

### V2 staging canary

An earlier separate V2 staging deployment ran one full renewal cycle on the same testnets. It is not the live vault.

| Contract | Network | Address |
|---|---|---|
| Staging SolynVault V2 | Sepolia | `0xa6c493a2c33d622a401662b5682ab63f837207c5` |
| Staging SolynReactiveV2 | Lasna | `0x45c99212476cdecf89ab6843dc579e76ea31457b` |
| Staging CarePolicy V2 | Sepolia | `0x8f831ccd411b01b145c545ecb7a7ee7c488b934f` |
| Staging EthReserve V2 | Sepolia | `0xc249a1658482b660bed4944df5ba02b02576cb01` |

The staging cron requested the callback at [0xc295…e8eb](https://lasna.reactscan.net/tx/0xc295ddd94becb40d93d27b42691282b85ded420a11b3f54aed3f225dd4b5e8eb). The vault renewed the policy at [0x6705…10b9](https://sepolia.etherscan.io/tx/0x67057954d013291f2e9d202e8dc1491589923ae6ef64accdecb96b2befab10b9). The expiry moved from 1796397708 to 1796398008. Reactive and callback debt stayed at zero. The target was paused after the cycle to conserve testnet funds. The live vault was deployed separately after this canary.

## Build status

- Product and technical docs: complete draft.
- Contracts: deployed and tested. 80 Foundry tests pass, including invariants, an ENSv2 fork test, two-chain cases and the V2 scheduler suite. A targeted mutation test kills 8/8 security regressions.
- V2 live: the production dashboard uses the V2 vault and V2 scheduler. The first V2 renewal and the ENS balance migration are public. The earlier staging canary remains a separate deployment.
- Backend: Next.js API, Drizzle schema, Neon database and bidirectional indexer working. API p95 is 88ms for the list and 480ms for a live target detail.
- Frontend: responsive landing page, target dashboard, dedicated evidence page and create-target flow. Wallet connect, guardian controls, funding health, full evidence timelines, copyable hashes and direct-chain writes are wired.
- Tests: 80 Foundry, 25 web unit tests and 8 committed Playwright smoke tests. A real wallet-signed deposit through the deployed app is recorded in `evidence/e2e-signed-deposit.json`.
- Live evidence: three ENSv2 renewals and multiple policy renewals recorded, including a real failure and recovery, a public invalid-caller rejection and a signed UI deposit.
- Source verification: all live and staging contracts verified on Sourcify.

## Live API

The backend is deployed at [https://trysolyn.vercel.app](https://trysolyn.vercel.app).

- App: `https://trysolyn.vercel.app/app`
- Evidence page: `https://trysolyn.vercel.app/evidence`
- Health and indexer state: `https://trysolyn.vercel.app/api/health`
- Targets: `https://trysolyn.vercel.app/api/targets`
- Evidence: `https://trysolyn.vercel.app/api/evidence`
- Config: `https://trysolyn.vercel.app/api/config`

A cron job on this machine runs the indexer every five minutes, reconciliation every fifteen minutes and a live canary four times an hour. The on-chain automation does not depend on the API, the indexer or the canary. The production API and dashboard use the live V2 vault. The earlier staging canary remains separate.

## Frontend

The app is live at [https://trysolyn.vercel.app](https://trysolyn.vercel.app).

- `/` is the landing page. It reads proof from the database and falls back to the committed live evidence if the database is unavailable.
- `/app` is the target dashboard. It shows the read model, the live chain state, funding health, deposits, withdrawals, pause, resume, cancel, rule updates and guardian management.
- `/app/new` creates an ENSv2 target or a reference coverage policy target.
- `/evidence` renders the latest origin, Reactive and callback steps for each target, the rejected invalid caller, the V2 canary, copyable hashes and a link to each full trail.
- Wallet writes go directly from the browser to Sepolia. The API never moves funds. Guardians can top up and pause. The owner can update the rule and set a guardian.
- Lenis provides smooth scroll on the landing page. Sections reveal on scroll with a reduced-motion path.
- The icon set is custom and documented in [ICONS.md](ICONS.md).

<p align="center">
  <a href="https://trysolyn.vercel.app/app"><img src="brand/exports/frontend/app-desktop.png" alt="Solyn dashboard showing targets, expiries, balances and renewal history" width="720"></a>
</p>

<p align="center">
  <em>Dashboard view from a testnet capture. Open the live app or the evidence page for the current expiry on every target.</em>
</p>

Run it locally:

```bash
cd web
pnpm dev
```

The V2 scheduler is live on the V2 vault. The earlier staging canary remains separate. Do not present the staging canary as the production vault.

## Security model

- The vault never holds or transfers ownership of a name or policy. It pays the renewal only, and only up to the configured maximum cost.
- Every renewal re-checks live expiry, owner, quote, balance and active state, and each cycle is idempotent with a reentrancy guard, checks-effects-interactions and SafeERC20 transfers.
- Callback methods check both the callback proxy and the authorized reactive contract. A direct call from any other caller reverts, and that rejection is public in the evidence.
- Adapters are allowlisted. A target is bound to one adapter, one renewal function and one maximum cost.
- A guardian may top up and pause. A guardian cannot withdraw, cancel or redirect funds.
- The deployer wires the reactive contract and the reserve once. That wiring is not repeatable, and no admin key can move user funds.
- Full access-control matrix, invariants and limitations live in [docs/security.md](docs/security.md).

## Testing and verification

- 80 Foundry tests, including invariants for reserve accounting, ERC20 solvency, expiry monotonicity and cancelled-target freezes, plus an ENSv2 fork test against the real registrar and registry.
- A two-chain harness covers the Lasna request to Sepolia callback loop, and a targeted mutation suite kills 8 of 8 seeded security regressions.
- 25 web unit tests and 8 Playwright smoke tests cover the API contracts, the evidence feed and the signed dashboard deposit flow.
- Full-loop latency measured from the Reactive block timestamp on Lasna to the callback block timestamp on Sepolia is a 12 second median across 11 recorded loops, from 4 to 21 seconds. Samples and method are in [evidence/latency.json](evidence/latency.json).
- All live and staging contracts are exact Sourcify matches.

Run the checks:

```bash
cd contracts && forge test
cd web && pnpm test
cd web && pnpm lint && pnpm typecheck && pnpm build
cd web && pnpm latency
```

Verify it yourself:

1. Check the live API health and indexer state: `https://trysolyn.vercel.app/api/health`.
2. Open a target and its transaction trail: `https://trysolyn.vercel.app/api/targets`.
3. Read an archived V1 target directly from Sepolia:

```bash
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetExpiry(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetBalance(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
```

4. Open `/evidence` and follow the origin, Reactive and callback steps for each target.
5. Compare every transaction in [evidence/loops.json](evidence/loops.json) against the Sepolia and Lasna explorers.

## Reliability evidence

The live testnet run includes a real failure and recovery. The policy target was deliberately underfunded, the vault rejected a renewal with `insufficient_balance`, the reactive contract scheduled a retry, the owner topped up, and the retry renewed the policy. The full sequence is in [evidence/verification.md](evidence/verification.md).

A direct EOA call to the vault callback was rejected on Sepolia at [0x4cd7…f625](https://sepolia.etherscan.io/tx/0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625) with `NotAuthorized(address,address)`. A real wallet-signed deposit through the deployed V2 app is recorded at [0xb58c…389d](https://sepolia.etherscan.io/tx/0xb58c6cd9a4a868e591fa8f22cf2c5a81e0aa0929f71ea03c6e7bf26f77b5389d). The target balance moved from 4.986299 to 5.486299 ENS test USDC. The earlier V1 deposit moved 4.486299 to 4.986299, and that balance moved into V2 at the cutover.

## Known limitations

- Testnet only. There is no mainnet deployment, and the contracts are unaudited.
- The live V2 policy uses a compressed 300 second term so a full renewal cycle fits in the demo. The premium, grace period and guards are real.
- ENS has a 28 day minimum renewal. The live V2 ENS targets expire on 26 February 2027, so the completed ENS proof sits in the V1 archive.
- The live V2 deployment runs the Cron100 tier only. A multi-tier deployment would lower the idle reserve burn.
- The V1 reactive reserve holds a small stranded testnet balance because the V1 contract has no withdraw function. The V1 vault is the archive.
- The app uses Instrument Serif and DM Sans as open stand-ins for the brand fonts.

## Launch and submission

Built for the Reactive Omni Buildathon, Set It and Forget It track on DoraHacks.

- Live app: [https://trysolyn.vercel.app](https://trysolyn.vercel.app)
- Demo video on YouTube: [https://youtu.be/zuVhfjCH3Bw](https://youtu.be/zuVhfjCH3Bw)
- X launch thread: [https://x.com/geniusendy/status/2129286472981492055](https://x.com/geniusendy/status/2129286472981492055)
- Submission pack, hashes and transcript: [docs/submission.md](docs/submission.md)
- DoraHacks build description copy: [docs/dorahacks-build.md](docs/dorahacks-build.md)

## Repository layout

```
contracts/    Foundry contracts and tests
web/          Next.js backend and responsive frontend
scripts/      deployment and evidence scripts
deployments/  public deployment records
evidence/     live loop evidence
agent-state/  session state
```

## Documents

- [PRD.md](PRD.md): product requirements, evidence, scope, acceptance criteria.
- [TRD.md](TRD.md): technical requirements, contracts, schema, API, security, testing.
- [architecture.md](architecture.md): system diagrams, flows, state machine, trust boundaries.
- [Projectplan.md](Projectplan.md): timeline, workstreams, risks, verification checklist.
- [AGENTS.md](AGENTS.md): operating rules.
- [docs/testing.md](docs/testing.md): invariant, fork, two-chain and live testing layers.
- [docs/security.md](docs/security.md): access-control matrix, invariants and known limitations.
- [docs/frontend-architecture.md](docs/frontend-architecture.md): pages, data flow, wallet writes and create-target flows.
- [docs/frontend-review.md](docs/frontend-review.md): design audit, responsive checks and validation evidence.
- [ICONS.md](ICONS.md): the custom icon rules and sizes.
- [DESIGN.md](DESIGN.md): approved design system, type, color, motion and build rules.
- [brand/README.md](brand/README.md): logo rationale, asset map and usage notes.
- [solyn-brand-kit.zip](solyn-brand-kit.zip): logo, imagery, Figma exports and reference files.
- [docs/messaging.md](docs/messaging.md): brand messaging and claims discipline.
- [docs/submission.md](docs/submission.md): DoraHacks submission copy, hashes and the final video transcript.
- [docs/dorahacks-build.md](docs/dorahacks-build.md): DoraHacks build fields, explorer-linked proof and submission question answers.
- [docs/youtube-post.md](docs/youtube-post.md): YouTube title, description, chapters and credits.
- [docs/x-thread.md](docs/x-thread.md): X launch thread draft.
- [LICENSE](LICENSE): MIT.
- [docs/landing-copy.md](docs/landing-copy.md): approved landing page copy.

## License

MIT. See [LICENSE](LICENSE).
