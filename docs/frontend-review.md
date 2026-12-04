# Frontend Review

## Direction

- Product: a non-custodial renewal safety net for ENSv2 names and on-chain coverage policies.
- Character: calm, exact, a little warm.
- World: a dark operations desk watching a live clock, opening into a warm archival page with an engraved bridge.
- Moments: the glossy violet ribbon in the hero, the dark live target card, the engraved footer.
- Signature: the seal with the coral renewal point, and the coral point reused only for a renewal or a critical state.

## Unslop audit and fixes

| Sign | Where it lived | What changed |
|---|---|---|
| Generic purple gradient wash | Early hero direction | Replaced with two supplied images: a glass-slat stage and a glossy ribbon. The chrome stays ink and ivory. |
| Flat buttons | First app pass | Primary and ink buttons now use inset highlights and soft neutral shadows. Secondary buttons use a 1 px border, backdrop blur and a top highlight. |
| Equal stat cards | Dashboard | One wide "Next renewal" card now leads, followed by three compact figures. |
| Uppercase tracked labels | Figma labels | The app uses sentence-case Georama labels. The section eyebrows are sentence case with a small dot. |
| Emoji placeholders | None | All interface icons are custom line icons. No emoji is used. |
| Template nav | First pass | The nav is a quiet dark bar with four links, one testnet chip and one action. Mobile collapses to a menu button. |
| Centered hero | First pass | The hero is an asymmetric split: copy left, the supplied ribbon image right, with the proof strip at the bottom. |
| Floating cards with heavy shadows | First pass | The hero proof card is a glass panel with a hairline border and one soft neutral shadow. |
| Unverified numbers | Copy | The landing reads counts from the database and falls back to the committed evidence. The app reads live chain state for the selected target. |
| Motion for decoration | None | Lenis smooth scroll and one reveal-on-scroll system. Both are disabled under `prefers-reduced-motion`. |

## Passes

### 1. Spacing

- 4 px rhythm for section, card, form and app spacing.
- Equal rows in the target list and the renewal history.
- One container width, one page gutter scale.
- Panel headers and stat cards use the same padding.

### 2. Color

- Ink and ivory carry the surfaces.
- Ion violet carries links, focus and the system accent.
- Flare coral is the renewal point and the critical state.
- Mint, amber and coral are semantic only.
- The supplied images carry the rich color. The chrome does not.

### 3. Icons

- Custom 24 px set, 1.5 stroke, round caps and joins.
- One color, `currentColor`.
- 44 px targets for icon-only controls.
- Documented in `ICONS.md`.

### 4. Copy

- The approved landing copy is used, with the dash-free and claims-safe rules.
- Interface labels are short and sentence case.
- No greeting headline, no exclamation marks, no hype.
- The app labels the compressed 120 second policy term honestly.

### 5. Type

- Instrument Serif for display, DM Sans for UI and body, Georama for labels.
- One display size per section, body stays at 16 px with 26 px line height.
- The production font recommendation remains Editorial New, Satoshi and Georama. The licensed files are not in the repository, so the app uses the closest open cuts.

### 6. Layout

- The hero is a split scene, not a centered stack.
- The app shell is a real 256 px sidebar with a fluid content area, not a narrow centered column.
- Mobile stacks in reading order and drops to a drawer.
- The dashboard detail panel is not sticky, so a long target detail is always reachable.

### 7. Details

- Nested radii: 12 px controls, 16 to 20 px cards, 28 to 36 px containers.
- Hairline borders instead of heavy shadows.
- The renewal history and evidence rows keep the status, date and hash on one line where space allows.
- The wallet chip becomes an icon-only control below 380 px.

### 8. Visuals

- Hero: the supplied glass slats and glossy ribbon.
- Product moment: the live target card with expiry, balance and renewal timeline.
- Footer: the generated steel engraving of a bridge and observatory, multiplied onto the ivory page.

### 9. Motion

- Lenis smooth scroll on the landing.
- IntersectionObserver reveals with a short fade and rise.
- Anchor links use Lenis with an 84 px offset.
- Reduced motion disables both.
- No looping glow, pulse, parallax or hover scale.

## Validation

- Production build passes.
- 25 web unit tests pass.
- 8 Playwright smoke tests pass on the landing, app, new target and evidence pages.
- No console errors on `/`, `/app`, `/app/new` or `/evidence`.
- No horizontal overflow at 320, 390, 768 or 1440 widths.
- The ENS name check reads the real registry, owner and quote on Sepolia.
- The app reads live target state from the API and the chain.
- A real wallet-signed approve and deposit was executed through the deployed app UI. The target balance moved from 4.486299 to 4.986299 ENS test USDC. Evidence: `evidence/e2e-signed-deposit.json`.
- The live contracts and the staging V2 contracts are verified on Sourcify with exact-match metadata.
- The funding health panel shows reserves, debt and estimated renewals.
- The evidence page renders origin, Reactive and callback timelines with copyable hashes.
- Guardian and owner controls are separated in the UI and covered by a Playwright test.

## Honest limits

- The licensed Editorial New and Satoshi files are not in the repository.
- The live demo uses the V1 scheduler. V2 is deployed to a separate staging canary and is shown on `/evidence#v2`. The live dashboard is not migrated to V2 because that requires a new vault with both adapters and a funded lREACT reserve.
- The reference coverage policy has a compressed 120 second term.
- Testnet only. Unaudited.
