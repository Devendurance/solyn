# Solyn Technical Requirements Document

Version: 0.1  
Status: implementation baseline  
Date: 2026-12-04  
Scope: backend, contracts, indexer, database, API, deployment, verification

## 1. Architecture summary

Solyn uses three layers.

1. Settlement and target layer on Ethereum Sepolia. ENS, the reference coverage policy, test USDC, and the Solyn vault live here.
2. Automation layer on Reactive Lasna. A reactive contract subscribes to vault events and cron ticks, owns the renewal schedule and retry state machine, and requests callbacks.
3. Read layer off-chain. A Next.js API and indexer read both chains, store normalized events in Neon Postgres, and serve the app. The read layer never executes a renewal.

The vault is the final authority. It re-checks the live target expiry, the owner, the quote, the balance, and the maximum cost before it moves funds. The reactive contract cannot bypass these checks.

## 2. Stack

| Layer | Choice |
|---|---|
| Contracts | Solidity 0.8.29, Foundry 1.10.x, OpenZeppelin contracts, Reactive Omni library |
| Automation | Reactive Lasna, `AbstractReactive`, `SYSTEM` at `0x8888888888888888888888888888888888888888` |
| Settlement | Ethereum Sepolia, chain ID 11155111 |
| Backend | Next.js App Router, TypeScript strict, Node 24 |
| Database | Neon Postgres, Drizzle ORM, `postgres` driver |
| Chain reads | viem, chunked `getLogs`, public or dedicated Sepolia and Lasna RPCs |
| Validation | Zod |
| Tests | Foundry, Vitest, Playwright after frontend |
| Deployment | Vercel for the app and API, Neon for Postgres |
| Package manager | pnpm |

Pin all dependency versions in lockfiles.

## 3. Repository layout

```
.
├── AGENTS.md
├── DESIGN.md
├── PRD.md
├── TRD.md
├── Projectplan.md
├── architecture.md
├── README.md
├── agent-state/
├── contracts/
│   ├── foundry.toml
│   ├── remappings.txt
│   ├── lib/reactive-lib-omni/
│   ├── src/
│   │   ├── SolynVault.sol
│   │   ├── SolynReactive.sol
│   │   ├── EthReserve.sol
│   │   ├── adapters/ENSAdapter.sol
│   │   ├── adapters/SolynENSv2Adapter.sol
│   │   ├── targets/CarePolicy.sol
│   │   ├── interfaces/IRenewable.sol
│   │   └── interfaces/ISolynVault.sol
│   ├── test/
│   └── script/
├── web/
│   ├── package.json
│   ├── drizzle.config.ts
│   ├── src/app/api/
│   ├── src/db/
│   ├── src/indexer/
│   ├── src/lib/
│   └── tests/
├── scripts/
│   ├── deploy.ts
│   ├── register-ens.ts
│   ├── seed-policy.ts
│   ├── run-loop.ts
│   └── collect-evidence.ts
├── deployments/
│   ├── sepolia.json
│   └── lasna.json
├── evidence/
│   ├── loops.json
│   └── verification.md
└── docs/
```

## 4. Network configuration

| Item | Value |
|---|---|
| Sepolia chain ID | 11155111 |
| Sepolia callback proxy | `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4` |
| Lasna chain ID | 5318007 |
| Lasna RPC | `https://lasna-rpc.rnk.dev/` |
| Lasna system contract | `0x8888888888888888888888888888888888888888` |
| Lasna faucet on Sepolia | `0x9b9BB25f1A81078C544C829c5EB7822d747Cf434` |
| Test USDC on Sepolia | `0x94a9D9AC8a22534E3FaCa9F4e7F2E2cf85d5E4C8` |
| Aave Sepolia faucet | `0xC959483DBa39aa9E78757139af0e9a2EDEb3f42D` |
| ENSv2 ETHRegistrar | `0xabe76f6c8dfced81aa5a2bb8034202a7136b94ca` |
| ENSv2 ETHRegistry | `0x657ea849311d3d5823348dded7c2aaafb3ede09e` |
| ENSv2 payment token | `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e` |
| ENSv1 controller (legacy) | `0xfb3cE5D01e0f33f41DbB39035dB9745962F1f968` |
| ENS Sepolia base registrar | `0x57f1887a8bf19b14fc0df6fd9b2acc9af147ea85` |
| ENS Sepolia registry | `0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e` |
| ENS Sepolia public resolver | `0xE99638b40E4Fff0129D56f03b55b6bbC4BBE49b5` |

Every address above must be re-verified against the current official docs and on-chain code before deployment. ENS addresses in particular can change between deployments.

## 5. Contract requirements

### 5.1 `IRenewable`

```solidity
interface IRenewable {
    function expiryOf(bytes32 targetKey) external view returns (uint256);
    function ownerOf(bytes32 targetKey) external view returns (address);
    function quote(bytes32 targetKey, uint256 duration, bytes calldata data)
        external view returns (address asset, uint256 cost);
    function renew(bytes32 targetKey, uint256 duration, bytes calldata data)
        external payable returns (uint256 newExpiry);
}
```

The `data` field carries adapter-specific parameters. For ENS, it carries the ABI-encoded name string. For the policy, it can be empty.

### 5.2 `SolynVault`

Responsibilities:

- Track per-target balances. ETH renewal funds live in `EthReserve`; ERC20 renewal funds live in the vault. The vault supports multiple ERC20 assets, including Aave test USDC for the policy and ENS test USDC for names.
- Store target configuration and lifecycle.
- Authenticate callbacks through both the callback proxy and the reactive sender.
- Verify the target owner and live expiry.
- Enforce the maximum cost and the balance.
- Call the adapter with the correct asset.
- Emit canonical events for every state change.
- Allow the owner to pause, resume, cancel, update, and withdraw.
- Allow the guardian to deposit and pause.
- Expose `coverDebt()` for callback fee recovery.

Target struct:

```solidity
struct Target {
    address owner;
    address guardian;
    address adapter;
    bytes32 targetKey;
    address asset;          // address(0) for ETH, ERC20 address otherwise
    uint256 expiry;
    uint256 renewalWindow;
    uint256 renewalDuration;
    uint256 minRenewalInterval;
    uint256 gracePeriod;
    uint256 maxCost;
    uint256 balance;
    uint256 lastRenewedAt;
    uint256 lastRenewedExpiry;
    bool active;
    bool cancelled;
    bytes data;
}
```

State transitions:

```
none -> active -> paused -> active
active -> cancelled
active -> lapsed
active -> ownership_changed
```

`cancelled`, `lapsed`, and `ownership_changed` are terminal for the target.

Key functions:

```solidity
function addTarget(
    address adapter,
    bytes32 targetKey,
    address asset,
    uint256 expiry,
    uint256 renewalWindow,
    uint256 renewalDuration,
    uint256 minRenewalInterval,
    uint256 gracePeriod,
    uint256 maxCost,
    bytes calldata data,
    address guardian
) external payable returns (uint256 targetId);

function deposit(uint256 targetId, uint256 amount) external;
function depositETH(uint256 targetId) external payable;
function withdraw(uint256 targetId, uint256 amount) external;
function pause(uint256 targetId) external;
function resume(uint256 targetId) external;
function cancel(uint256 targetId) external;
function updateRule(
    uint256 targetId,
    uint256 renewalWindow,
    uint256 renewalDuration,
    uint256 minRenewalInterval,
    uint256 gracePeriod,
    uint256 maxCost
) external;
function setGuardian(uint256 targetId, address guardian) external;
function sync(uint256 targetId) external;
function checkAndRenew(address reactive_, uint256 targetId) external;
function coverDebt() external;
```

`checkAndRenew` rules:

1. `msg.sender` must be the callback proxy and the injected sender must be the authorized reactive contract.
2. Target must exist, be active, and not cancelled.
3. Read `expiry = adapter.expiryOf(targetKey)`. If `expiry != stored expiry`, update and emit `TargetSynced`.
4. If `block.timestamp > expiry + gracePeriod`, mark lapsed and emit `Lapsed`.
5. If `block.timestamp + renewalWindow < expiry`, emit `NotDue`.
6. If `lastRenewedAt != 0` and `block.timestamp < lastRenewedAt + minRenewalInterval`, emit `NotDue`.
8. Read `(asset, cost) = adapter.quote(targetKey, renewalDuration, data)`.
9. If `asset != target.asset`, emit `RenewalFailed(asset_mismatch)`.
10. If `cost > maxCost`, emit `RenewalFailed(cost_above_cap)`.
11. If `balance < cost`, emit `RenewalFailed(insufficient_balance)`.
12. If `asset == address(0)`, withdraw the cost from `EthReserve` to the vault, then call `adapter.renew{value: cost}`. Otherwise approve `cost` and call `adapter.renew`, then reset the approval.
13. Read `confirmedExpiry = adapter.expiryOf(targetKey)`. Require `confirmedExpiry > expiry` and require the adapter's returned expiry to match.
14. Update balance, expiry, lastRenewedAt, and lastRenewedExpiry.
15. Emit `Renewed`.

The vault must use `ReentrancyGuard`, `SafeERC20`, and checks-effects-interactions. The adapter call is the only external value transfer. The adapter is allowlisted and bound at target creation.

### 5.2a `EthReserve`

`EthReserve` separates ENS renewal funds from the ETH balance that the callback proxy can charge for delivery.

- The deployer wires the vault once with `setVault`.
- Only the vault can call `deposit` or `withdraw`.
- `deposit(targetId)` credits ETH to a target.
- `withdraw(targetId, to, amount)` sends ETH to the vault for a renewal or to the owner for a withdrawal.
- The reserve rejects direct ETH transfers.
- The vault's callback fee debt cannot consume target ETH because the vault holds no target ETH.

This closes a real weak spot in the Omni payment model. A callback contract can be billed from its own ETH balance. If the vault held ENS renewal funds directly, a fee shortfall could spend them. The reserve prevents that.

### 5.3a `SolynReactiveV2`

`SolynReactiveV2` is the production scheduler candidate.

- It keeps the V1 vault lifecycle event ABI so the indexer and API remain compatible.
- It replaces the fixed three-target cursor scan with a sorted due queue.
- It selects the slowest cron tier that fires before the earliest deadline and switches tiers at runtime.
- It tracks pending callbacks in timeout order, with one outstanding callback per target.
- It emits `Heartbeat`, `CronChanged` and `FundingLow`.
- It is implemented and covered by 16 tests. It is not deployed or wired into the indexer/API. The live demo uses V1 until V2 passes a canary cycle.

### 5.3 `SolynReactive`

Responsibilities:

- Subscribe to vault lifecycle events and cron ticks.
- Maintain a mirror of every active target: expiry, window, grace period, retry state, pending flag.
- Request a vault check when a target enters its renewal window.
- Confirm success only after the vault emits `Renewed`.
- Schedule bounded retries after `RenewalFailed`.
- Stop on pause, cancel, lapse, or ownership change.
- Expose view functions for the app and the indexer.

State:

```solidity
struct TargetState {
    address owner;
    uint256 expiry;
    uint256 renewalWindow;
    uint256 minRenewalInterval;
    uint256 gracePeriod;
    uint256 nextCheckAt;
    uint256 lastCheckAt;
    uint256 nextRetryAt;
    uint256 failureCount;
    bool active;
    bool pending;
    bool cancelled;
}
```

Cron behavior:

- Subscribe to `Cron10` for the demo and document `Cron100` as the production default.
- On each tick, scan at most five active targets from a cursor.
- For each target, request a check when `now >= nextCheckAt` and `now <= expiry + gracePeriod`.
- Set `pending = true` and `lastCheckAt = now` before the request.
- If a pending request has no result after the configured pending timeout, clear it and schedule a retry.
- Emit `CheckRequested(targetId, reason)` for the evidence timeline.

The pending timeout and the retry base delay are constructor parameters. The demo deploys a 2-minute pending timeout and a 30-second base retry delay. The production configuration uses a 10-minute pending timeout and a 5-minute base retry delay.

Retry policy:

| Failure count | Demo delay | Production delay |
|---|---|---|
| 1 | 30 seconds | 5 minutes |
| 2 | 1 minute | 15 minutes |
| 3 | 2 minutes | 1 hour |
| 4 | 4 minutes | 6 hours |
| 5+ | 8 minutes, capped by grace | 12 hours, capped by grace |

The retry delay must never extend past `expiry + gracePeriod`. The app shows the next retry time.

Subscriptions:

- Vault: `TargetAdded`, `TargetUpdated`, `TargetPaused`, `TargetResumed`, `TargetCancelled`, `Renewed`, `RenewalFailed`, `NotDue`, `TargetSynced`, `Lapsed`.
- Reactive system: the configured cron topic.
- No subscription to user wallets or arbitrary contracts.

Access control:

- `setVault(address)` can be called once by the deployer.
- `coverDebt()` is public.
- There is no admin function that can move user funds.

### 5.4 `SolynENSv2Adapter`

The live ENS integration targets ENSv2 on Ethereum Sepolia.

Responsibilities:

- Read the name expiry from the ENSv2 `ETHRegistry` with `getExpiry(uint256 tokenId)`.
- Read the name owner from the `ETHRegistry` with `getOwner(uint256 tokenId)`.
- Quote the renewal price from the ENSv2 `ETHRegistrar` with `getRenewPrice(label, duration, paymentToken)`.
- Pull the ENS test USDC payment token from the vault, approve the registrar, and call `renew(RenewData, paymentToken)`.
- Return the new expiry from the registry.

The target key is the `ETHRegistry` token ID. The `data` field carries the ABI-encoded label string. The adapter verifies that `ETHRegistry.findTokenId(label)` equals the target key before quoting or renewing. The vault target asset is the ENS test USDC configured at deployment.

The legacy `ENSAdapter` remains in the repository for ENSv1 names. The Sepolia ENSv1 controller is no longer authorized after the ENSv2 migration, so the live demo uses ENSv2.

The ENSv2 minimum registration and renewal duration is 28 days. The demo config uses a renewal window that triggers a real renewal immediately after setup and a minimum renewal interval that prevents repeated renewals. The app labels this as a compressed demo configuration.

### 5.5 `CarePolicy`

A reference renewable coverage policy.

- Constructor: USDC address, premium, term, grace period, coverage label.
- `purchase()` creates a policy for the caller and charges the first premium.
- `renew(bytes32 policyId, uint256 duration, bytes calldata data)` charges the premium and extends coverage from `max(now, coverageUntil)`.
- `expiryOf`, `ownerOf`, and `quote` implement `IRenewable`.
- A policy past `coverageUntil + gracePeriod` cannot be renewed and is lapsed.
- Events: `PolicyPurchased`, `PolicyRenewed`, `PolicyLapsed`.
- The policy does not adjudicate claims. It is a reference service that demonstrates a real recurring obligation with a real stablecoin payment and a real coverage state.

The demo deploys a short term and grace period, clearly labeled. The production configuration is 30 days and a 7-day grace period.

## 6. Database schema

Use Drizzle ORM with Postgres. All timestamps are UTC.

### `targets`

| Column | Type | Notes |
|---|---|---|
| `id` | text primary key | Chain ID, vault address, target ID |
| `chain_id` | integer | 11155111 |
| `vault_address` | text | Lowercase hex |
| `target_id` | numeric | On-chain uint256 |
| `owner` | text | Lowercase hex |
| `guardian` | text nullable | Lowercase hex |
| `adapter` | text | Lowercase hex |
| `target_key` | text | Bytes32 hex |
| `kind` | text | `ens` or `policy` |
| `label` | text | Human label |
| `asset` | text | `eth` or token address |
| `expiry` | timestamptz | Live expiry |
| `renewal_window` | integer | Seconds |
| `renewal_duration` | integer | Seconds |
| `grace_period` | integer | Seconds |
| `max_cost` | numeric | Asset units |
| `balance` | numeric | Asset units |
| `status` | text | Derived lifecycle state |
| `active` | boolean | |
| `cancelled` | boolean | |
| `last_renewed_at` | timestamptz nullable | |
| `last_renewed_expiry` | timestamptz nullable | |
| `created_block` | bigint | |
| `updated_block` | bigint | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

Indexes: `(owner)`, `(status)`, `(expiry)`, `(chain_id, vault_address, target_id)` unique.

### `renewals`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid primary key | |
| `target_id` | text references targets | |
| `cycle_expiry` | timestamptz | Expiry that was being renewed |
| `status` | text | `requested`, `confirmed`, `failed` |
| `reason` | text nullable | Machine-readable failure |
| `amount` | numeric nullable | |
| `origin_tx_hash` | text nullable | |
| `origin_block` | bigint nullable | |
| `reactive_tx_hash` | text nullable | |
| `reactive_block` | bigint nullable | |
| `callback_tx_hash` | text nullable | |
| `callback_block` | bigint nullable | |
| `old_expiry` | timestamptz nullable | |
| `new_expiry` | timestamptz nullable | |
| `created_at` | timestamptz | |
| `confirmed_at` | timestamptz nullable | |

Indexes: `(target_id, created_at)`, `(status)`, `(callback_tx_hash)` unique nullable.

### `events`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid primary key | |
| `chain_id` | integer | |
| `tx_hash` | text | |
| `log_index` | integer | |
| `block_number` | bigint | |
| `block_timestamp` | timestamptz | |
| `contract_address` | text | |
| `event_name` | text | |
| `target_id` | text nullable | |
| `payload` | jsonb | Decoded fields plus raw topics |
| `created_at` | timestamptz | |

Unique index: `(chain_id, tx_hash, log_index)`. This is the idempotency key for the indexer.

### `indexer_state`

| Column | Type | Notes |
|---|---|---|
| `chain_id` | integer | |
| `contract_address` | text | |
| `last_block` | bigint | Last successfully committed block |
| `last_block_hash` | text | |
| `updated_at` | timestamptz | |

Primary key: `(chain_id, contract_address)`.

### `health_snapshots`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid primary key | |
| `target_id` | text references targets | |
| `captured_at` | timestamptz | |
| `status` | text | |
| `balance` | numeric | |
| `expiry` | timestamptz | |
| `reactive_reserve` | numeric nullable | |
| `callback_reserve` | numeric nullable | |
| `notes` | text nullable | |

Snapshots are optional for v1. They make the dashboard history useful.

## 7. API

All responses are JSON. All transaction hashes include `chainId` and `explorerUrl`.

### `GET /api/health`

Returns API status, database status, indexer lag per chain, and the deployment version.

### `GET /api/config`

Returns chain IDs, contract addresses, token addresses, explorer URLs, demo flags, and feature flags. No secrets.

### `GET /api/targets?owner=0x...`

Returns a list of targets for an owner with derived status, next check, grace deadline, and latest renewal.

### `GET /api/targets/:id`

Returns the target, its rule, balances, derived health, latest renewal, and a paginated event timeline.

### `GET /api/targets/:id/evidence`

Returns a normalized timeline with origin, reactive, and callback transactions. Each step includes chain ID, tx hash, block number, timestamp, and explorer URL.

### `GET /api/renewals?status=...`

Returns renewal attempts for the evidence page and operations.

### `GET /api/evidence`

Returns the curated demo evidence set used by the landing page and judges.

### `POST /api/indexer/run`

Protected by `CRON_SECRET`. Runs one bounded indexing pass and returns the processed ranges. Vercel Cron or a local loop can call it.

### `POST /api/targets/:id/watch`

Optional P1. Registers an email or Telegram watch. Not required for v1.

## 8. Indexer

The indexer is a read-only service.

Algorithm:

1. Load `indexer_state` for each chain and contract.
2. Start at `last_block + 1`, or the configured deployment block.
3. Fetch logs in chunks of 2,000 blocks. Use `getLogs` with the contract address and topic filters.
4. Decode logs with viem. Ignore unknown events but store a raw fallback row for debugging.
5. Upsert events using `(chain_id, tx_hash, log_index)`.
6. Upsert target and renewal projections in the same transaction.
7. Update `indexer_state` only after the transaction commits.
8. On RPC failure, retry with exponential backoff and leave the cursor unchanged.
9. On a reorg, detect a block hash mismatch and rewind to the last common block. Sepolia and Lasna are final enough for the hackathon, but the code must not assume it.

The indexer must never invent a renewal. It records what the chain emitted.

## 9. Evidence model

A renewal is verified when:

- The origin transaction exists on Sepolia.
- The reactive transaction exists on Lasna.
- The callback transaction exists on Sepolia.
- The target contract's live expiry equals the new expiry in the database.
- The amount matches the target's quote and the vault balance change.

The evidence API returns a chain of records, not a single status field. The app can show a checkmark only when every link is present.

## 10. Security requirements

### 10.1 Contract security

- Callback authentication checks both the proxy and the reactive sender.
- The vault never makes arbitrary calls. It calls only the target's bound adapter.
- The adapter is allowlisted at deployment.
- The target owner is checked before renewal.
- The maximum cost is enforced.
- The balance is tracked per target.
- Reentrancy guard on all state-changing external calls.
- SafeERC20 for token transfers.
- No upgradeable proxies in v1.
- No admin function can move user funds.
- `setVault` and adapter wiring are one-time.
- Pause and cancel reject in-flight callbacks.
- The target's expiry is read from the target, not trusted from the reactive contract.

### 10.2 Backend security

- No private keys in the backend.
- The indexer is read-only.
- API input validation with Zod.
- Rate limiting on public endpoints.
- CORS restricted to the app origin.
- No secrets in client bundles.
- SQL access through Drizzle parameterized queries.
- Cron endpoint protected by a secret.
- Logs do not contain secrets.

### 10.3 Operational security

- The deployer key is stored in `.keys/deployer.key` locally and never committed.
- The deployer key is a testnet-only key.
- The Vercel and Neon credentials are managed outside the repository.
- The repository is public and contains no secrets.

## 11. Testing

### 11.1 Contract tests

- Unit tests for target creation, deposits, withdrawals, pause, resume, cancel, update, and guardian permissions.
- Unit tests for quote and renewal success for both adapters.
- Unit tests for insufficient balance, cost above cap, paused, cancelled, expired, ownership changed, and duplicate renewal.
- Integration test with a mock system contract that delivers logs and callbacks.
- Integration test for the reactive state machine: added, due, requested, renewed, failed, retry, paused, cancelled.
- Fuzz tests for renewal amounts, windows, durations, and grace periods.
- Fork test against Sepolia ENS and policy contracts if an RPC is available.
- Invariant: a target can never spend more than its balance, and a renewal can never move the expiry backward.

### 11.2 Backend tests

- Schema migration test.
- Event decoding tests for every ABI event.
- Indexer idempotency test with overlapping ranges.
- API contract tests for each endpoint.
- Evidence assembly test with a failed and a successful renewal.
- Health and status derivation tests.

### 11.3 End-to-end tests

- Add an ENS target, fund it, and renew.
- Add a policy target, fund it, and renew.
- Force a low balance, observe at_risk, top up, and recover.
- Pause, attempt a callback, and verify rejection.
- Cancel, withdraw, and verify no further renewal.
- Verify every transaction hash through the explorer and RPC.

## 12. Deployment

### 12.1 Order

1. Verify network addresses.
2. Deploy `SolynReactive` on Lasna with the Sepolia chain ID and cron topic.
3. Deploy `EthReserve` on Sepolia.
4. Deploy `SolynENSv2Adapter` and `CarePolicy` on Sepolia.
5. Deploy `SolynVault` on Sepolia with the callback proxy, reactive address, USDC address, `EthReserve`, and adapter allowlist.
6. Call `EthReserve.setVault(vault)` once.
7. Call `SolynReactive.setVault(vault)` once.
8. Fund the reactive contract with lREACT.
9. Deposit callback fees into the vault through the callback proxy.
10. Register the ENS demo name and purchase the demo policy.
11. Add targets and fund them.
12. Run the live loops and collect evidence.

### 12.2 Environment variables

| Name | Scope | Notes |
|---|---|---|
| `SEPOLIA_RPC_URL` | contracts, indexer | Required |
| `LASNA_RPC_URL` | contracts, indexer | Defaults to the public endpoint |
| `DEPLOYER_PRIVATE_KEY` | deployment only | Never commit |
| `DATABASE_URL` | backend | Neon pooled connection |
| `DATABASE_URL_UNPOOLED` | migrations | Neon direct connection |
| `CRON_SECRET` | backend | Protects the indexer route |
| `NEXT_PUBLIC_APP_URL` | frontend | Later |
| `NEXT_PUBLIC_SEPOLIA_RPC_URL` | frontend | Later, public RPC only |
| `NEXT_PUBLIC_LASNA_RPC_URL` | frontend | Later, public RPC only |
| `NEXT_PUBLIC_VAULT_ADDRESS` | frontend | Later |
| `ENS_V2_ADAPTER_ADDRESS` | backend, frontend | Later |
| `ENS_V2_REGISTRAR_ADDRESS` | backend, frontend | Later |
| `ENS_V2_REGISTRY_ADDRESS` | backend, frontend | Later |
| `ENS_PAYMENT_TOKEN_ADDRESS` | backend, frontend | Later |
| `NEXT_PUBLIC_REACTIVE_ADDRESS` | frontend | Later |

### 12.3 Vercel and Neon

- Create a Neon project named `solyn`.
- Use separate `main` and `test` branches.
- Store the pooled connection string in Vercel as `DATABASE_URL`.
- Store the direct connection string in Vercel as `DATABASE_URL_UNPOOLED`.
- Run migrations in a controlled job, not at request time.
- Deploy the app to Vercel under the `solyn` project.
- Run the indexer from cron on the VPS every five minutes. The cron entry and wrapper live in `scripts/indexer-cron.sh`.

## 13. Observability

- `/api/health` returns indexer lag, last successful run, and database latency.
- Each indexer run logs chain, range, event count, and duration.
- Contract events are the audit log.
- The app shows the last indexed block and the chain head for transparency.
- Alerts are P1.

## 14. Performance

- Indexer chunk size: 2,000 blocks.
- API target detail: one database query for the target, one for the latest renewal, one paginated query for events.
- Cache `/api/config` and `/api/evidence` for 60 seconds.
- Do not cache target state longer than 15 seconds.
- Contract reads are batched with multicall where possible.

## 15. Error codes

| Code | Meaning |
|---|---|
| `not_authorized` | Caller is not the proxy or the reactive contract. |
| `target_not_found` | Target ID does not exist. |
| `target_inactive` | Target is paused, cancelled, or lapsed. |
| `not_due` | Target is outside its renewal window. |
| `insufficient_balance` | Target balance is below the quote. |
| `cost_above_cap` | Quote exceeds the target's maximum cost. |
| `ownership_changed` | Configured owner no longer owns the target. |
| `quote_failed` | Adapter could not produce a quote. |
| `renewal_reverted` | Adapter or target reverted. |
| `stale_callback` | Callback arrived after the grace deadline or after cancellation. |
| `already_renewed` | This expiry cycle already has a successful renewal. |

## 16. Open questions

1. Confirm the Next.js, Drizzle, Neon, and viem stack before implementation.
2. Confirm whether the demo should use Cron10 or Cron100 for the live loop.
3. Confirm the ENS demo name and the policy demo term and grace period.
4. Confirm whether Vercel Cron supports the required frequency on the current plan. If not, use a local indexer for the demo and document the deployment path.
5. Confirm the public app URL and repository name before the final submission.

## 17. Definition of done

- Contracts compile and pass all tests.
- The backend passes typecheck, lint, tests, and production build.
- The indexer has no gaps and is idempotent.
- The API returns the same state as the chain for every demo target.
- At least three ENS loops and three policy loops are confirmed.
- A failure and recovery loop is confirmed.
- The evidence page links every transaction.
- The README, architecture, verification guide, and video are complete.
- The repository is public and has no secrets.
