# Solyn Landing Page Copy

**Format:** Problem, Agitate, Solution (PAS).
**Voice:** calm, exact, grounded. A careful operations desk, not a trading terminal.
**Constraint:** no em dashes. No vague filler. Every claim tied to the repository, the evidence, or a cited source.
**Status:** testnet only, unaudited. The page must say so.

---

## 1. Hero

**Eyebrow**
Non-custodial renewal safety net

**H1**
The renewal was a few dollars. The lapse cost 12.65 ETH.

**Subhead**
Solyn watches the live expiry of your ENS name or on-chain policy. It renews inside your limits, retries through grace, and records the proof. You keep ownership.

**Primary CTA**
Add a name

**Secondary CTA**
See the live evidence

**Microcopy under CTA**
Testnet demo. No mainnet funds.

**Proof strip**
3 ENS renewals. Multiple policy renewals. 1 real failure recovered. Testnet only.

---

## 2. Problem

**Heading**
Renewals fail silently.

**Body**
You pay the same bill for years. Then one cycle slips. A hospital stay. A move. A card change. A busy week.

The service does not call. The reminder was not seen. The automatic payment you thought was on was not on.

The consequence arrives later, when the name is gone or the coverage has lapsed.

**Three cases**

**hayden.eth**
Uniswap founder Hayden Adams lost `hayden.eth` after a renewal lapse. The name went to public auction. He bought it back for 12.65 ETH.

**24 years of coverage**
A retiree paid long-term care premiums for 24 years. Two missed payments during a hospital stay cancelled the policy.

**One missed payment**
A North Carolina family lost coverage after one missed payment. A treatment costing $15,000 to $20,000 was postponed.

**The shared pattern**
A periodic obligation depended on a person noticing the date and acting. The person was unavailable. The reminder failed. The loss was discovered after the fact.

**Boundary line**
The same pattern shows up in traditional coverage. Solyn does not pay traditional insurers. It renews on-chain commitments.

---

## 3. Agitation

**Heading**
The reminder is not a safety net.

**Body**
A calendar reminder depends on you seeing it. A card autopay depends on the card working. A custodial renewal service depends on you handing over the thing you are trying to protect.

Each one moves the failure. None of them removes it.

The math is asymmetric. The renewal is a small payment you make once a year. The loss is the name, the coverage, or the access, gone in a single cycle.

You do not get a warning that arrives before the consequence. You get a notification after the auction, after the cancellation, after the treatment is postponed.

**Pull quote**
The bill is small. The loss is not.

---

## 4. Solution

**Heading**
Solyn does the renewal. You keep the thing.

**Body**
Add a name or policy. Fund a vault. Set the window, the duration, the grace period and the maximum cost.

A Reactive contract on Lasna owns the schedule and the retry state machine. When the target enters its window, the vault checks the live expiry and ownership, pays the exact cost, and records the new expiry.

If the renewal fails, Solyn retries through grace and shows you the shortfall, the deadline and the next attempt.

The vault never holds the name or the policy. It holds only the renewal funds. You can pause, cancel or withdraw at any time.

**Three proof lines**

- **Live state, not a guess.** The vault reads the expiry and owner before it pays.
- **Your limits, not ours.** A maximum cost stops a price spike.
- **A failure path you can see.** Failed attempts, retries and recoveries are recorded.

---

## 5. How it works

**Heading**
Five steps. Then it runs without you.

1. **Add.** Connect a wallet. Add an ENS name or an on-chain policy.
2. **Fund.** Deposit the renewal asset into a dedicated vault.
3. **Set your limits.** Choose the renewal window, duration, grace period and maximum cost.
4. **Solyn watches.** A Reactive contract checks the live expiry and triggers the renewal.
5. **Renewed, with proof.** The vault pays, the expiry moves, and every step is recorded on-chain.

**Line under the steps**
You can pause, cancel or withdraw at any time.

---

## 6. Proof

**Heading**
Do not take our word for it. Check the chain.

**Body**
Solyn has renewed three ENSv2 names on Sepolia and multiple policy terms through Reactive Lasna. One policy renewal failed with `insufficient_balance`. The retry was scheduled, the owner topped up, and the next attempt succeeded. The failed transaction and the recovery are both public.

**Numbers**

- 3 ENS renewals
- Multiple policy renewals
- 1 real failure and recovery
- 80 Foundry tests
- Duplicate protection and public invalid-caller rejection

**CTA**
Read the evidence

---

## 7. Trust and objections

**Heading**
The questions a careful person asks.

**The vault never holds the name.**
It can only pay the renewal. You can pause, cancel or withdraw at any time.

**What if the price rises?**
You set a maximum cost. If the quote exceeds it, Solyn fails safely and tells you the gap.

**What if the renewal fails?**
Solyn records the reason, retries with backoff, and shows the deadline. You can top up or pay manually.

**What if I sell the name?**
The vault checks the live owner before every renewal. If ownership changed, it stops.

**Is it audited?**
No. Solyn is testnet only and unaudited. Every claim links to a transaction you can verify.

**Is this insurance?**
No. Solyn does not adjudicate claims, replace insurers, or cover losses. It renews a specific on-chain commitment.

---

## 8. Final CTA

**Heading**
Keep what you can't replace.

**Body**
Add a name. Fund the vault. Set the limits. Let Solyn watch the expiry.

**Primary CTA**
Add a name

**Secondary CTA**
Read the evidence

**Footer**
Testnet only. Unaudited. Built for the Reactive Omni Buildathon.

---

## 9. Copy notes

**Why the hero works**
The first line states a small cost and a large loss in the same sentence. The contrast creates tension before the reader knows what the product does. The subhead resolves the tension with a concrete mechanism, not a promise. The CTA is a next step, not a claim.

**PAS mapping**

- **Problem:** the hero and Section 2. The reader sees the failure pattern before the product.
- **Agitation:** Section 3. The existing alternatives are named and dismissed with a reason, not an insult.
- **Solution:** Sections 4 and 5. The mechanism is explained in the order the user experiences it.

**Specificity rules**

- Use the real number when it exists: 12.65 ETH, 24 years, $15,000 to $20,000, 3 ENS renewals, 80 tests.
- Use the real state name when it exists: `insufficient_balance`, grace, retry, recovered.
- Do not use a number that cannot be verified.

**Word rule**

No filler adjectives. No vague claims. If a sentence cannot name the mechanism, the state or the number, cut it.

**Punctuation rule**

No em dashes. No en dashes. Use periods, commas, colons or parentheses.

**Claims discipline**

Say: testnet only, unaudited, three ENS renewals, multiple policy renewals, one real failure and recovery, 80 Foundry tests.

Do not say: live on mainnet, audited, insured, guaranteed, custodial. Do not promise that the user can forget the renewal.

Qualify "non-custodial": the vault never holds the name or the policy. It holds only the renewal funds.
