# Solyn Icons

Custom icon set for the Solyn frontend. Drawn for the product, not imported from a library.

## Origin

The product is a renewal safety net: precise, calm, a little warm. The icons sit beside a high-contrast editorial serif and a geometric sans. They are built as quiet line marks with one consistent weight, so they never compete with the display type or the ribbon imagery.

## Rules

- Canvas: `24 x 24`.
- Live area: `20 x 20`, with a 2 px margin.
- Construction: stroked paths, no filled bodies.
- Weight: `1.5` everywhere at 24.
- Caps and joins: round.
- Color: `currentColor` only. No icon carries its own color.
- Detail: one idea per icon. No letters or numbers inside the glyph.
- Dots: small filled circles use `currentColor` when the dot is part of the object (wallet slot, info mark). The brand coral dot is not used inside UI icons.
- Display sizes: 14, 16, 18, 20. One drawing serves all sizes.
- Icon-only buttons: 44 px target, `aria-label` required.
- Icons next to text: `aria-hidden="true"`.

## Shared parts

- Arrowheads are open strokes at 45 degrees, 6 px long.
- The wallet is a rounded rectangle with a top slot and one dot.
- The shield is symmetric, with a check inside the live area.
- The clock uses a 8 px radius circle and a 4 px hand.
- Status dots are 6 to 8 px and always paired with a word.

## Decisions

- The set is custom because the product needed a quieter, more editorial line than a stock library.
- No emoji is used as an icon.
- The icons are inline React components so `currentColor` and focus states work without an SVG loader.
- The arrow-up-right and external-link icons are intentionally different: one means "continue in the product", the other means "leave for an explorer or repository".
- The menu icon is three equal lines. The close icon is a true cross. They share the same 44 px button.

## Neighbors

Render new icons beside `ArrowUpRight`, `ArrowRight`, `ExternalLink` and `Check` to keep weight and optical size consistent.

## Files

`web/src/components/icons.tsx`
