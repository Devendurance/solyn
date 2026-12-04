# Solyn Live Evidence

Loop snapshot generated: 2026-12-04T12:28:23.942Z
Last updated: 2026-12-04T19:58:00Z

Network: Ethereum Sepolia (11155111) and Reactive Lasna (5318007). Testnet only.

## Contracts

The live dashboard uses the V2 vault and the V2 scheduler. The V1 contracts remain on-chain as the archive.

### Live V2

| Contract | Address |
|---|---|
| vault | `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949` |
| reactive | `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b` |
| reserve | `0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e` |
| policy | `0xd345585caac249fb7aa097804b159b6b12d3c7d3` |
| ensV2Adapter | `0x042e43a3af79dfee0baf730087514b9f82ae1e96` |
| aaveUsdc | `0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8` |
| ensPaymentToken | `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e` |
| ensV2Registrar | `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca` |
| ensV2Registry | `0x657ea849311d3d5823348dded7c2aaafb3ede09e` |
| callbackProxy | `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4` |

### V1 archive

| Contract | Address |
|---|---|
| reactive | `0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974` |
| vault | `0xb94f900f2a025078e759799d6b35c33d1543f044` |
| reserve | `0x417332f25f55f5996cb1fe3ca9a655b42573da78` |
| policy | `0x6a947b418493688ab24d348b691fdf5196cb541a` |

## Source verification

All live V2 contracts, the V1 archive contracts and the staging canary are verified on Sourcify with `exact_match`.

| Contract | Chain | Sourcify |
|---|---|---|
| SolynVault | Sepolia | https://repo.sourcify.dev/11155111/0xb94f900f2a025078e759799d6b35c33d1543f044 |
| CarePolicy | Sepolia | https://repo.sourcify.dev/11155111/0x6a947b418493688ab24d348b691fdf5196cb541a |
| SolynENSv2Adapter | Sepolia | https://repo.sourcify.dev/11155111/0x042e43a3af79dfee0baf730087514b9f82ae1e96 |
| EthReserve | Sepolia | https://repo.sourcify.dev/11155111/0x417332f25f55f5996cb1fe3ca9a655b42573da78 |
| SolynReactive | Lasna | https://repo.sourcify.dev/5318007/0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974 |
| Staging SolynVault | Sepolia | https://repo.sourcify.dev/11155111/0xa6c493a2c33d622a401662b5682ab63f837207c5 |
| Staging CarePolicy | Sepolia | https://repo.sourcify.dev/11155111/0x8f831ccd411b01b145c545ecb7a7ee7c488b934f |
| Staging EthReserve | Sepolia | https://repo.sourcify.dev/11155111/0xc249a1658482b660bed4944df5ba02b02576cb01 |
| Staging SolynReactiveV2 | Lasna | https://repo.sourcify.dev/5318007/0x45c99212476cdecf89ab6843dc579e76ea31457b |
| Live V2 SolynVault | Sepolia | https://repo.sourcify.dev/11155111/0x922e635e8d0e183235dedb7bb8c8c9f317d6d949 |
| Live V2 CarePolicy | Sepolia | https://repo.sourcify.dev/11155111/0xd345585caac249fb7aa097804b159b6b12d3c7d3 |
| Live V2 EthReserve | Sepolia | https://repo.sourcify.dev/11155111/0x3979e2e8fb1e2994a85f20c8e6d716b142ff338e |
| Live V2 SolynReactiveV2 | Lasna | https://repo.sourcify.dev/5318007/0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b |

The verification command is committed at `scripts/verify-contracts.sh`. Etherscan still shows the contracts as unverified because no Etherscan API key was available for the Etherscan verification endpoint. Sourcify source and metadata are public and exact-match.

## Measured latency

Full loop latency is measured from the Reactive transaction block timestamp on Lasna to the callback transaction block timestamp on Sepolia. It excludes the time the target spent waiting for its renewal window.

| Metric | Value |
|---|---|
| Samples | 11 |
| Minimum | 4s |
| Median | 12s |
| p95 | 21s |
| Maximum | 21s |

The per-loop samples and method are in [latency.json](latency.json). The measurement command is `cd web && pnpm latency`.

API latency was measured against the production deployment with 5 warmup rounds and 30 measured rounds.

| Endpoint | Median | p95 |
|---|---|---|
| `GET /api/targets` | 63ms | 88ms |
| `GET /api/targets/[id]` | 365ms | 480ms |

The measurement command is `cd web && pnpm latency:api`. The raw result is in [api-latency.json](api-latency.json). The target detail is under the PRD's 1 second p95 requirement.

## Live V2 cutover

On 4 December 2026 the live app moved from the V1 vault to a new V2 vault with the V2 scheduler. The three ENS targets were re-added with the same rules and the same balances. The V1 targets were withdrawn and paused, not cancelled. The V1 rows stay in the database as the archive.

| Step | Transaction | Result |
|---|---|---|
| Deploy live V2 vault | [0x455da5c9...1657](https://sepolia.etherscan.io/tx/0x455da5c9f022c7c2acfc9e1358efeb55a79f0dbe2f8541d3a673050a57901657) | `0x922e635e8d0e183235dedb7bb8c8c9f317d6d949` |
| Deploy live V2 reactive | [0xdba33d52...f65e](https://lasna.reactscan.net/tx/0xdba33d5286b2e6d93f22681f0ff6e57064cb91e3c896d845e93d1ac5f9d9f65e) | `0x730460b3895ff0e424f5c675e6aba5b6f6bcd32b` |
| Move ENS balances | [0x3f5a2bc8...562e](https://sepolia.etherscan.io/tx/0x3f5a2bc8185e0a8c6a21a6118a183583f7f5721f9feb4cb68aeb515612d6562e) | 13.758897 ENS test USDC total |
| First V2 check | [0x308e34bc...394c](https://lasna.reactscan.net/tx/0x308e34bc08bf020a79f355c9171406622a8f67caad46b9f4f0c8f2cfba0d394c) | target 4, reason `due` |
| First V2 renewal | [0x84f5a621...9b45](https://sepolia.etherscan.io/tx/0x84f5a62127850f764f4f22686b40b9bf8408e012ba4ccb0a567f864af7aa9b45) | expiry `1796413572` to `1796413872` |

The live V2 policy target renews on a 300 second term. The first renewal was confirmed at block `12271458`. A later renewal is recorded in the live `/evidence` page. The V2 reactive reserve was topped up by 5 lREACT at [0xbfddd222...7492](https://lasna.reactscan.net/tx/0xbfddd222d7d6130345531ae0ff27133c68343c18b4fb2e130342b65e1d267492), and the callback reserve by 0.05 ETH at [0x6ced5ec0...32e4](https://sepolia.etherscan.io/tx/0x6ced5ec08abe570d409e1902942d61bd268dd5eb042ea147477359ee3b1932e4). The policy target was later topped up with 50 test USDC at [0xe54f249d...b8979](https://sepolia.etherscan.io/tx/0xe54f249d1312792fce122b2351f802264f126e715fe2ee1091b0de915efb8979) to keep the 300 second demo cycle funded. The full record is in [live-v2.json](live-v2.json).

## V2 staging canary

This is the earlier separate staging deployment. It does not replace the live app and it is not wired into the production API.

| Contract | Address |
|---|---|
| Staging Vault | `0xa6c493a2c33d622a401662b5682ab63f837207c5` |
| Staging SolynReactiveV2 | `0x45c99212476cdecf89ab6843dc579e76ea31457b` |
| Staging CarePolicy | `0x8f831ccd411b01b145c545ecb7a7ee7c488b934f` |
| Staging EthReserve | `0xc249a1658482b660bed4944df5ba02b02576cb01` |

| Step | Transaction | Timestamp |
|---|---|---|
| Reactive check | [0xc295ddd9...e8eb](https://lasna.reactscan.net/tx/0xc295ddd94becb40d93d27b42691282b85ded420a11b3f54aed3f225dd4b5e8eb) | 2026-12-04T15:15:08Z |
| Callback renewal | [0x67057954...10b9](https://sepolia.etherscan.io/tx/0x67057954d013291f2e9d202e8dc1491589923ae6ef64accdecb96b2befab10b9) | 2026-12-04T15:15:12Z |
| Expiry before | `1796397708` | n/a |
| Expiry after | `1796398008` | n/a |
| Reactive reserve after | `144376400000000000` lREACT | n/a |
| Reactive debt after | `0` | n/a |
| Callback reserve after | `19999999981219230` wei | n/a |
| Callback debt after | `0` | n/a |

The first cycle was confirmed at [0x26d8269c...b455](https://sepolia.etherscan.io/tx/0x26d8269c6cd096ac3ec5a3a5b88bd7dc3363cc6f7ee2ab01b44c939e502bb455). The staging target was paused at [0x47eb2ae0...8114](https://sepolia.etherscan.io/tx/0x47eb2ae0e614903e03b5fa4fc5de262dfcae07312d2de30cd85b5530e4328114) after the cycle to conserve testnet funds. The full record is in [staging.json](staging.json). The live V2 contracts were deployed separately after this canary.

## Judging-period top-up

The live V2 policy was funded for the judging window on 4 December 2026.

| Step | Transaction | Amount |
|---|---|---|
| Sepolia ETH to Lasna faucet | [0x2120bd96...c619](https://sepolia.etherscan.io/tx/0x2120bd968ce3aeefff0c43debb88692f0d105368a82041c58af37683903fc619) | 2.5 ETH |
| Lasna lREACT received | n/a | 262.5 lREACT |
| Reactive reserve deposit | [0x2c525c3a...d67a](https://lasna.reactscan.net/tx/0x2c525c3aa4b3789cd2b3d320c20a57a0e57410a92c1a657cd49ef39a6bfdd67a) | 270 lREACT |
| Test USDC mint | [0xf3b3512f...a733](https://sepolia.etherscan.io/tx/0xf3b3512f0cfdf41086d241319c156deca26aefce80e303d400513ac3f70fa733) | 5,000 USDC |
| Policy target deposit | [0x104e1e73...97d4](https://sepolia.etherscan.io/tx/0x104e1e735304c419ab4fa51f6e346757d9c9a2820b26a48453df508abb0597d4) | 4,100 USDC |

The policy target balance after the first deposit was `4118000000` (4,118 USDC). The Lasna reserve was `272376652200000000000` (272.38 lREACT) with zero debt.

A second top-up on the same day added 0.6 ETH to the Lasna faucet, 60 lREACT to the reserve and 900 USDC to the policy target.

| Step | Transaction | Amount |
|---|---|---|
| Sepolia ETH to Lasna faucet | [0x3ff156be...aeb3](https://sepolia.etherscan.io/tx/0x3ff156be01f0dde2618da6d410605ea438ccc14e29e0a7cfd0858334e1b4aeb3) | 0.6 ETH |
| Reactive reserve deposit | [0x477e096b...8ef2](https://lasna.reactscan.net/tx/0x477e096b5eadf0b25b9279768e747e1c28ce0ef7c4047a0849958ce7f2628ef2) | 60 lREACT |
| Policy target deposit | [0x90579507...17fe](https://sepolia.etherscan.io/tx/0x9057950718a9e9233e94cc9358ff0ad2d8984827e009ae04e168c457ed1017fe) | 900 USDC |

After the second top-up the policy target held 5,013 USDC and the Lasna reserve held 331.96 lREACT with zero debt. At the measured burn of about 12 USDC per hour and 0.97 lREACT per hour, the policy covers about 17 days and the reserve covers about 14 days. Both cover the full judging window.

## Signed UI deposit on V2

On 4 December 2026 the deployed app at `https://trysolyn.vercel.app` was used to deposit 0.5 ENS test USDC into `solyn-v2-202.eth` on the live V2 vault.

| Step | Transaction | Result |
|---|---|---|
| Approve ENS test USDC | [0x93116c17...417c](https://sepolia.etherscan.io/tx/0x93116c1773a9aaf38540f3503c987f5c5ccc37868f7278a63c910686e26c417c) | confirmed |
| Deposit into vault | [0xb58c6cd9...389d](https://sepolia.etherscan.io/tx/0xb58c6cd9a4a868e591fa8f22cf2c5a81e0aa0929f71ea03c6e7bf26f77b5389d) | confirmed |

The target balance moved from `4986299` to `5486299`, a delta of `500000` (0.5 USDC). The final balance was read directly from `SolynVault.targetBalance(2)` after the deposit receipt, then the app detail was refreshed from the same chain read. The screenshot is [e2e-signed-deposit.png](e2e-signed-deposit.png), and the raw result is [e2e-signed-deposit.json](e2e-signed-deposit.json).

The earlier V1 deposit moved `4486299` to `4986299` at [0x21f026f0...223cc](https://sepolia.etherscan.io/tx/0x21f026f0447f20ab068c85bbd84ebc172dfa5df19d6c52e0a37afd6bfa8223cc). That balance moved into V2 during the cutover. Both deposits were signed by the deployer through a local EIP-1193 shim. The key was never placed in the page.

## Rejected invalid caller

A direct EOA call to the V1 vault callback was sent on 4 December 2026. The caller is not the callback proxy, so the vault rejected it. The live V2 vault uses the same `SolynVault` code and the same callback authorization check.

| Field | Value |
|---|---|
| Transaction | [0x4cd71cf7...32f625](https://sepolia.etherscan.io/tx/0x4cd71cf7459d2526e55796277ebece660035682d9e1569c6d47b0cac9c32f625) |
| Block | 12271023 |
| Status | `reverted` |
| Revert selector | `0xc55ddc97` |
| Decoded error | `NotAuthorized(address,address)` |
| Caller | `0x5424A9849Dd1C8Fbc2328b81942C9477ae979A90` |
| Target | 1 |

The transaction exists on Sepolia and reverted. This backs the "invalid callbacks are rejected" claim with a public transaction, not only a unit test. The full record is in [rejections.json](rejections.json).

## V1 archive renewal loops

The loop table below is the 12:28 V1 snapshot. Later policy renewals, the signed UI deposit and the invalid-caller rejection are recorded in the live `/evidence` page, the database and the sections above. The live app now uses V2.

| Target | Kind | Status | Reactive check | Callback | Amount | Old expiry | New expiry | Reactive to callback |
|---|---|---|---|---|---|---|---|---|
| Coverage policy 000000 | policy | confirmed | [0xc470a9e7...232ebd](https://lasna.reactscan.net/tx/0xc470a9e78a32a96967794a201028ebd205b90c4ac54053c11a9d2fe510232ebd) | [0xb574a9d5...c33260](https://sepolia.etherscan.io/tx/0xb574a9d5784585ef46767d37f42cf6b21bfc57765e322216dbc2a1dc69c33260) | 1000000 | 2026-12-04T12:27:24.000Z | 2026-12-04T12:29:24.000Z | 20s |
| Coverage policy 000000 | policy | confirmed | [0xf2a70f7a...f1d41f](https://lasna.reactscan.net/tx/0xf2a70f7a42766406178be8842dddfcc18f53f9804c30ee4c9c6148df90f1d41f) | [0xef41dbe7...80d1b6](https://sepolia.etherscan.io/tx/0xef41dbe746da8516d57ee7d322e2c2f84b27af9ff4e454c329fd79071e80d1b6) | 1000000 | 2026-12-04T12:25:24.000Z | 2026-12-04T12:27:24.000Z | 6s |
| Coverage policy 000000 | policy | confirmed | [0xd800b6b8...c20989](https://lasna.reactscan.net/tx/0xd800b6b8d973b795c54497e6fd96886663b4978ae45febf6b5818eb7a8c20989) | [0xb9389911...0ab0db](https://sepolia.etherscan.io/tx/0xb938991136232659fa82743eb8b4b8b9c308634ab75e01cea1f3e428570ab0db) | 1000000 | 2026-12-04T12:18:24.000Z | 2026-12-04T12:25:24.000Z | 6s |
| Coverage policy 000000 | policy | failed (insufficient_balance) | [0x273c4926...70d5fc](https://lasna.reactscan.net/tx/0x273c4926f2a8ed030a027867d3baf87eb669f2773aed78237c0d136a5970d5fc) | [0x3c984daa...c4f89e](https://sepolia.etherscan.io/tx/0x3c984daa9721a298efce7fdd9a1754fc920f6a3f70acb8890b8de1acbac4f89e) | 1000000 | n/a | n/a | 5s |
| Coverage policy 000000 | policy | confirmed | [0x2aefb15d...2ea2e2](https://lasna.reactscan.net/tx/0x2aefb15dc9aaf10a4ffbd119695fa28514af9923906633d2aa4fdd6b7b2ea2e2) | [0x2c9de7fa...a36eee](https://sepolia.etherscan.io/tx/0x2c9de7fad7250a69a7ed4f0b2e4dbc3dd97300a04890aa91fd912591b4a36eee) | 1000000 | 2026-12-04T12:14:36.000Z | 2026-12-04T12:18:24.000Z | 21s |
| Coverage policy 000000 | policy | confirmed | [0x11b80b9f...bd0b73](https://lasna.reactscan.net/tx/0x11b80b9f839a2f2d26f9cbeed4e67998c144ca661c9659d78ab4789127bd0b73) | [0x428672aa...35dcd2](https://sepolia.etherscan.io/tx/0x428672aa8425579d89da99ee28c6623e1930d52898dde2404e9971233c35dcd2) | 1000000 | 2026-12-04T12:11:00.000Z | 2026-12-04T12:14:36.000Z | 9s |
| Coverage policy 000000 | policy | confirmed | [0xe6c2d676...e718a5](https://lasna.reactscan.net/tx/0xe6c2d67673664080e6abf3750199468d2ad3b2bbcfdb06f7eaa8446df4e718a5) | [0xe3f2dc04...5ba7b5](https://sepolia.etherscan.io/tx/0xe3f2dc0496811c6eccb418bc7555e76375b4455cc2f220a426c8f129e95ba7b5) | 1000000 | 2026-12-04T12:07:12.000Z | 2026-12-04T12:11:00.000Z | 12s |
| solyn-v2-303.eth | ens | confirmed | [0x52cde5a5...5cefd6](https://lasna.reactscan.net/tx/0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6) | [0x77c43dc3...d04a23](https://sepolia.etherscan.io/tx/0x77c43dc33911a17f0f6bd9afb2a398554d7d3ec926be1bd143b1db5d56d04a23) | 613701 | 2027-01-29T11:53:24.000Z | 2027-02-26T11:53:24.000Z | 12s |
| solyn-v2-202.eth | ens | confirmed | [0x52cde5a5...5cefd6](https://lasna.reactscan.net/tx/0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6) | [0x2aaa6648...df1a4f](https://sepolia.etherscan.io/tx/0x2aaa66480341ab92543cdf4fc50ce052be9b740a727fcf483d7717f700df1a4f) | 613701 | 2027-01-29T11:52:48.000Z | 2027-02-26T11:52:48.000Z | 12s |
| solyn-v2-101.eth | ens | confirmed | [0x52cde5a5...5cefd6](https://lasna.reactscan.net/tx/0x52cde5a5b557a67466112e3af22e195a1cba77f88eef57e926e6c08d285cefd6) | [0x828e9415...f3f9d4](https://sepolia.etherscan.io/tx/0x828e94158656ecaed50b4a02966c24291b71140efc3bde8d10bf6ff94ff3f9d4) | 613701 | 2027-01-29T11:43:48.000Z | 2027-02-26T11:43:48.000Z | 12s |
| Coverage policy 000000 | policy | confirmed | [0x777a4135...adb463](https://lasna.reactscan.net/tx/0x777a41356601844bac8be92cfd7e6b7b84d2e00d14db35e29983f9582dadb463) | [0xdd2f13cb...3566ee](https://sepolia.etherscan.io/tx/0xdd2f13cbc8f722700b1bc049b658c02f238bbd4be9763fe1fe3165f8be3566ee) | 1000000 | 2026-12-04T12:05:00.000Z | 2026-12-04T12:07:12.000Z | 4s |

## Target records

| Target | Status | Balance | Expiry | Origin transaction |
|---|---|---|---|---|
| Coverage policy 000000 | renewed | 6000000 | 2026-12-04T12:29:24.000Z | [0x427c6667...52ece0](https://sepolia.etherscan.io/tx/0x427c6667d84c6178a599fc46226dc8f58fee2276a24d2075b8affe9c4552ece0) |
| solyn-v2-202.eth | renewed | 4386299 | 2027-02-26T11:52:48.000Z | [0xb1fa4fe6...6d0843](https://sepolia.etherscan.io/tx/0xb1fa4fe67cbde1a3c3a1c932b45636738e29f2602ef378a8355ffeb8246d0843) |
| solyn-v2-303.eth | renewed | 4386299 | 2027-02-26T11:53:24.000Z | [0x38ed25c5...d862d2](https://sepolia.etherscan.io/tx/0x38ed25c59ad1d0637a3b30398dfadb917e422637df08a149974904c845d862d2) |
| solyn-v2-101.eth | renewed | 4386299 | 2027-02-26T11:43:48.000Z | [0xb02b38d8...fd1fdb](https://sepolia.etherscan.io/tx/0xb02b38d8314875c201a0b8a099bee9e7f18ff057edf184a9ae5ef24f60fd1fdb) |

## Verify on chain

```bash
export SEPOLIA_RPC=https://ethereum-sepolia-rpc.publicnode.com
export LASNA_RPC=https://lasna-rpc.rnk.dev/
cast call 0xb94f900f2a025078e759799d6b35c33d1543f044 'targetExpiry(uint256)(uint256)' 1 --rpc-url $SEPOLIA_RPC
cast call 0x657ea849311d3d5823348dded7c2aaafb3ede09e 'getExpiry(uint256)(uint64)' 33487922086239221360992538884679258633944118030516793991743308665888635355136 --rpc-url $SEPOLIA_RPC
cast call 0x2d7f8dbe6b70c1ed59c0958f0df2c00419a29974 'targetNextCheck(uint256)(uint256)' 1 --rpc-url $LASNA_RPC
```

The full evidence payload, including every transaction hash and explorer link, is in [loops.json](loops.json).

All timestamps are UTC. The reactive-to-callback time is measured from the reactive check event block timestamp to the callback confirmation block timestamp. It excludes the time the target spent waiting for its renewal window.
