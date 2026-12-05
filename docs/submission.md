# DoraHacks Submission Pack

Track: Reactive Omni Buildathon, Set It and Forget It  
Deadline: 2026-12-05 20:00 UTC  
Live app: https://trysolyn.vercel.app  
Repository: https://github.com/Devendurance/solyn

## One-liner

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

## Short description

A user adds an ENS name or an on-chain coverage policy, funds a vault, and sets a renewal window, duration, interval, grace period, and maximum cost. A Reactive contract on Lasna owns the schedule and retry state machine. When the target enters its window, Solyn requests a callback. The vault re-checks the live expiry, owner, quote, balance, and cost cap, pays the exact renewal cost, and records the new expiry. If a renewal fails, Solyn retries through the grace period and shows exactly what to fix.

The live app uses the V2 vault and the V2 scheduler with a sorted due queue, dynamic cron tiers, pending timeouts, heartbeat funding checks, and a bounded callback. The vault remains the final authority. The user keeps ownership of the ENS name or policy.

## Technical depth

- Scheduler: V2 sorted due queue, retry with exponential backoff, pending callback timeout, funding heartbeat, bounded callback, Cron100.
- Vault guards: live expiry, owner, quote, balance, active and cancelled state, cycle idempotency, reentrancy guard, checks-effects-interactions, SafeERC20, adapter allowlist, one-time reactive wiring.
- Permissions: a guardian can top up and pause only. The owner can withdraw, update the rule, cancel.
- Tests: 80 Foundry tests. Invariants cover reserve accounting, ERC20 solvency, expiry monotonicity and cancelled-target freezes. The suite includes an ENSv2 fork test, a two-chain harness and a targeted mutation test that kills 8 of 8 security regressions. 25 web unit tests. 8 Playwright tests.
- Indexer: unique keys on chain ID, transaction hash and log index. Last indexed block. Reorg handling. The database is a read model, the chain is the source of truth.
- Source verification: live V2 and staging contracts are exact matches on Sourcify.
- Limits: testnet only. The live policy uses a compressed 300 second term. The live V2 deployment runs the Cron100 tier only. The V1 vault is the archive. The contracts are unaudited.

## Live contracts

| Contract | Chain | Address |
|---|---|---|
| SolynVault V2 | Sepolia (11155111) | `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949` |
| SolynReactiveV2 | Lasna (5318007) | `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b` |
| CarePolicy V2 | Sepolia | `0xd345585caac249fb7aa097804b159b6b12d3c7d3` |
| EthReserve V2 | Sepolia | `0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e` |
| SolynENSv2Adapter | Sepolia | `0x042e43a3af79dfee0baf730087514b9f82ae1e96` |
| Callback proxy | Sepolia | `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4` |

V1 archive: vault `0xb94f900f2a025078e759799d6b35c33d1543f044`, reactive `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974`.

## Full loop hashes

### Live V2 policy loop

1. Target added: `0xb4cde53d4f996d4037d69f840d68acc84ee4a7f08bb0de6845cd4fda377c8a25`  
2. Deposit: `0x3db862bbd7abcb113ecd8100a32b387269c5d69e8b49fa8caaafec616a2183ea`  
3. Reactive check: `0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c`  
4. Callback renewal: `0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45`  
5. Expiry: `1796413572` to `1796413872`

### ENSv2 loop on the V1 archive

1. Target added: `0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb`  
2. Reactive check: `0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6`  
3. Callback renewal: `0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4`  
4. Expiry: 2027-01-29 to 2027-02-26

### Failure and recovery

1. Failed check: `0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc`  
2. Failed callback: `0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e`  
3. Recovery check: `0xd800b6b8d973b795c54497e6fd96886663b4978ae45febf6b5818eb7a8c20989`  
4. Recovery callback: `0xb938991136232659fa82743eb8b4b8b9c308634ab75e01cea1f3e428570ab0db`

### Invalid caller rejection

`0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625` on Sepolia, reverted with `NotAuthorized(address,address)`.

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

## Demo video

Final video: https://trysolyn.vercel.app/solyn-demo.mp4

Mirror: https://github.com/Devendurance/solyn/releases/download/v1.0-demo/solyn-demo.mp4

Runtime: 2:49.7. 1920x1080, 30fps, AAC. Full spoken captions burned in.

The film follows the real product and the real chain state. It opens with the cost of a missed renewal, shows the Hayden.eth auction, explains the vault and Reactive flow, then walks the live V2 app, the ENS archive, the failure and recovery path, the guardian and owner controls, and the proof.

### Transcript

She paid the premiums for twenty-four years. Then a hospital stay. Two payments missed. The policy was gone. The coverage she had built her life around did not wait.

On-chain, the same failure has a price. A missed renewal. A name at auction. Twelve point six five ETH to buy it back. Every name. Every policy. Every subscription. The date arrives whether you are ready or not.

The renewal date is the only thing that matters. So we put the date on-chain.

Solyn is a non-custodial renewal safety net for commitments that are expensive or impossible to replace. You fund a vault. A Reactive contract owns the schedule and the retry state. The vault re-checks the live expiry, ownership, quote, balance and cap before it pays. You keep ownership.

This is the live app. Four targets on the V2 vault. Three ENS names and a coverage policy.

The policy is a compressed demo of a real recurring obligation. The funding health shows the balance, the quote, the reserves and the debt. The V2 scheduler keeps a sorted due queue, a retry backoff, a pending timeout and a funding heartbeat on-chain. The vault re-checks the expiry, owner, quote, balance and cap before it pays. The callback renews it. The Reactive check and the callback are separate public transactions. The old and new expiry are on-chain.

ENS has a twenty-eight day minimum. The live V2 names are not due until February. The three ENS renewals in the archive are real, and the same engine now holds the live targets.

A renewal can fail. The vault records the reason, the scheduler retries, the owner tops up and the next attempt succeeds. A direct call to the callback reverts. The vault only accepts the proxy and the authorized reactive.

A guardian can top up and pause, never withdraw. The owner can update the rule, set a guardian, or withdraw. The wallet writes go straight from the browser to the chain.

Eighty Foundry tests, including invariants and a real ENSv2 fork. A two-chain harness. Eight of eight mutations killed. Every live contract is an exact Sourcify match.

Solyn is testnet only and unaudited. The contracts, the evidence and the code are public. Set it once. Let the chain remember.

## Known limitations to state honestly

- Testnet only. No mainnet deployment.
- The live V2 policy uses a 300 second compressed term for the demo. The premium and grace are real.
- ENS has a 28 day minimum renewal. The live V2 ENS targets expire on 26 February 2027. The ENS proof is the V1 archive.
- The V1 reactive reserve, about 3.76 lREACT, is stranded because the V1 contract has no withdraw function.
- The contracts are unaudited.
- The app uses Instrument Serif and DM Sans as open stand-ins for the brand fonts.

## Submission checklist

- [x] Public repository with a LICENSE file.
- [x] Live URL and deployed contract addresses.
- [x] Full loop transaction hashes.
- [x] Demo video under three minutes.
- [ ] DoraHacks build submitted before 2026-12-05 20:00 UTC.
- [x] No secrets in the repo or the client bundle.
- [x] Testnet and compressed parameters labeled in the app.

## Operational note before the video

The live V2 policy target has a 300 second term. On 4 December 2026 it was topped up twice. The final state was 5,013 test USDC in the policy target and 331.96 lREACT in the Lasna reserve with zero debt.

At the measured burn of about 12 USDC per hour and 0.97 lREACT per hour, the policy covers about 17 days and the reserve covers about 14 days. Both cover the full judging window. No further top-up is needed before the winners are announced.

Record the video while the policy is active. Do not pause it unless you want to conserve the reserve. The live app can stay running through judging.
