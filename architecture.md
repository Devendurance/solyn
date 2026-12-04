# Solyn Architecture

Version: 0.1  
Status: implementation baseline  
Date: 2026-12-04

## 1. Overview

Solyn is a renewal safety net. It holds a funded balance for a renewable on-chain target, watches the target's expiry, and renews it before the grace period ends. The target remains owned by the user. Solyn only pays the renewal.

The system has three execution layers and one read layer.

```
User and app
    |
    | add target, fund, pause, cancel
    v
Ethereum Sepolia
    SolynVault -----> SolynENSv2Adapter -----> ENSv2 registrar
         |                |
         |                +-------------> ENSv2 registry
         |
         +----------> CarePolicy (USDC premium)

         ^
         | callback
    Reactive Lasna
         SolynReactive
         - subscriptions
         - cron
         - retry state machine

    Off-chain read layer
         Indexer -> Neon Postgres -> API -> app
```

The vault is the final authority. The reactive contract schedules work. The indexer observes and explains. No off-chain service can move funds or trigger a renewal.

## 2. Chain responsibilities

### 2.1 Ethereum Sepolia

Sepolia holds the assets and the final state.

- ENS registry, base registrar, and controller.
- The reference coverage policy.
- Test USDC for policy premiums.
- The Solyn vault and adapters.
- The callback proxy that delivers messages from Reactive.

Sepolia is the origin and destination chain in the same loop. A target event or a cron tick reaches Reactive Lasna, then a callback returns to Sepolia.

### 2.2 Reactive Lasna

Lasna holds the automation state.

- One reactive contract for all targets.
- Subscriptions to vault lifecycle events.
- A cron subscription for time-based checks.
- Per-target renewal window, retry, and pending state.
- Callback requests to the vault.

Lasna does not hold user funds and does not decide the final renewal amount. The vault re-checks everything at execution time.

### 2.3 Off-chain read layer

The read layer serves the app and the judges.

- Indexer reads logs from Sepolia and Lasna.
- Postgres stores normalized events, targets, renewals, and indexer cursors.
- API serves target state, health, and evidence.
- The app reads the API and can also read the chain directly for live values.

The read layer is optional for execution. If it goes offline, the vault and Reactive contract continue to work. The app can fall back to direct RPC reads.

## 3. Contract map

| Contract | Chain | Responsibility |
|---|---|---|
| `SolynVault` | Sepolia | Tracks per-target balances, stores rules, authenticates callbacks, verifies live state, executes renewals through adapters, emits canonical events. |
| `EthReserve` | Sepolia | Holds ETH renewal funds separately from the vault's callback fee balance. Only the wired vault can deposit or withdraw. |
| `SolynReactive` | Lasna | Subscribes to vault events and cron, tracks per-target renewal state, requests checks, schedules retries, stops on pause or cancel. |
| `SolynENSv2Adapter` | Sepolia | Reads the ENSv2 registry token expiry and owner, quotes the registrar price, renews the name, returns the new expiry. |
| `ENSAdapter` | Sepolia | Legacy ENSv1 adapter. Kept for v1 names where the v1 controller is authorized. |
| `CarePolicy` | Sepolia | Reference renewable coverage policy with a USDC premium, coverage period, grace period, and renewal function. |
| `IRenewable` | Sepolia | Shared interface for ENS and policy adapters. |
| `MockSystem` | Test | Simulates Reactive system subscriptions and callback delivery for Foundry tests. |
| `MockERC20` | Test | Test USDC for unit tests. |
| `MockRenewable` | Test | Simulates a renewable target with controllable expiry and failures. |

## 4. Target model

A target is the unit of automation.

```
Target
  owner              the wallet that controls the rule
  guardian           optional wallet that can deposit and pause
  adapter            allowlisted contract that knows how to renew
  targetKey          ENSv2 registry token ID or policy ID
  asset              ETH or USDC
  expiry             live expiry from the target
  renewalWindow      how early to renew
  renewalDuration    how much time to add
  minRenewalInterval the shortest gap between two successful renewals
  gracePeriod        how long after expiry a renewal is still possible
  maxCost            the most the vault may pay in one renewal
  balance            the target's reserved renewal funds
  data               adapter-specific parameters
  active             scheduling enabled
  cancelled          permanent stop
```

A target is bound to one adapter, one asset, one renewal function, and one maximum cost. Changing the destination is not possible after creation. The owner can change the renewal window, duration, minimum renewal interval, grace period, and maximum cost.

## 5. Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Active: addTarget
    Active --> Due: now >= expiry - window
    Due --> Renewing: callback requested
    Renewing --> Renewed: vault confirms new expiry
    Renewed --> Active: next cycle scheduled
    Due --> AtRisk: balance below quote
    Due --> AtRisk: quote above maxCost
    AtRisk --> Grace: expiry passes
    AtRisk --> Renewing: top up and retry
    Grace --> Retrying: callback requested
    Retrying --> Recovered: renewal succeeds
    Recovered --> Active: next cycle scheduled
    Retrying --> Lapsed: grace deadline passes
    Active --> Paused: owner or guardian pauses
    Paused --> Active: owner resumes
    Active --> Cancelled: owner cancels
    Paused --> Cancelled: owner cancels
    Active --> OwnershipChanged: owner no longer owns target
    Grace --> Lapsed: no successful renewal
    Cancelled --> [*]
    Lapsed --> [*]
    OwnershipChanged --> [*]
```

The app derives the same states from on-chain events and live reads. If the database disagrees with the chain, the chain wins.

## 6. Renewal success flow

```mermaid
sequenceDiagram
    participant U as User
    participant V as SolynVault (Sepolia)
    participant A as Adapter / Target (Sepolia)
    participant R as SolynReactive (Lasna)
    participant P as Callback Proxy (Sepolia)
    participant I as Indexer

    U->>V: addTarget + deposit
    V-->>R: TargetAdded
    R->>R: schedule nextCheck = expiry - window
    Note over R: Cron tick when due
    R->>P: requestCallback(checkAndRenew(targetId))
    P->>V: checkAndRenew(targetId)
    V->>A: expiryOf, ownerOf, quote
    A-->>V: live expiry, owner, cost
    V->>A: renew(targetKey, duration)
    A-->>V: new expiry
    V-->>R: Renewed(targetId, newExpiry, cost)
    V-->>I: Renewed event
    R->>R: schedule next cycle
    I->>I: project target and evidence
```

The vault reads the live expiry and owner before it pays. The reactive contract's stored expiry is only a scheduling hint. This protects against external renewals, ownership changes, and stale data.

## 7. Failure and recovery flow

```mermaid
sequenceDiagram
    participant V as SolynVault
    participant R as SolynReactive
    participant U as User / Guardian
    participant P as Callback Proxy
    participant A as Adapter / Target

    R->>P: checkAndRenew(targetId)
    P->>V: checkAndRenew(targetId)
    V->>A: quote
    A-->>V: cost
    V-->>R: RenewalFailed(insufficient_balance)
    R->>R: failureCount++, nextRetryAt = now + backoff
    R-->>U: app shows at_risk / retrying
    U->>V: deposit(targetId, amount)
    Note over R: retry time arrives
    R->>P: checkAndRenew(targetId)
    P->>V: checkAndRenew(targetId)
    V->>A: renew
    A-->>V: new expiry
    V-->>R: Renewed(targetId, newExpiry, cost)
    R->>R: failureCount = 0, schedule next cycle
```

The retry delay is bounded by the grace deadline. If the deadline passes, the target is marked lapsed and the reactive contract stops scheduling it.

## 8. Pause, cancel, and withdraw

```mermaid
sequenceDiagram
    participant U as Owner
    participant V as SolynVault
    participant R as SolynReactive
    participant P as Callback Proxy

    U->>V: pause(targetId)
    V-->>R: TargetPaused
    R->>R: active = false, pending = false
    P->>V: checkAndRenew(targetId)
    V-->>P: revert target_inactive
    U->>V: withdraw(targetId, amount)
    V-->>U: transfer balance
    U->>V: cancel(targetId)
    V-->>R: TargetCancelled
    R->>R: cancelled = true, active = false
```

A pause or cancel must take effect before an in-flight callback. The vault checks the target state at the start of `checkAndRenew`, so a callback that arrives after the transaction is rejected.

## 9. ENS integration

### 9.1 Target setup

1. The app resolves the ENSv2 name owner and expiry from the `ETHRegistry` on Sepolia.
2. The user must be the owner.
3. The app reads the registry token ID with `findTokenId(label)` and ABI-encodes the label as `data`.
4. The vault stores the token ID, the label data, the renewal window, the duration, the minimum renewal interval, the grace period, and the maximum cost.
5. The user deposits the ENS test USDC payment token.

### 9.2 Renewal

1. The reactive contract requests `checkAndRenew`.
2. The vault calls `SolynENSv2Adapter.expiryOf(tokenId)` and `ownerOf(tokenId)`.
3. The vault calls `SolynENSv2Adapter.quote(tokenId, duration, data)`.
4. The adapter verifies `ETHRegistry.findTokenId(label) == tokenId` and quotes `ETHRegistrar.getRenewPrice(label, duration, paymentToken)`.
5. The vault checks the cost against `maxCost` and the balance.
6. The vault approves the ENS test USDC and calls `SolynENSv2Adapter.renew(tokenId, duration, data)`.
7. The adapter approves the registrar and calls `ETHRegistrar.renew(RenewData, paymentToken)`.
8. The vault reads the new expiry from the `ETHRegistry` and stores it.

The `ETHRegistry` owner remains the user. Solyn never receives the name NFT. If the user transfers the name, the vault stops on the next check because the owner no longer matches.

ENSv2 enforces a minimum renewal duration of 28 days and a 28-day grace period. The live demo uses a compressed window that triggers one real renewal after setup and a minimum renewal interval that prevents repeated renewals. The app labels this configuration. The full countdown, grace, and retry logic is tested with a mock clock.

The legacy `ENSAdapter` remains for ENSv1 names. On Sepolia the v1 controller is not authorized after the ENSv2 migration, so it is not wired to the live vault.

## 10. Policy integration

### 10.1 Target setup

1. The user purchases a policy with test USDC.
2. The policy stores the owner, premium, coverage period, coverage amount, and grace period.
3. The app adds the policy ID as a target with USDC as the asset.
4. The user deposits USDC into the vault.

### 10.2 Renewal

1. The reactive contract requests `checkAndRenew`.
2. The vault calls the policy's `expiryOf`, `ownerOf`, and `quote`.
3. The vault approves the premium and calls `CarePolicy.renew`.
4. The policy pulls the premium, extends coverage, and emits `PolicyRenewed`.
5. The vault reads the new expiry and emits `Renewed`.

The demo policy uses a short term and grace period to make the lifecycle observable in minutes. The app and docs label the compressed parameters.

## 11. Reactive state machine

```mermaid
stateDiagram-v2
    [*] --> Idle: TargetAdded
    Idle --> Waiting: nextCheck = expiry - window
    Waiting --> Requesting: cron and due
    Requesting --> Confirming: callback sent
    Confirming --> Waiting: Renewed
    Confirming --> Retry: RenewalFailed
    Confirming --> Waiting: NotDue
    Retry --> Requesting: retry time
    Waiting --> Paused: TargetPaused
    Paused --> Waiting: TargetResumed
    Waiting --> Stopped: TargetCancelled
    Waiting --> Stopped: Lapsed
    Waiting --> Stopped: OwnershipChanged
    Stopped --> [*]
```

The reactive contract stores only scheduling state. It does not store balances or decide the renewal amount. The vault owns those decisions.

## 12. Backend and indexer

### 12.1 Indexer

The indexer reads events from:

- `SolynVault` on Sepolia.
- `SolynReactive` on Lasna.
- `CarePolicy` on Sepolia.
- The ENS controller on Sepolia, for external renewals.

It stores raw events with a unique key of chain ID, transaction hash, and log index. It projects targets and renewals in the same database transaction. It advances the cursor only after the commit.

### 12.2 API

The API reads from Postgres and optionally hydrates live values from the chain.

- Target list and detail.
- Renewal history.
- Evidence timeline.
- Health and indexer status.
- Config and explorer links.

The API never signs a transaction and never triggers a renewal.

### 12.3 Database

The schema is defined in the TRD. The main tables are `targets`, `renewals`, `events`, `indexer_state`, and `health_snapshots`.

## 13. Trust boundaries

| Boundary | Trust assumption | Mitigation |
|---|---|---|
| User to vault | The user owns the target and funds the renewal. | The vault checks the target owner before renewal. |
| Vault to adapter | The adapter is allowlisted and bound at target creation. | No arbitrary calls. One adapter per target. |
| Adapter to target | The target implements `IRenewable` correctly. | Allowlist and integration tests. |
| Reactive to vault | The callback is authentic. | Check the proxy and the injected reactive sender. |
| Reactive to target | The target may change or fail. | The vault reads live state and re-checks before payment. |
| Indexer to chain | The RPC may be stale or rate-limited. | Chunked reads, cursor, block hash checks, chain-first UI. |
| App to API | The API may be stale. | Live chain reads for critical values. |
| Deployer to protocol | The deployer wires the vault once. | No fund-moving admin powers. |

## 14. Threat model

### 14.1 Unauthorized callback

An attacker calls `checkAndRenew` directly. The vault checks `msg.sender == callbackProxy` and the injected sender equals the configured reactive contract. The call reverts.

### 14.2 Fake reactive contract

An attacker deploys a contract that requests a callback through the real proxy. The vault checks the injected sender against the one configured at deployment. The call reverts.

### 14.3 Arbitrary target

An attacker tries to make the vault call an arbitrary contract. The target's adapter is fixed at creation and allowlisted at deployment. The vault never accepts a new target address during renewal.

### 14.4 Cost manipulation

The target's quote changes. The vault checks the live quote against the user's maximum cost. If the cost is too high, the renewal fails safely.

### 14.5 Duplicate renewal

A callback is delivered twice. The vault checks the live expiry and the last renewed expiry. If the target is already renewed for the cycle, it emits `NotDue` or `AlreadyRenewed` and does not pay.

### 14.6 Ownership change

The user sells or transfers the ENS name. The vault checks the live owner. If it no longer matches, the target stops.

### 14.7 Stale state

The reactive contract's expiry is stale because the user renewed manually. The vault reads the live expiry and emits `NotDue` or `TargetSynced`. The reactive contract updates its state.

### 14.8 Funding failure

The target balance, callback reserve, or reactive reserve is empty. The app shows the exact deficit. The user can top up. The automation resumes on the next retry or cron tick.

### 14.9 Reentrancy

The vault uses a reentrancy guard and checks-effects-interactions. The adapter call is the only external value transfer. The balance and expiry are updated after the call succeeds.

## 15. Why Reactive is essential

A backend cron could trigger a renewal, but that adds a server, a hot key, and an operational dependency. Solyn's promise is that the renewal happens while the user is unavailable. Reactive provides the execution layer without a server.

The reactive contract does real work:

- It holds the per-target schedule.
- It selects due targets on each cron tick.
- It requests the check.
- It receives the result.
- It schedules retries inside the grace period.
- It stops on pause, cancel, lapse, or ownership change.

Remove the reactive contract and nothing wakes the vault. The vault would be a passive contract waiting for a manual transaction.

## 16. Deployment topology

```mermaid
flowchart LR
    subgraph Sepolia
        ENS[ENS contracts]
        POLICY[CarePolicy]
        USDC[Test USDC]
        VAULT[SolynVault]
        RESERVE[EthReserve]
        ADAPTER[SolynENSv2Adapter]
        PROXY[Callback Proxy]
    end
    subgraph Lasna
        REACT[SolynReactive]
        SYSTEM[System Contract]
    end
    subgraph Offchain
        INDEXER[Indexer]
        DB[(Neon Postgres)]
        API[Next.js API]
        APP[App]
    end
    VAULT --> ADAPTER --> ENS
    VAULT --> POLICY
    VAULT --> USDC
    VAULT --> RESERVE
    REACT --> SYSTEM
    SYSTEM --> PROXY --> VAULT
    VAULT -- events --> INDEXER
    REACT -- events --> INDEXER
    INDEXER --> DB --> API --> APP
    APP -- reads --> VAULT
    APP -- reads --> REACT
```

## 17. Known limits

- The reference policy is a project-created service. ENS is the real external integration.
- The ENS demo uses a compressed window because of the 28-day minimum renewal.
- The cron scans a bounded number of targets per tick. Large deployments need pagination or multiple reactive contracts.
- The indexer depends on RPC availability. The app can fall back to direct reads.
- The contracts are unaudited and hold testnet funds only.
- The policy does not adjudicate claims. It demonstrates a recurring coverage obligation.
- Notifications are P1.
