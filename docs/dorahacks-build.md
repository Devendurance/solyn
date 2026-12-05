# DoraHacks Build fields for Solyn

Paste each block into the matching field on the Create a new Build page.

## Logo

Upload `brand/logo/solyn-app-icon.png` from the repo. It is the square app icon version of the mark.

Fallback if the upload rejects the file type: use `brand/logo/solyn-symbol.png`.

Do not use Default or Letter if the upload works. The real mark reads better in judge lists.

## Project name

Solyn

Already filled in the page. Leave it as is.

## Brief description of this Build

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

## Tags

Add these one at a time, press Enter after each one if DoraHacks asks for single tags:

- ENS
- Ethereum
- Sepolia
- Reactive Network
- Automation
- Smart Contracts
- Foundry
- Next.js

If the field only accepts a comma separated line, paste this instead:

ENS, Ethereum, Sepolia, Reactive Network, Automation, Smart Contracts, Foundry, Next.js

## Team Info

Solo build by Devendurance.

If it asks for team members by DoraHacks username, add only your own builder account and leave the rest empty.

## Website link at the top of the link row

https://trysolyn.vercel.app

## Link buttons

GitHub Repo:

https://github.com/Devendurance/solyn

Video:

Use the YouTube URL once the YouTube post is live. Paste that URL in the Video button.

Fallback before YouTube is live:

https://trysolyn.vercel.app/solyn-demo.mp4

Mirror that also works:

https://github.com/Devendurance/solyn/releases/download/v1.0-demo/solyn-demo.mp4

Website:

https://trysolyn.vercel.app

Other:

https://trysolyn.vercel.app/evidence

Add a second Other only if the page allows it, for the verification doc:

https://github.com/Devendurance/solyn/blob/main/evidence/verification.md

Leave X and LinkedIn empty unless you want judges to reach that account for this project.

## Contact Info

This block is visible only to organizers and DoraHacks support. Put the email you check most, and your Telegram or X handle if you use one for hackathon contact.

Do not put secrets in this field.

## Main description

Paste everything below the line into the large editor on the right. It is ready to paste as Markdown.

---

# Solyn

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

Live app: https://trysolyn.vercel.app
Evidence page: https://trysolyn.vercel.app/evidence
Demo video, 2:49: https://trysolyn.vercel.app/solyn-demo.mp4
Repository: https://github.com/Devendurance/solyn

Track: Reactive Omni Buildathon, Set It and Forget It

## The problem

Renewals fail silently. A person pays the same bill for years, then misses one cycle during a hospital stay, a move, or a busy week. The consequence arrives later, when the name, coverage, or access is already gone.

On-chain, the same failure has a public price. Hayden Adams lost hayden.eth after a renewal lapse and paid 12.65 ETH to buy it back at auction. A retiree lost 24 years of long-term care coverage after two missed premiums during a hospital stay.

ENS names, on-chain coverage policies, and other renewable commitments expire on a fixed date. That date does not wait for the owner to remember it.

## How it works

A user adds a target, such as an ENSv2 name or an on-chain coverage policy. They fund a vault with the renewal asset and set a renewal window, duration, minimum interval, grace period, and maximum cost. A Reactive contract on Lasna owns the schedule and the retry state machine. When the target enters its renewal window, Solyn requests a callback to the vault on Sepolia.

The vault re-checks the live expiry, owner, quote, balance, and cost cap before it pays. It pays the exact renewal cost and records the new expiry. If the renewal fails, Solyn records the reason, retries through the grace period, and shows the user exactly what to fix.

The user keeps ownership of the ENS name or policy at all times. The vault only holds renewal funds and only spends up to the configured cap.

## Key features

- Add ENSv2 names and on-chain coverage policies as renewal targets, with more `IRenewable` adapters possible on the same engine.
- Fund a vault in multiple ERC20 assets per target, set a window, duration, interval, grace period, and maximum cost.
- Watch a live V2 cycle in the app, with balance, quote, reserves, debt, next check, and funding health on screen.
- See the full proof trail per target, with copyable hashes and explorer links for the origin, Reactive check, callback, and final expiry.
- Recover from failure in the open. A failed renewal records the reason, the scheduler retries, and the owner can top up so the next attempt succeeds.
- Keep control split correctly. A guardian can top up and pause only. The owner can update the rule, set a guardian, cancel, or withdraw.
- Pause, cancel, withdraw, and emergency recovery work without the automation.

## Technical depth

- Scheduler: V2 sorted due queue, retry with exponential backoff, pending callback timeout, funding heartbeat, bounded callback, Cron100.
- Vault guards: live expiry, owner, quote, balance, active and cancelled state, cycle idempotency, reentrancy guard, checks-effects-interactions, SafeERC20, adapter allowlist, one-time reactive wiring.
- Permissions: a guardian can top up and pause only. The owner can withdraw, update the rule, cancel.
- Tests: 80 Foundry tests. Invariants cover reserve accounting, ERC20 solvency, expiry monotonicity and cancelled-target freezes. The suite includes an ENSv2 fork test, a two-chain harness and a targeted mutation test that kills 8 of 8 security regressions. 25 web unit tests. 8 Playwright tests.
- Indexer: unique keys on chain ID, transaction hash and log index. Last indexed block. Reorg handling. The database is a read model, the chain is the source of truth.
- Source verification: live V2 and staging contracts are exact matches on Sourcify.
- Limits: testnet only. The live policy uses a compressed 300 second term. The live V2 deployment runs the Cron100 tier only. The V1 vault is the archive. The contracts are unaudited.

## Tech stack

- Contracts: Solidity 0.8.29, Foundry, official Reactive Omni library, OpenZeppelin style guards, SafeERC20, checks-effects-interactions.
- Networks: Ethereum Sepolia for settlement and the vault, Reactive Lasna for the scheduler and callbacks.
- Integrations: ENSv2 through the ETHRegistrar and ETHRegistry, plus the reference CarePolicy with a USDC premium.
- Backend: Next.js App Router, TypeScript strict mode, Drizzle ORM, Neon Postgres, viem, Zod.
- Read model: idempotent indexer with unique keys on chain ID, transaction hash, and log index, plus a last indexed block tracker and reorg handling.
- Frontend: responsive Next.js app connected to the read model, wallet writes straight from the browser to the chain.

## Hackathon fit, Set It and Forget It

Solyn is built for set it and forget it operation. The schedule and retry state live in the Reactive contract on Lasna, not in a server cron that someone has to babysit. The scheduler keeps a sorted due queue, a retry backoff, a pending timeout, and a funding heartbeat on-chain. The vault remains the final authority and re-checks live chain state before any payment.

The live V2 deployment runs Cron100 for unattended operation. The demo shows a full cycle from due check to callback renewal, a failure and recovery path, and a rejected direct callback call from an unauthorized caller.

## Live contracts

| Contract | Chain | Address |
|---|---|---|
| SolynVault V2 | Sepolia (11155111) | [0x922e635e8d0e183235dedb7bb8c8c9f317d6d949](https://sepolia.etherscan.io/address/0x922e635e8d0e183235dedb7bb8c8c9f317d6d949) |
| SolynReactiveV2 | Lasna (5318007) | [0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b](https://lasna.reactscan.net/address/0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b) |
| CarePolicy V2 | Sepolia | [0xd345585caac249fb7aa097804b159b6b12d3c7d3](https://sepolia.etherscan.io/address/0xd345585caac249fb7aa097804b159b6b12d3c7d3) |
| EthReserve V2 | Sepolia | [0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e](https://sepolia.etherscan.io/address/0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e) |
| SolynENSv2Adapter | Sepolia | [0x042e43a3af79dfee0baf730087514b9f82ae1e96](https://sepolia.etherscan.io/address/0x042e43a3af79dfee0baf730087514b9f82ae1e96) |
| Callback proxy | Sepolia | [0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4](https://sepolia.etherscan.io/address/0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4) |

V1 archive: vault [0xb94f900f2a025078e759799d6b35c33d1543f044](https://sepolia.etherscan.io/address/0xb94f900f2a025078e759799d6b35c33d1543f044), reactive [0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974](https://lasna.reactscan.net/address/0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974).

## Proof, full loop hashes

Live V2 policy loop:

1. Target added: [0xb4cde53d4f996d4037d69f840d68acc84ee4a7f08bb0de6845cd4fda377c8a25](https://sepolia.etherscan.io/tx/0xb4cde53d4f996d4037d69f840d68acc84ee4a7f08bb0de6845cd4fda377c8a25)
2. Deposit: [0x3db862bbd7abcb113ecd8100a32b387269c5d69e8b49fa8caaafec616a2183ea](https://sepolia.etherscan.io/tx/0x3db862bbd7abcb113ecd8100a32b387269c5d69e8b49fa8caaafec616a2183ea)
3. Reactive check: [0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c](https://lasna.reactscan.net/tx/0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c)
4. Callback renewal: [0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45](https://sepolia.etherscan.io/tx/0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45)
5. Expiry: `1796413572` to `1796413872`

ENSv2 loop on the V1 archive:

1. Target added: [0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb](https://sepolia.etherscan.io/tx/0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb)
2. Reactive check: [0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6](https://lasna.reactscan.net/tx/0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6)
3. Callback renewal: [0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4](https://sepolia.etherscan.io/tx/0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4)
4. Expiry: 2027-01-29 to 2027-02-26

Failure and recovery:

1. Failed check: [0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc](https://lasna.reactscan.net/tx/0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc)
2. Failed callback: [0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e](https://sepolia.etherscan.io/tx/0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e)
3. Recovery check: [0xd800b6b8d973b795c54497e6fd96886663b4978ae45febf6b5818eb7a8c20989](https://lasna.reactscan.net/tx/0xd800b6b8d973b795c54497e6fd96886663b4978ae45febf6b5818eb7a8c20989)
4. Recovery callback: [0xb938991136232659fa82743eb8b4b8b9c308634ab75e01cea1f3e428570ab0db](https://sepolia.etherscan.io/tx/0xb938991136232659fa82743eb8b4b8b9c308634ab75e01cea1f3e428570ab0db)

Invalid caller rejection:

[0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625](https://sepolia.etherscan.io/tx/0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625) on Sepolia, reverted with `NotAuthorized(address,address)`.

## Evidence links

- Live app: https://trysolyn.vercel.app
- Evidence page: https://trysolyn.vercel.app/evidence
- Verification: https://github.com/Devendurance/solyn/blob/main/evidence/verification.md
- V2 cutover: https://github.com/Devendurance/solyn/blob/main/evidence/live-v2.json
- V1 loops: https://github.com/Devendurance/solyn/blob/main/evidence/loops.json
- Rejections: https://github.com/Devendurance/solyn/blob/main/evidence/rejections.json
- Latency: https://github.com/Devendurance/solyn/blob/main/evidence/latency.json
- API latency: https://github.com/Devendurance/solyn/blob/main/evidence/api-latency.json
- Signed UI deposit: https://github.com/Devendurance/solyn/blob/main/evidence/e2e-signed-deposit.json
- Full submission pack and video transcript: https://github.com/Devendurance/solyn/blob/main/docs/submission.md

## Known limitations

Solyn is testnet only and unaudited. The live policy uses a compressed 300 second term so a full cycle fits in the demo, and the premium and grace are real. ENS has a 28 day minimum renewal, so the live V2 ENS targets expire on 26 February 2027 and the completed ENS proof sits in the V1 archive. The live V2 deployment runs the Cron100 tier only. The V1 vault is the archive.

Set it once. Let the chain remember.


## Submission questions

Paste each answer into its matching box on the DoraHacks build page. These boxes are plain text, so keep the full addresses and hashes plain and copyable here. The linked explorer versions live in the main description above.

### Deployed contract addresses, and which network (Reactive mainnet or Lasna)?

Reactive Lasna testnet, not Reactive mainnet. The Reactive contracts run on Lasna (chain 5318007). The vault, policy, reserve and adapter contracts they call back into settle on Ethereum Sepolia (chain 11155111).

Live V2 contracts:
- SolynVault V2, Sepolia: 0x922e635e8d0e183235dedb7bb8c8c9f317d6d949
- SolynReactiveV2, Lasna: 0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b
- CarePolicy V2, Sepolia: 0xd345585caac249fb7aa097804b159b6b12d3c7d3
- EthReserve V2, Sepolia: 0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e
- SolynENSv2Adapter, Sepolia: 0x042e43a3af79dfee0baf730087514b9f82ae1e96
- Callback proxy, Sepolia: 0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4

V1 archive:
- SolynVault V1, Sepolia: 0xb94f900f2a025078e759799d6b35c33d1543f044
- SolynReactive V1, Lasna: 0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974

Explorer pattern: Sepolia addresses and txs at sepolia.etherscan.io/address/ and /tx/. Lasna txs and addresses at lasna.reactscan.net/tx/ and /address/.

### Transaction hashes showing the full loop, from origin event to callback

Live V2 policy loop (primary loop):
1. Target added, origin event on Sepolia: 0xb4cde53d4f996d4037d69f840d68acc84ee4a7f08bb0de6845cd4fda377c8a25
2. Deposit on Sepolia: 0x3db862bbd7abcb113ecd8100a32b387269c5d69e8b49fa8caaafec616a2183ea
3. Reactive check on Lasna: 0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c
4. Callback renewal on Sepolia: 0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45
Expiry moved from 1796413572 to 1796413872.

ENSv2 loop on the V1 archive:
1. Target added on Sepolia: 0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb
2. Reactive check on Lasna: 0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6
3. Callback renewal on Sepolia: 0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4
Expiry moved from 2027-01-29 to 2027-02-26.

Failure and recovery:
1. Failed check on Lasna: 0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc
2. Failed callback on Sepolia: 0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e
3. Recovery check on Lasna: 0xd800b6b8d973b795c54497e6fd96886663b4978ae45febf6b5818eb7a8c20989
4. Recovery callback on Sepolia: 0xb938991136232659fa82743eb8b4b8b9c308634ab75e01cea1f3e428570ab0db

Invalid caller rejection on Sepolia: 0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625 (reverted with NotAuthorized(address,address)).

### For Every Second Counts: what full-loop latency did you measure, and how?

Median 12 seconds across 11 recorded renewal loops, min 4 seconds, max and p95 21 seconds. I measured from the Reactive transaction block timestamp on Lasna to the callback transaction block timestamp on Sepolia, so it covers the cross-chain request and the settled renewal and excludes time spent waiting for the renewal window to open. The raw per-loop samples and method are committed in evidence/latency.json, and the measurement runs with `cd web && pnpm latency`.

### Was this your first time building with Reactive? Your first smart contract?

Use only the version that is true for you. Default draft if your first Reactive build and not your first contract:

Yes, this was my first time building with Reactive. It was not my first smart contract, and learning the subscription and callback model on Lasna while keeping the vault on Sepolia as the final authority shaped most of the design.

If this was also your first smart contract, use this version instead:

Yes to both. This was my first time building with Reactive and my first smart contract project taken to a live testnet deployment.

### What was the hardest part of building with Reactive?

The hardest part was making the two-chain loop trustworthy end to end. The scheduler lives on Lasna and the money lives in the vault on Sepolia, so the callback cannot be trusted on its own. I had to make the vault re-check the live expiry, owner, quote, balance and cost cap on every attempt, keep each cycle idempotent, record failures with a reason, and retry with backoff and a pending timeout instead of assuming a requested callback meant a finished renewal. Proving completion meant reading the new expiry back from chain state. Managing the Lasna reserve burn under Cron100 while keeping the demo cycle affordable was the operational side of the same problem.

### How did you hear about the buildathon?

Confirm the channel that is true for you before submitting. Default draft:

I found the Reactive Omni Buildathon on DoraHacks while looking for a hackathon where I could ship a real cross-chain automation product, and the Set It and Forget It track matched Solyn directly.

### Looking for teammates

Select No. This was a solo build.

### Terms checkbox

Tick the agreement box yourself, then Submit for Review.
