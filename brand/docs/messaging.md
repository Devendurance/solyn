# Solyn — Brand Messaging

**Status:** working draft for the testnet pilot and Reactive Omni Buildathon submission.
**Date:** 2026-12-03
**Product status:** testnet only, unaudited, frontend paused.
**Source of truth:** the repository and public chain state.

---

## 1. What the product actually is

Solyn is a non-custodial renewal safety net for on-chain commitments that are expensive or impossible to replace.

A user adds a renewable target, funds a vault with the renewal asset, and sets a renewal window, duration, minimum renewal interval, grace period and maximum cost. A Reactive contract on Lasna owns the schedule and the retry state machine. When the target enters its window, the vault checks the live expiry and ownership, pays the exact renewal cost, and records the new expiry. If the renewal fails, Solyn retries through the grace period and shows exactly what needs to be fixed.

The launch product supports two target types:

1. **ENSv2 names** on Ethereum Sepolia through the current ETHRegistrar and ETHRegistry.
2. **A reference on-chain coverage policy** on Sepolia, with a USDC premium and a grace period.

The vault never holds the ENS name or the policy. It holds only the renewal funds. The user can pause, cancel or withdraw at any time.

**Status labels**

- **Shipped:** contracts, live loops, indexer, API; three ENS renewals; multiple policy renewals; one real failure and recovery.
- **Target:** frontend, V2 scheduler canary, notifications.
- **Roadmap:** mainnet after audit, more adapters, portfolio import.
- **Hypothesis:** demand from coverage holders and service providers.

---

## 2. Strategic diagnosis

The strongest asset is not the automation. It is the **evidence**.

Solyn can show a renewal that failed with `insufficient_balance`, a retry that was scheduled, a top-up, and a successful recovery — on-chain. Most automation products ask for trust. Solyn can show the failure path.

The weakest language is “safety net” used without a boundary. A safety net sounds like insurance. Solyn does not adjudicate claims, replace insurers, or cover losses. It renews a specific on-chain commitment. The messaging must keep that boundary sharp.

The category is not “DeFi automation.” That frame invites comparison with cron jobs and bots and makes Solyn sound like plumbing. The category is **renewal reliability** — the job of keeping a renewable commitment alive when the person cannot act.

---

## 3. Audience

### 3.1 Priority: the on-chain identity owner

A crypto-native individual or small team owns ENS names that represent their identity, brand, or a receiving address. They may own one valuable name or a portfolio. They know names expire. They do not have a reliable process for every name.

**Job to be done:** “Keep my names renewed without checking a calendar every month.”

### 3.2 Priority: the coverage holder

A person or family holds an on-chain policy or membership with a recurring premium. The policy protects something they cannot easily replace. They want coverage to continue when they are traveling, ill, or unavailable.

**Job to be done:** “Keep my coverage active without depending on me remembering the renewal.”

### 3.3 Secondary: the guardian

A family member, assistant, or trusted operator helps the owner keep the renewal funded. They need to see status, top up the vault, and pause the automation. They must not be able to withdraw funds or redirect a renewal.

**Job to be done:** “Help without taking control.”

### 3.4 Later: the on-chain service provider

An insurer, subscription service, or name registrar wants customers to keep renewals active. They can implement the `IRenewable` interface or point users to an adapter. Solyn becomes a retention and reliability layer.

**Job to be done:** “Reduce silent churn without becoming the custodian.”

---

## 4. Category and competitive frame

**Category:** renewal safety net / on-chain renewal automation.

**Competitive alternatives**

- Manual renewal through the ENS app or registrar.
- Calendar reminders.
- Generic automation tools and cron jobs with a hot wallet.
- Custodial renewal services that require handing over the name.
- Doing nothing.

**The frame:** Solyn is not a better calendar. It is the execution layer that acts when the calendar fails.

**What Solyn is not**

- Not a wallet.
- Not a custodian of the name or policy.
- Not a fiat autopay for traditional insurers.
- Not a generic arbitrary-call automation builder.
- Not insurance.
- Not mainnet, audited, or production-ready.

---

## 5. Positioning

### 5.1 Positioning statement

> For on-chain identity owners and coverage holders who cannot afford a silent lapse, Solyn is a non-custodial renewal safety net that keeps renewable commitments alive through their renewal window — because it watches the live expiry, pays only within the user’s limits, and records every attempt on-chain.

### 5.2 Core elements

- **Audience:** ENS name holders and on-chain coverage holders.
- **Category:** renewal safety net.
- **Problem:** renewals fail silently; the loss is discovered after the fact.
- **Promise:** the renewal happens inside your rules, without giving up ownership.
- **Difference:** live state checks, Reactive schedule and retry, bounded cost, on-chain evidence.
- **Reason to believe:** three ENS renewals, multiple policy renewals, a real failure and recovery, duplicate and invalid callbacks rejected by the vault, 80 Foundry tests.
- **Emotional payoff:** relief. The renewal is handled before it becomes an emergency.
- **Social payoff:** “I run my on-chain commitments properly.”
- **Strategic enemy:** the silent lapse.

### 5.3 Brand essence

**Continuity, without custody.**

---

## 6. Core message and messaging house

### Roof

**Never lose something renewable to a missed renewal.**

### Pillar 1 — It watches the real expiry

Not a reminder. Solyn reads the live expiry and ownership, and schedules the check on Reactive.

**Proof points**
- Live ENSv2 registry read before every renewal.
- Reactive cron owns the schedule and retry state machine.
- Three ENS renewals recorded on Sepolia and Lasna.
- Recorded reactive-to-callback time: 4–21 seconds.

### Pillar 2 — It never takes what it protects

The vault never holds the name or the policy. It can only pay the renewal. The user can pause, cancel or withdraw at any time.

**Proof points**
- The ENS name remains owned by the user.
- The adapter is bound at creation and allowlisted at deployment.
- A guardian can top up and pause, but cannot withdraw or redirect.
- If ownership changes, the target stops.

### Pillar 3 — Every attempt is bounded and visible

Maximum cost. Retry with backoff. Exact failure reason. Evidence timeline.

**Proof points**
- A real `insufficient_balance` failure, retry, top-up and recovery.
- Duplicate and invalid callbacks rejected by the vault. An invalid caller rejection is public on Sepolia.
- 80 Foundry tests pass; a targeted mutation test kills 8/8 security regressions.
- Every renewal row links the origin, Reactive and callback transactions.

### Foundation

**Renewal is a reliability problem, not a memory problem.**

---

## 7. Message hierarchy

### One-line description

Solyn is a non-custodial renewal safety net for on-chain commitments.

### Value proposition

Fund a vault, set your limits, and let Solyn watch the expiry. It renews on time, retries through grace, and records the proof.

### Primary headline

**Your renewal should not depend on your memory.**

### Supporting headline

Solyn watches the live expiry of your ENS name or on-chain policy, renews it inside your limits, and shows you exactly what happened.

### Elevator pitch

“Solyn keeps renewable on-chain commitments from lapsing. You add a name or a policy, fund a vault, and set the window, duration and maximum cost. A Reactive contract watches the expiry and triggers the renewal. The vault checks the live state before it pays. If something fails, Solyn retries through the grace period and tells you exactly what to fix. You keep ownership the whole time.”

### Short pitch

“Renewals fail silently. Solyn is a non-custodial safety net that renews your ENS name or on-chain policy inside your limits — and shows you the proof.”

### Full narrative

A renewal looks like a small administrative task until it fails. The name goes to auction. The coverage lapses. The loss is discovered later, when the thing is already gone.

Solyn treats renewal as a reliability problem. You fund a vault and set the rules: how early to renew, how long to add, what to pay at most, how long the grace period is. A Reactive contract on Lasna owns the schedule and the retry state machine. When the target enters its window, the vault checks the live expiry and ownership, pays the exact cost, and records the new expiry. If the renewal fails, Solyn retries through grace and shows the shortfall, the deadline and the next attempt.

The name or policy never leaves your ownership. The vault holds only the renewal funds. You can pause, cancel or withdraw at any time.

That is the promise: continuity, without custody.

---

## 8. Segment messages

### 8.1 ENS identity owner

“Your name is your address, your identity, your brand. Don’t let a calendar decide whether it survives.”

### 8.2 Coverage holder

“Coverage fails silently. Solyn keeps the premium paid while you are unavailable.”

### 8.3 Guardian

“Help without taking control. Top up, pause, and see the state. No withdrawal rights.”

### 8.4 Service provider

“Turn renewal from a support ticket into a reliability feature.”

### 8.5 Judge / hackathon reviewer

“A real ENS renewal, a real failure, a real recovery — every claim links to a transaction you can verify.”

---

## 9. Proof points

Use these as written. Do not inflate them.

- **Three ENSv2 renewals** on Sepolia through Reactive Lasna: `solyn-v2-101.eth`, `solyn-v2-202.eth`, `solyn-v2-303.eth`.
- **Multiple policy renewals** with a test USDC premium, including a real failure and recovery.
- **One real failure:** `insufficient_balance`; the Reactive contract scheduled a retry; the owner topped up; the retry renewed the policy.
- **Duplicate and invalid callbacks rejected by the vault. An invalid caller rejection is public on Sepolia.**
- **80 Foundry tests pass**, including invariants, an ENSv2 fork test, two-chain cases and the V2 scheduler suite.
- **A targeted mutation test kills 8/8 security regressions.**
- **The vault re-checks** live expiry, ownership, quote, balance and maximum cost at execution time.
- **The guardian can top up and pause**, but cannot withdraw, cancel or redirect.
- **The chain is the source of truth.** The database and API are a read model.
- **Recorded reactive-to-callback time:** 4–21 seconds. This is a testnet measurement and excludes the time the target spent waiting for its window.

---

## 10. Objection handling

### “Is this custody?”

No. The vault never holds the ENS name or the policy. It holds only the renewal funds, and you can withdraw them at any time.

### “What if the price rises?”

You set a maximum cost. If the quote exceeds it, Solyn fails safely and tells you the exact gap. You can raise the cap or cancel.

### “What if the renewal fails?”

Solyn records the reason, schedules a retry with backoff, and shows the shortfall and the grace deadline. You can top up or pay manually.

### “What if I sell or transfer the name?”

The vault checks the live owner before every renewal. If ownership changed, the target stops.

### “Is it audited?”

No. It is testnet only and unaudited. Every claim links to a transaction you can verify.

### “Why not a cron job?”

A cron job adds a server, a hot key and an operational dependency. Solyn’s schedule and retry state machine live on Reactive. No Solyn server sits in the execution path.

### “Is this insurance?”

No. Solyn does not adjudicate claims, replace insurers, or cover losses. It renews a specific on-chain commitment.

### “What happens if the Solyn API goes down?”

The on-chain automation does not depend on the API, the indexer or the canary. The app can fall back to direct RPC reads.

---

## 11. Verbal identity

### Voice

Calm, exact, grounded. Like a careful operations desk, not a trading terminal.

### Tone by context

- **Onboarding:** plain, one decision per screen.
- **Monitoring:** quiet. No noise unless something needs attention.
- **Failure:** direct, specific, no blame. “The balance is 0.004 ETH short. The next retry is in 12 minutes.”
- **Recovery:** matter-of-fact. “Renewed after one failed attempt. New expiry: 26 February 2027.”
- **Security:** precise, never fear-mongering.

### Cadence

Short declarative sentences. Concrete nouns. Numbers over adjectives. One idea per line.

### Vocabulary

renewal, expiry, grace, window, vault, target, attempt, proof, retry, recovery, bounded, live state, ownership.

### Forbidden language

- “Set and forget” as a promise. The product can fail; say “set it, and it keeps watch.”
- “Guaranteed.”
- “Never fails.”
- “Autopilot.”
- “Trustless.”
- “Passive income.”
- “Yield.”
- “Custody.”
- “Bank-grade.”
- “AI-powered” unless it is literally true.

### Before / after

**Before:** “Solyn is a next-generation autonomous DeFi renewal protocol leveraging reactive smart contracts.”

**After:** “Solyn renews your ENS name before it expires. You keep ownership. You set the limits.”

**Before:** “Never worry about renewals again.”

**After:** “If a renewal fails, Solyn tells you what is wrong and retries through the grace period.”

**Before:** “Trustless, decentralized renewal automation.”

**After:** “The vault never holds the name. It can only pay the renewal.”

---

## 12. Taglines

1. **Keep what you can’t replace.** — master brand. Broad, emotional, durable.
2. **Never lose a name to a missed renewal.** — ENS launch line.
3. **Set it. It keeps watch.** — product behaviour, honest about the work.
4. **Nothing renewable should lapse silently.** — category point of view.
5. **The renewal happens without you.** — direct, slightly eerie, true.
6. **Renewal, without the remember.** — clever; use only if the brand can carry wordplay.

**Recommendation:** use **“Keep what you can’t replace.”** as the master tagline, **“Never lose a name to a missed renewal.”** for the ENS launch, and **“Set it. It keeps watch.”** inside the product.

---

## 13. Landing page and demo narrative

### Hero

**Keep what you can’t replace.**

Solyn is a non-custodial renewal safety net for on-chain commitments. Fund a vault, set your limits, and let it watch the expiry.

**CTA:** Add a name · Read the evidence

### Proof strip

Three ENS renewals · Multiple policy renewals · One real failure recovered · Testnet only

### How it works

1. **Add** a name or policy.
2. **Fund** the renewal vault.
3. **Set** the window, duration, grace and maximum cost.
4. **Solyn watches** the live expiry.
5. **Renewed**, with a proof trail.

### Trust block

The vault never holds the name. It can only pay the renewal. You can pause, cancel or withdraw at any time.

### Evidence block

Show the real failure and recovery: the failed attempt, the scheduled retry, the top-up, the successful renewal, the old and new expiry.

### Demo narrative

“This is a name inside its renewal window. Solyn checks the live expiry. The vault pays the exact cost. The registry expiry moves forward. Every step is a transaction.”

Then show the failure case:

“Here the balance was deliberately short. The vault refused to pay. The Reactive contract scheduled a retry. The owner topped up. The retry renewed the policy. Nothing was hidden.”

---

## 14. Claims discipline

### Shipped

- Contracts deployed on Sepolia and Lasna.
- Three ENS renewals and multiple policy renewals.
- One real failure and recovery.
- Indexer and API.
- 80 Foundry tests.

### Target

- Frontend.
- V2 scheduler canary.
- Notifications.

### Roadmap

- Mainnet after audit.
- More adapters.
- Portfolio import.

### Hypothesis

- Coverage-holder demand.
- Service-provider adoption.

### Never say

- “Live on mainnet.”
- “Audited.”
- “Insured.”
- “Guaranteed.”
- “Custodial.”
- “Set and forget” as a promise.
- “Non-custodial” without qualifying that the vault holds renewal funds.

### Precise wording

- Say: “The vault never holds the name or the policy.”
- Say: “The vault holds only the renewal funds.”
- Say: “No Solyn server sits in the execution path.”
- Say: “Testnet only, unaudited.”
- Say: “A real failure and recovery are recorded on-chain.”

---

## 15. Name note

`Solyn` is already used by at least two consumer apps: a recovery app listed as “SOLYN: Quit Porn” and a mood/reflection app also named Solyn. Under the naming gate used for this project, that is a meaningful exact-name collision.

This is a decision, not an accident to ignore. If Solyn is the locked name, the descriptor and category distance must do the work: **“Solyn — renewal safety net for on-chain commitments.”** If it is not locked, run a separate trademark, domain, app-store and social-handle clearance before launch.

Do not spend the messaging budget fighting the name. Make the product mean something specific.

---

## 16. Sources

- Repository README: https://github.com/Devendurance/solyn
- Product requirements: https://github.com/Devendurance/solyn/blob/main/PRD.md
- Architecture: https://github.com/Devendurance/solyn/blob/main/architecture.md
- Security model: https://github.com/Devendurance/solyn/blob/main/docs/security.md
- Live evidence: https://github.com/Devendurance/solyn/blob/main/evidence/verification.md
- ENS expiry and grace period: https://support.ens.domains/en/articles/15180020-expiry-grace-period
- ENS renewals: https://support.ens.domains/en/articles/7900608-renewals
- Hayden Adams / hayden.eth: https://etherworld.co/uniswap-founder-pays-29k-to-reclaim-ens
- Long-term care case: https://247wallst.com/personal-finance/2026/10/02/he-missed-two-premium-payments-during-a-hospital-stay-at-80-and-the-insurer-cancelled-24-years-of-coverage-a-form-he-never-filled-out-would-have-stopped-it
- North Carolina coverage case: https://timesofindia.indiatimes.com/world/us/a-north-carolina-man-paid-health-insurance-for-12-years-missed-one-payment-and-lost-family-coverage-he-then-canceled-a-15000-20000-transfusion/articleshow/134019534.cms

---

*This document is strategic messaging guidance. It is not legal, trademark, domain, or security clearance.*
