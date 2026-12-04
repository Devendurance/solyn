# Solyn Product Requirements Document

Version: 0.1  
Status: locked for build  
Date: 2026-12-04  
Track: Reactive Omni Buildathon, Set It and Forget It  
Network: Ethereum Sepolia and Reactive Lasna, testnet only

## 1. Product summary

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

A user adds a renewable target, such as an ENS name or an on-chain coverage policy. They fund a vault with the renewal asset and set a renewal window, duration, minimum renewal interval, grace period, and maximum cost. A Reactive contract on Lasna owns the schedule and the retry state machine. When the target enters its renewal window, Solyn requests a callback. The vault verifies the live expiry, pays the exact renewal cost, and records the new expiry. If the renewal fails, Solyn retries through the grace period and shows the user exactly what is wrong.

The launch product supports two target types:

1. ENSv2 names on Ethereum Sepolia through the current ETHRegistrar and ETHRegistry. This is the real external integration and the proof that Solyn can renew a live on-chain asset.
2. A reference on-chain coverage policy on Ethereum Sepolia. This is a real renewable service with a USDC premium, a coverage period, and a grace period. It carries the high-stakes story and gives the demo a short, observable renewal cycle.

The same vault and reactive engine support any future target that implements the `IRenewable` interface.

## 2. Why this product exists

Renewals fail silently. A person can pay the same bill for years, then miss one cycle because of a hospital stay, a move, a card change, or a busy week. The consequence arrives later, when the coverage, name, or access is gone.

Three documented cases define the problem.

### 2.1 Hayden Adams and hayden.eth

Uniswap founder Hayden Adams lost control of `hayden.eth` after a renewal lapse. The name went to public auction. He bought it back for 12.65 ETH, roughly $29,000 at the time.

Sources:

- Phemex, "Uniswap Founder Reacquires ENS Domain for 12.65 ETH": https://phemex.com/news/article/uniswap-founder-reacquires-ens-domain-for-1265-eth-76908
- Bit.Fan, "Uniswap Founder Buys Back hayden.eth for 12.65 ETH After Renewal Lapse": https://bit.fan/en/news/list/uniswap-founder-buys-back-hayden-eth-for-12-65-eth-after-renewal-lapse-b16e1c1f-keyName-bedf9019
- Etherworld, "Uniswap Founder Pays $29K to Reclaim ENS": https://etherworld.co/uniswap-founder-pays-29k-to-reclaim-ens

The ENS documentation confirms the mechanics. A `.eth` name has an expiry, a grace period, and a public release process. Anyone can renew a name. Renewal does not change ownership.

Sources:

- ENS expiry and grace period: https://support.ens.domains/en/articles/15180020-expiry-grace-period
- ENS renewals: https://support.ens.domains/en/articles/7900608-renewals
- ENS renewal guide: https://support.ens.domains/en/articles/7890744-extend-renew-a-eth-name

### 2.2 A retiree loses 24 years of long-term care coverage

A retiree bought long-term care insurance at 56 and paid every premium for 24 years. At 80, a hospital stay disrupted his mail and bill-paying routine. Two monthly premiums went unpaid. The insurer cancelled the policy.

Source:

- 24/7 Wall St., "He Missed Two Premium Payments During a Hospital Stay at 80, and the Insurer Cancelled 24 Years of Coverage": https://247wallst.com/personal-finance/2026/10/02/he-missed-two-premium-payments-during-a-hospital-stay-at-80-and-the-insurer-cancelled-24-years-of-coverage-a-form-he-never-filled-out-would-have-stopped-it

### 2.3 A North Carolina family loses coverage after one missed payment

A North Carolina man paid health insurance for 12 years. He believed he had enrolled in automatic payments. One payment was missed, and the family lost coverage. A medical treatment costing $15,000 to $20,000 was postponed.

Source:

- Times of India, "A North Carolina man paid health insurance for 12 years, missed one payment and lost family coverage": https://timesofindia.indiatimes.com/world/us/a-north-carolina-man-paid-health-insurance-for-12-years-missed-one-payment-and-lost-family-coverage-he-then-canceled-a-15000-20000-transfusion/articleshow/134019534.cms

### 2.4 The shared failure

Each case has the same structure. A periodic obligation depended on a person noticing the date and acting. The person was unavailable, the reminder was missed, or the automatic payment did not work as believed. The service did not warn clearly before the consequence. The loss was discovered after the fact.

Solyn addresses this failure for on-chain commitments. It does not claim to pay traditional insurers or replace fiat autopay. It removes the manual dependency for targets that can be renewed on-chain, and it shows the state of every renewal before and after the action.

## 3. Target users

### 3.1 Primary user: the on-chain identity owner

A crypto-native individual or small team owns ENS names that represent their identity, brand, or receiving address. They may own one valuable name or a portfolio of names. They use the ENS app or a registrar, and they understand that names expire. They do not have a reliable process for renewing every name before expiry.

Job to be done: "Keep my names renewed without checking a calendar every month."

### 3.2 Primary user: the coverage holder

A person or family holds an on-chain coverage policy or membership with a recurring premium. The policy protects something they cannot easily replace. They want the coverage to continue even when they are traveling, ill, or unavailable.

Job to be done: "Keep my coverage active without depending on me remembering the renewal."

### 3.3 Secondary user: the guardian

A family member, assistant, or trusted operator helps the owner keep the renewal funded. They need to see the status, top up the vault, and pause the automation. They must not be able to withdraw funds or redirect a renewal.

Job to be done: "Help without taking control."

### 3.4 Later user: the on-chain service provider

An insurer, subscription service, or name registrar wants customers to keep their renewals active. They can implement the `IRenewable` interface or point users to an adapter. Solyn becomes a retention and reliability layer.

## 4. Product principles

1. The chain is the source of truth. The app shows what the contracts and the target service actually say.
2. The user keeps ownership. Solyn never takes custody of the ENS name or the policy. It holds only the renewal funds.
3. Every renewal is bounded. A target has one adapter, one asset, one renewal function, one duration, and one maximum cost.
4. Failure is a first-class state. A missed attempt is visible, retryable, and explained.
5. Recovery does not require the automation. The user can pause, cancel, withdraw, or pay manually at any time.
6. No server sits in the execution path. Reactive owns the schedule and the retry state machine.
7. Testnet is labeled as testnet. Compressed demo parameters are labeled as demo parameters.
8. A judge can verify every claim from public chain data.

## 5. Scope

### 5.1 P0, required for submission

- Add an ENS target by name. Read the real owner and expiry on Sepolia. Reject names the user does not own.
- Add a coverage policy target. Purchase and renew the reference policy with test USDC.
- Configure renewal window, renewal duration, grace period, and maximum cost per target.
- Deposit and withdraw renewal funds per target. ENS test USDC for ENS names, Aave test USDC for the policy.
- Automated renewal through Reactive Lasna with a cron trigger and real destination callbacks.
- Idempotent renewal execution. A duplicate callback cannot pay twice for the same cycle.
- Grace-period retry with backoff after a failed renewal.
- Live status for each target: active, due, renewing, renewed, at risk, grace, retrying, recovered, lapsed, paused, cancelled, ownership changed.
- Funding health for the renewal balance, the callback fee reserve, and the Reactive execution reserve.
- Guardian role with top-up and pause permissions only.
- Evidence timeline for each target. Origin event, Reactive check, callback, renewal transaction, old expiry, new expiry, and timestamps.
- Pause, resume, cancel, and withdraw.
- A public API and indexer that serve the same state as the chain.
- A public repository, deployment records, tests, and verification docs.

### 5.2 P1, valuable if time allows

- ENS subnames and multiple names per user.
- A second real adapter for an on-chain subscription service.
- Email or Telegram notifications for due, failed, and recovered renewals.
- A shareable public status page for a target.
- ENS name portfolio import.
- Mainnet deployment after audit and user approval.

### 5.3 Out of scope for this submission

- Fiat payments to traditional insurers.
- Custody of ENS names or policies.
- Claims adjudication for the coverage policy.
- A generic arbitrary-call automation builder.
- Leverage, trading, or liquidation protection.
- Mainnet funds.
- Mobile apps.

## 6. User journeys

### 6.1 Add an ENS name

1. Connect a wallet on Ethereum Sepolia.
2. Enter an ENSv2 name.
3. Solyn reads the registry token, owner and expiry from the ENSv2 ETHRegistry.
4. Solyn rejects the name if the connected wallet is not the owner.
5. The user sets the renewal window, duration, minimum renewal interval, and maximum cost.
6. The user deposits the ENS renewal asset, ENS test USDC, into the target vault.
7. The user reviews the renewal rule and confirms.
8. The target appears as active with the next check time and the grace deadline.
9. The user can add a guardian, pause, or withdraw at any time.

### 6.2 Add a coverage policy

1. Connect a wallet on Ethereum Sepolia.
2. Choose a coverage plan and purchase it with test USDC.
3. Solyn reads the policy expiry, premium, and grace period.
4. The user deposits USDC for future premiums.
5. The user sets the renewal window and maximum cost.
6. The target appears as active with the coverage state.
7. The user can add a guardian, pause, or withdraw at any time.

### 6.3 Normal renewal

1. The target enters its renewal window.
2. A Reactive cron tick selects the target and requests a callback.
3. The vault checks the live expiry, owner, quote, balance, and maximum cost.
4. The vault pays the renewal and records the new expiry.
5. The Reactive contract receives the confirmation and schedules the next check.
6. The app shows the new expiry and links every transaction.

### 6.4 Failed renewal and recovery

1. The target enters its renewal window.
2. The vault cannot pay because the balance is below the quote or the quote exceeds the maximum cost.
3. The vault emits a failure with a machine-readable reason.
4. The Reactive contract schedules a retry with backoff and exposes the next attempt time.
5. The app shows the target as at risk or in grace, with the exact shortfall and the deadline.
6. The user or guardian tops up the vault.
7. The next retry succeeds before the grace deadline.
8. The app shows the recovery with both the failed and successful transactions.

### 6.5 Cancellation

1. The user pauses or cancels the target.
2. The vault rejects any in-flight callback after the state change.
3. The user withdraws the remaining balance.
4. The reactive contract stops scheduling the target.
5. The app keeps the history and shows the final state.

## 7. Functional requirements

### 7.1 Targets

- FR-01: A target has an owner, guardian, adapter, target key, asset, expiry, renewal window, duration, minimum renewal interval, grace period, maximum cost, balance, and status.
- FR-02: Only the owner can add, update, pause, resume, cancel, or withdraw.
- FR-03: A guardian can deposit and pause. A guardian cannot withdraw, cancel, or change the renewal destination.
- FR-04: A target is bound to one allowlisted adapter. The adapter cannot be changed after creation.
- FR-05: The vault rejects a target whose adapter is not allowlisted.
- FR-06: The vault rejects a zero owner, zero adapter, zero duration, zero window, zero maximum cost, or a minimum renewal interval longer than the renewal duration.

### 7.2 ENS targets

- FR-10: The app resolves the ENSv2 registry token, owner and expiry from Sepolia.
- FR-11: The vault verifies the target owner matches the configured owner before renewal.
- FR-12: The vault renews through the ENS controller with the exact quoted cost.
- FR-13: The vault never takes ownership of the ENS name.
- FR-14: If the name is no longer owned by the user, the target enters ownership_changed and stops.
- FR-15: The renewal duration is at least the ENS minimum. The app explains the minimum.

### 7.3 Coverage targets

- FR-20: The reference policy supports purchase, renew, expiry, grace, and lapse.
- FR-21: The premium is paid in test USDC.
- FR-22: The policy can be renewed by anyone who pays the premium.
- FR-23: The vault verifies the policy owner and live expiry before renewal.
- FR-24: The policy emits events for purchase, renewal, and lapse.
- FR-25: The demo policy uses compressed term and grace values. The app labels them.

### 7.4 Renewal execution

- FR-30: A renewal can only be executed through the callback proxy and the authorized reactive contract.
- FR-31: The vault re-checks the live expiry and owner at execution time.
- FR-32: The vault re-checks the quote and maximum cost at execution time.
- FR-33: A target cannot be renewed twice for the same expiry cycle.
- FR-34: A successful renewal updates the stored expiry from the target, not from an off-chain estimate.
- FR-35: A failed renewal emits a reason and does not mark the target renewed.
- FR-36: The reactive contract schedules retries with bounded backoff until the grace deadline.
- FR-37: The reactive contract stops retrying after the target is paused, cancelled, lapsed, or ownership changed.
- FR-38: A stale callback cannot renew after the grace deadline or after cancellation.

### 7.5 Funding and health

- FR-40: The app shows the renewal balance per target.
- FR-41: The app shows the estimated number of renewals the balance can cover.
- FR-42: The app shows the callback fee reserve and the Reactive execution reserve.
- FR-43: The app shows whether the Reactive contract is in debt or inactive.
- FR-44: A low balance produces an at_risk state before the renewal is due.
- FR-45: Any user can top up the Reactive reserve and the callback reserve without changing the target.
- FR-46: The app distinguishes an estimate from a confirmed chain value.

### 7.6 Evidence

- FR-50: Every target has a timeline of events.
- FR-51: Each renewal record includes the origin transaction, reactive transaction, callback transaction, old expiry, new expiry, amount, and timestamps.
- FR-52: The evidence page links to the correct explorer for each chain.
- FR-53: The API returns the same transaction hashes that the chain returns.
- FR-54: The app never shows a transaction hash that cannot be verified.
- FR-55: The app shows failed attempts with their reason and transaction hash.

### 7.7 Control

- FR-60: Pause stops new renewals and rejects in-flight callbacks.
- FR-61: Resume restores scheduling from the live expiry.
- FR-62: Cancel is permanent. The target cannot be resumed.
- FR-63: Withdraw returns the target balance to the owner.
- FR-64: The owner can update the renewal window, duration, minimum renewal interval, grace period, and maximum cost.
- FR-65: The owner can change the guardian.
- FR-66: The owner can pay manually outside Solyn at any time.

## 8. Lifecycle states

| State | Meaning |
|---|---|
| `draft` | The target is being configured and is not on-chain. |
| `active` | The target is funded and waiting for its renewal window. |
| `due` | The target is inside its renewal window and a check is pending. |
| `renewing` | A callback has been requested and the result is not confirmed. |
| `renewed` | The target's expiry moved forward and the result is verified on-chain. |
| `at_risk` | The balance or fee reserve is too low for the next renewal. |
| `grace` | The target is expired but still within the target's grace period. |
| `retrying` | A renewal attempt failed and another attempt is scheduled. |
| `recovered` | A renewal succeeded after one or more failures in the same cycle. |
| `lapsed` | The grace period ended without a renewal. |
| `paused` | The owner or guardian stopped new attempts. |
| `cancelled` | The owner permanently stopped the target. |
| `ownership_changed` | The user no longer owns the target. |
| `unsupported` | The target or adapter is not supported. |

The on-chain state and the derived UI state must agree. If they disagree, the chain wins.

## 9. Acceptance criteria

### AC-01 Normal ENS renewal

Given an owned ENSv2 name inside its renewal window, a funded target, a funded callback reserve, and an active Reactive contract, when the cron tick fires, then a real callback renews the name through the ETHRegistrar, the ETHRegistry expiry increases, the vault stores the new expiry, and the evidence timeline links the ENS transaction, the Reactive transaction, and the callback transaction.

### AC-02 Normal policy renewal

Given an active coverage policy inside its renewal window and a funded USDC balance, when the cron tick fires, then the policy premium is paid, the coverage expiry increases, and the evidence timeline shows the payment and the new coverage date.

### AC-03 Duplicate protection

Given a successful renewal for a cycle, when the same callback is delivered again, then the vault does not pay a second time and emits a not_due or already_renewed result.

### AC-04 Invalid caller

Given a direct call from an address that is not the callback proxy or not the authorized reactive contract, when the caller invokes the renewal method, then the transaction reverts and no funds move.

### AC-05 Insufficient renewal balance

Given a target with less than the quoted cost, when the check runs, then the vault emits renewal_failed with insufficient_balance, no payment occurs, and the target enters at_risk or grace.

### AC-06 Insufficient callback reserve

Given a vault with debt at the callback proxy, when a renewal is requested, then the callback does not execute, the app shows the debt, and a top-up restores delivery.

### AC-07 Insufficient Reactive reserve

Given a reactive contract with debt, when the cron tick occurs, then the system does not call react, the app shows the inactive state, and a deposit restores execution.

### AC-08 Cost above cap

Given a quote above the target's maximum cost, when the check runs, then the vault refuses the renewal, emits cost_above_cap, and the user can raise the cap or cancel.

### AC-09 Paused target

Given a paused target, when a callback arrives, then the vault rejects the renewal and no funds move.

### AC-10 Cancelled target

Given a cancelled target, when a callback arrives, then the vault rejects the renewal and the owner can withdraw the remaining balance.

### AC-11 Ownership changed

Given an ENS name that is no longer owned by the configured owner, when the check runs, then the vault emits ownership_changed and stops scheduling.

### AC-12 Grace recovery

Given a failed renewal inside the grace period, when the owner tops up and the next retry runs, then the renewal succeeds and the evidence shows the failed attempt and the successful recovery.

### AC-13 Lapse

Given a target whose grace period has ended without a successful renewal, when the next check runs, then the target is marked lapsed and the app shows the loss and the remaining recovery options.

### AC-14 Evidence integrity

Given any renewal row in the API, when a judge opens the linked transactions, then the origin, reactive, and callback transactions exist on the stated chains and the final expiry matches the target contract.

## 10. Non-functional requirements

- The app must read at least one live chain value per target on every detail view.
- The indexer must catch up within five minutes of a new block under normal RPC conditions.
- The API must return a target detail in under one second at the 95th percentile with the hackathon data volume.
- The indexer must be idempotent across restarts and overlapping runs.
- The contracts must compile with Solidity 0.8.29 and pass Foundry tests.
- The backend must pass TypeScript strict typecheck, lint, and production build.
- The app must be usable on a 375px wide viewport.
- Every transaction hash must be copyable and linked to the correct explorer.
- Every testnet value must be labeled.
- No secret values in the repository or client bundle.

## 11. Success metrics

- At least three complete ENS renewal loops on Sepolia and Lasna.
- At least three complete policy renewal loops on Sepolia and Lasna.
- At least one failed renewal followed by a successful recovery.
- At least one duplicate or invalid callback rejected on-chain.
- Median full-loop latency reported with the measurement method.
- Zero fabricated hashes or balances.
- A judge can verify the full loop from the evidence page in under five minutes.

## 12. Risks and mitigations

| Risk | Mitigation |
|---|---|
| ENSv2 registrar or registry behavior changes | Verify against the current ENSv2 deployment before deploy. Keep the adapter isolated. Use the reference policy as a fallback live target. |
| ENS minimum renewal is 28 days | Use a compressed demo window with a minimum renewal interval. Label it. Test the full countdown logic with a mock clock. |
| Sepolia funding arrives late | Build and test contracts against local mocks. Deploy as soon as funds arrive. |
| Reactive callback fees or REACT run out | Show both reserves. Add top-up flows. Keep a buffer. |
| Indexer RPC rate limits | Use chunked log queries, a dedicated RPC if available, and a durable last-block cursor. The app also reads chain state directly. |
| Time | Backend first. Freeze scope at P0. The frontend waits for the design file. |
| Reference policy looks like a fixture | Document it as a real reference service. Keep ENS as the external integration. Show real payments and real state changes. |

## 13. Launch definition

Solyn is ready to submit when:

- The contracts are deployed on Sepolia and Lasna.
- At least three ENS renewals and three policy renewals are confirmed on-chain.
- A failure and recovery case is confirmed on-chain.
- The backend indexes the events and serves the evidence.
- The frontend shows the live state and the evidence timeline.
- The README, architecture, verification guide, and video are complete.
- Every claim in the submission links to a transaction, a test, or a command.
