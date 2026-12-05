# Solyn

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

The first targets are ENSv2 names and a reference on-chain coverage policy. A user funds a vault, sets a renewal window, and leaves it alone. A Reactive contract on Lasna owns the schedule and retry state machine. The vault renews the target on Sepolia, verifies the live expiry, and records the proof. If a renewal fails, Solyn retries through the grace period and shows exactly what needs to be fixed.

Status: contracts, live loops, indexer and API are working on testnet. The responsive frontend is built and connected to the read model and the wallet. Testnet only.

Demo video, 2:49: https://trysolyn.vercel.app/solyn-demo.mp4

Live app: https://trysolyn.vercel.app

## Why

Renewals fail silently. Uniswap founder Hayden Adams lost `hayden.eth` after a renewal lapse and paid 12.65 ETH to get it back. A retiree lost 24 years of long-term care coverage after two premiums were missed during a hospital stay. A North Carolina family lost coverage after one missed payment.

Solyn removes the manual dependency for renewable on-chain assets and makes every renewal observable.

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
- [LICENSE](LICENSE): MIT.
- [docs/landing-copy.md](docs/landing-copy.md): approved landing page copy.

## Repository layout

```
contracts/    Foundry contracts and tests
web/          Next.js backend and responsive frontend
scripts/      deployment and evidence scripts
deployments/  public deployment records
evidence/     live loop evidence
agent-state/  session state
```

## Networks

- Settlement: Ethereum Sepolia, chain ID 11155111.
- Automation: Reactive Lasna, chain ID 5318007.

## Live testnet deployment

The live app uses the V2 vault and the V2 scheduler.

| Live V2 contract | Address |
|---|---|
| SolynVault (Sepolia) | `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949` |
| SolynReactiveV2 (Lasna) | `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b` |
| SolynENSv2Adapter (Sepolia) | `0x042e43a3af79dfee0baf730087514b9f82ae1e96` |
| CarePolicy (Sepolia) | `0xd345585caac249fb7aa097804b159b6b12d3c7d3` |
| EthReserve (Sepolia) | `0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e` |
| ENSv2 ETHRegistrar | `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca` |
| ENSv2 ETHRegistry | `0x657ea849311d3d5823348dded7c2aaafb3ede09e` |

The V2 vault holds the three ENSv2 targets and the live coverage policy. The first V2 renewal is public at [0x84f5…9b45](https://sepolia.etherscan.io/tx/0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45), requested by Reactive Lasna at [0x308e…394c](https://lasna.reactscan.net/tx/0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c). See [evidence/verification.md](evidence/verification.md) and [evidence/live-v2.json](evidence/live-v2.json).

### V1 archive

| Contract | Address |
|---|---|
| SolynVault (Sepolia) | `0xb94f900f2a025078e759799d6b35c33d1543f044` |
| SolynReactive (Lasna) | `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974` |
| CarePolicy (Sepolia) | `0x6a947b418493688ab24d348b691fdf5196cb541a` |
| EthReserve (Sepolia) | `0x417332f25f55f5996cb1fe3ca9a655b42573da78` |

The V1 targets were withdrawn and paused during the V2 cutover. Their records remain in `/evidence` and in [evidence/loops.json](evidence/loops.json). The contracts are verified on Sourcify with exact-match metadata.

### V2 staging canary

An earlier separate V2 staging deployment ran one full renewal cycle on the same testnets. It is not the live vault.

| Contract | Address |
|---|---|
| Staging SolynVault (Sepolia) | `0xa6c493a2c33d622a401662b5682ab63f837207c5` |
| Staging SolynReactiveV2 (Lasna) | `0x45c99212476cdecf89ab6843dc579e76ea31457b` |
| Staging CarePolicy (Sepolia) | `0x8f831ccd411b01b145c545ecb7a7ee7c488b934f` |
| Staging EthReserve (Sepolia) | `0xc249a1658482b660bed4944df5ba02b02576cb01` |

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

## Verify it yourself

1. Check the live API health and indexer state: `https://trysolyn.vercel.app/api/health`.
2. Open a target and its transaction trail: `https://trysolyn.vercel.app/api/targets`.
3. Read the vault and the ENS registry directly:

```bash
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetExpiry(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetBalance(uint256)(uint256)' 1 --rpc-url https://ethereum-sepolia-rpc.publicnode.com
```

4. Open `/evidence` and follow the origin, Reactive and callback steps for each target.
5. Compare every transaction in [evidence/loops.json](evidence/loops.json) against the Sepolia and Lasna explorers.

The chain is the source of truth. The database and API are a read model.

## Reliability evidence

The live testnet run includes a real failure and recovery. The policy target was deliberately underfunded, the vault rejected a renewal with `insufficient_balance`, the reactive contract scheduled a retry, the owner topped up, and the retry renewed the policy. The full sequence is in [evidence/verification.md](evidence/verification.md).

A direct EOA call to the vault callback was rejected on Sepolia at [0x4cd7…f625](https://sepolia.etherscan.io/tx/0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625) with `NotAuthorized(address,address)`. A real wallet-signed deposit through the deployed V2 app is recorded at [0xb58c…389d](https://sepolia.etherscan.io/tx/0xb58c6cd9a4a868e591fa8f22cf2c5a81e0aa0929f71ea03c6e7bf26f77b5389d). The target balance moved from 4.986299 to 5.486299 ENS test USDC. The earlier V1 deposit moved 4.486299 to 4.986299, and that balance moved into V2 at the cutover.

## Frontend

The app is live at [https://trysolyn.vercel.app](https://trysolyn.vercel.app).

- `/` is the landing page. It reads proof from the database and falls back to the committed live evidence if the database is unavailable.
- `/app` is the target dashboard. It shows the read model, the live chain state, funding health, deposits, withdrawals, pause, resume, cancel, rule updates and guardian management.
- `/app/new` creates an ENSv2 target or a reference coverage policy target.
- `/evidence` renders the latest origin, Reactive and callback steps for each target, the rejected invalid caller, the V2 canary, copyable hashes and a link to each full trail.
- Wallet writes go directly from the browser to Sepolia. The API never moves funds. Guardians can top up and pause. The owner can update the rule and set a guardian.
- Lenis provides smooth scroll on the landing page. Sections reveal on scroll with a reduced-motion path.
- The icon set is custom and documented in [ICONS.md](ICONS.md).

Run it locally:

```bash
cd web
pnpm dev
```

The V2 scheduler is live on the V2 vault. The earlier staging canary remains separate. Do not present the staging canary as the production vault.

## License

MIT. See [LICENSE](LICENSE).
