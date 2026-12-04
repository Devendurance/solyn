# Solyn Brand Kit

Solyn is a non-custodial renewal safety net for on-chain commitments. This kit covers the identity, the design system and the landing page direction.

Figma file: https://www.figma.com/design/Ve3mqZrfamtmW4r9eji2lj

## The idea

The brand lives in two rooms.

The dark room is the operations stage. A single ribbon of light moves through it. The ribbon is the renewal timeline: it bends, it is checked, it continues. The ink is `#08070A`, the light is ion violet, flare coral and ember peach.

The light room is the archive. Ivory paper, a steel engraving of a bridge and a distant observatory, and the quiet confidence of something that was built to last. The bridge is continuity. The observatory is the proof.

The mark is a seal. The seal is the vault. The S is the commitment. The coral point is the renewal that keeps it alive.

## Logo

- The seal uses a 27.5 percent corner radius.
- The S is a single calligraphic stroke with round caps.
- The coral point sits at the lower right terminal.
- The wordmark is Editorial New with -3 percent tracking.
- Clearspace is half the seal size on every side.
- Minimum size is 24 px.
- The mark never rotates, never gains a gradient, and never shares space with a second accent.

Production font files are not included. The Figma file uses Instrument Serif and DM Sans as stand-ins for Editorial New and Satoshi because those are the closest available cuts in the Figma library. The production build should load the licensed families.

## Palette

| Token | Hex | Role |
|---|---|---|
| Ink | `#08070A` | Dark stage |
| Plum | `#1A0A20` | Depth |
| Ivory | `#F7F4EC` | Light page |
| Paper | `#FBF9F4` | Light card |
| Ion | `#7C3AED` | System accent |
| Flare | `#FB7185` | Renewal point |
| Ember | `#FDBA74` | Warm ribbon |
| Graphite | `#6D6862` | Secondary text on light |
| Stone | `#E4DED3` | Border on light |
| Mist | `#B8B1A7` | Secondary text on dark |

Status colors: active `#9FE3C0`, due `#F5C26B`, danger `#FF7A6B`, retry `#FDBA74`. Always pair a status color with a label.

## Type

- Display and wordmark: Editorial New. Fallback Instrument Serif.
- UI and body: Satoshi. Fallback DM Sans.
- Labels and measurements: Georama.

The system uses serif for memory, sans for instruction, and Georama for measurement. Do not set body copy in the display serif.

## Files

```
logo/
  solyn-symbol.svg             primary symbol, transparent
  solyn-symbol.png             2x transparent
  solyn-symbol-dark.png        2x for dark surfaces
  solyn-lockup-light.svg       horizontal lockup for light surfaces
  solyn-lockup-light.png       2x light
  solyn-lockup-dark.png        2x dark
  solyn-wordmark.svg           wordmark, transparent
  solyn-wordmark.png           2x transparent
  solyn-app-icon.png           512 px app icon

imagery/
  hero-ribbon.png              hero art, 2x
  hero-ribbon-preview.jpg      dark background preview
  footer-engraving.png         generated footer engraving

exports/frontend/
  landing-desktop-hero.png
  landing-desktop-full.png
  landing-mobile-hero.png
  app-desktop.png
  app-mobile.png
  new-target-desktop.png

exports/figma/
  figma-brand-cover.png
  figma-brand-identity.png
  figma-brand-color-type.png
  figma-design-system.png
  figma-landing-full.png
  figma-landing-preview.png
  figma-mobile-flow.png

exports/mobile/
  mobile-01-hero.png
  mobile-02-problem.png
  mobile-03-solution.png
  mobile-04-proof.png
  mobile-05-footer.png
  mobile-flow.png

exports/sections/
  01-hero.png ... 09-footer.png

reference/
  reference-01-hero.jpg        direction only
  reference-02-footer.jpg      direction only

docs/
  landing-copy.md
  messaging.md

solyn-DESIGN.md                the full design system
```

## Use

- Use the dark stage for the hero, the final CTA and the proof that needs emphasis.
- Use the ivory page for the problem, the mechanism, the evidence and the footer.
- Keep one ribbon per page.
- Keep one coral point per view.
- Use the engraving at full width, with `multiply` so the paper stays warm.
- Keep the testnet and unaudited labels visible.

## Notes

- Testnet only. Unaudited.
- The reference images are included as visual references, not as assets to ship.
- The footer engraving was generated for Solyn. It is not a stock asset.
- The mark is original. It is not a traced or modified third-party logo.
