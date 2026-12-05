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
| 02:05 | Proof | Tests, Sourcify, V2 state | 80 Foundry tests. Sourcify exact match. Live V2 state. |
| 02:18 | Close | End card | Set it once. The chain remembers. |

## App overlay system

The policy, ENS, failure, guardian, owner and deposit scenes use a left narrative panel and the live app on the right. The panel carries the beat label, the headline, the short caption and the big number. The app is never covered where the proof is.

This keeps the captions in negative space, follows the motion library's restraint rule, and makes the raw screen recordings feel designed.

## Review questions

1. Is the caption size and placement right, or should it match a specific previous video?
2. Should the opening still be the retiree photograph, or a custom still?
3. Is the left narrative panel the right treatment for the app scenes?
4. Is the proof card enough, or should the terminal state replace it?
