# Solyn Demo Storyboard

Review cut. No final render yet.

## Caption system

The previous cut used a lower-third box. This version removes it and follows the motion library's "small type in negative space" rule.

- A 7px ion dot, an 11px tracked uppercase beat label, a 58px rule, then the caption.
- Caption: Instrument Sans, 26 to 28px, 1 to 2 lines, left aligned, max 760px.
- No background bar. No box. The type sits in real negative space.
- Dark scenes: ivory text with a soft 0.35 black shadow.
- Cream app scenes: ink text, ion beat label, no shadow.
- Motion: 6 frame fade plus an 8px rise, then hold. No bounce, no word-by-word karaoke.
- The app detail scenes use the left narrative panel as the caption field. The live product stays on the right.
- The full-width app scenes put the caption in the empty bottom-left margin.

## Motion library application

Principles used:

- Clarity: one idea per beat. The caption says one thing.
- Restraint: small type, long holds, no bars.
- Rhythm: the same caption template across every beat, with one changing line.
- Anticipation to payoff: the expiry date and the renewal cycle.
- Proof: the real app, the real hashes, the real test counts.

Technique families used:

- Small type in negative space (captions, lower thirds, quotes).
- Fixed line, one swapping word (the caption template).
- Alternation rhythm (text card to live demo).
- Hold / breath beat (the opening and the insight).
- Cursor driving the UI (the screen recordings).
- End-card sequence (the close).
- Data beats (the proof card and the live V2 state terminal).

Sound, when the final cut is built:

- Clock ticks at the open.
- A soft confirmation on the renewal.
- A low boom on the failed attempt.
- A logo hit on the end card.
- The rest of the film breathes under the voice.

## Beats

| Time | Beat | Visual | Caption |
|---|---|---|---|
| 00:00 | The premium | Retiree at the kitchen table | Two payments missed during a hospital stay. |
| 00:12 | Two payments missed | Hands and document | The policy was gone while she was in hospital. |
| 00:18 | The ENS case | `hayden.eth` and 12.65 ETH | A missed renewal. 12.65 ETH to buy it back. |
| 00:32 | The insight | Expiry ring | The renewal date is the only thing that matters. |
| 00:42 | The solution | Vault and Reactive diagram | The vault pays the renewal. You keep ownership. |
| 00:55 | The dashboard | Live app, four targets | Four live targets on the V2 vault. |
| 01:00 | The live cycle | Policy detail, funding health | The vault re-checks the live state before it pays. |
| 01:20 | The ENS proof | V1 archive timeline | ENS has a 28-day minimum. The archive is the real proof. |
| 01:35 | Failure and defense | Failed and recovered timeline | `insufficient_balance`, retry, top-up, recovered. |
| 01:50 | Control | Guardian view and owner rules | A guardian can top up and pause. Never withdraw. |
| 02:05 | Proof | Tests, Sourcify, V2 state | 80 Foundry tests. Invariants. ENSv2 fork. Sourcify exact match. |
| 02:18 | Close | End card | Set it once. The chain remembers. |

## Technical depth in the film

The rubric has no separate "technicality" score. Technical depth is how you win Integration and Craft, and it has to be visible without turning the film into a lecture.

One precise line in the live-cycle beat:

> The V2 scheduler keeps a sorted due queue, a retry backoff, a pending timeout and a funding heartbeat on-chain. The vault re-checks the expiry, owner, quote, balance and cap before it pays.

One precise line in the proof beat:

> Eighty Foundry tests, including invariants and a real ENSv2 fork. A two-chain harness. Eight of eight mutations killed. Every live contract is an exact Sourcify match.

The full technical layer belongs in the submission description, not the voiceover:

- Scheduler: V2 due queue, retry with backoff, pending timeout, funding heartbeat, bounded callback, Cron100.
- Vault guards: expiry, owner, quote, balance, max cost, active and cancelled state, cycle idempotency, reentrancy guard, checks-effects-interactions, SafeERC20, adapter allowlist, one-time reactive wiring.
- Permissions: guardian can top up and pause only. Owner can withdraw, update the rule, cancel.
- Tests: 80 Foundry. Invariants: reserve accounting, ERC20 solvency, expiry monotonicity, cancelled-target freeze. ENSv2 fork test. Two-chain harness. Mutation test 8/8. 25 web tests. 8 Playwright tests.
- Indexer: unique keys on chain, transaction hash and log index. Last indexed block. Reorg handling. The chain is the source of truth.
- Verification: live V2 and staging contracts are exact matches on Sourcify.
- Limits: testnet only. The live policy term is a compressed 300 seconds. The live V2 deployment runs Cron100 only. The V1 vault is the archive. The contracts are unaudited.

Solyn does not use fuzzy logic. The system is deterministic. Use "state machine", "guards", "invariants", "bounded retries" and "idempotency" instead.

## Sound

Source: Mixkit, real licensed tracks and foley. No synthesized placeholder audio.

Final track: "Miss You" by Eugenio Mininni, Film Score, 3:58. Hopeful, reflective, cello and piano. It runs under the full 2:50 film and fades out in the last five seconds.

Candidates considered:

- A: "Staring at the Night Sky", Film Score, 2:22. Reflective, cinematic, but too short for the final cut.
- B: "Classical vibes 4", Film Score, 2:17. Strings, more uplifting, also too short.

Both previews are 30 seconds with the scratch voice:

- `evidence/video/sound/preview-a-staring.mp3`
- `evidence/video/sound/preview-b-classical.mp3`

Sound effects:

- Opening: "Tick tock clock close up" under the first 11 seconds.
- Title and caption transitions: "Cinematic whoosh fast transition", very low.
- UI actions: "Select click".
- Renewal: "Achievement bell", soft.
- Failure: "Deep heartbeat impact".
- End card: "Movie logo intro impact".

The music sits under the voice, ducked, and the effects hit only the five key actions. Sources and licenses are in `evidence/video/sound/SOURCES.md`.

## App overlay system

The policy, ENS, failure, guardian, owner and deposit scenes use a left narrative panel and the live app on the right. The panel carries the beat label, the headline, the short caption and the big number. The app is never covered where the proof is.

This keeps the captions in negative space, follows the motion library's restraint rule, and makes the raw screen recordings feel designed.

## Review questions

1. Is the caption size and placement right, or should it match a specific previous video?
2. Should the opening still be the retiree photograph, or a custom still?
3. Is the left narrative panel the right treatment for the app scenes?
4. Is the proof card enough, or should the terminal state replace it?
5. Soundtrack A or B? The previews are in `evidence/video/sound/`.
6. Should the technical line be spoken in the video, or only appear in the submission description?
