# Design System Inspired by Solyn

Figma file: https://www.figma.com/design/Ve3mqZrfamtmW4r9eji2lj
Brand kit: `brand/` and `solyn-brand-kit.zip`.

## 1. Visual Theme & Atmosphere

Solyn lives between two rooms. The first is a dark operations stage: near-black ink, a single ribbon of light, and the quiet confidence of a system that is already watching. The second is a warm archival page: ivory paper, engraved architecture, and the patience of something built to last. The brand should feel like a careful operations desk that happens to have a cinematic soul.

The mark is a seal, not a mascot. The seal is the vault. The S is the commitment. The coral point is the renewal that keeps it alive. The wordmark carries the editorial confidence, the sans carries the instruction, and Georama carries the measurement.

### Key Characteristics

- A near-black stage with a single luminous ribbon, never a rainbow of effects.
- A warm ivory page that feels printed, not rendered.
- High-contrast editorial serif for memory and emotion.
- Geometric sans for instructions, amounts and states.
- Wide, slightly technical Georama labels for windows, chains and timestamps.
- One accent family: ion violet, flare coral, ember peach. Coral is reserved for the renewal point and critical states.
- Borders and hairlines instead of heavy shadows.
- Real state is always visible. No decorative charts, no fake balances, no vague green dots.

## 2. Color Palette & Roles

### Primary

| Name | Hex | Role |
|---|---|---|
| Ink | `#08070A` | The stage. Page background, dark sections, primary text on light surfaces. |
| Plum | `#1A0A20` | Depth behind the ribbon. Use for dark gradients and quiet panels. |
| Ivory | `#F7F4EC` | The page. Light sections, primary text on dark surfaces. |
| Paper | `#FBF9F4` | Cards on ivory. One step warmer than pure white. |

### Accent Colors

| Name | Hex | Role |
|---|---|---|
| Ion Violet | `#7C3AED` | The system. Links, labels, active indicators, focus rings. |
| Flare Coral | `#FB7185` | The renewal point. The dot in the mark, critical emphasis, one per view. |
| Ember Peach | `#FDBA74` | Warmth inside the ribbon. Use in gradients, never as a status color. |

### Interactive

| Name | Hex | Role |
|---|---|---|
| Link on light | `#5B21B6` | Hover and visited links on ivory. |
| Link on dark | `#C4B5FD` | Hover links on ink. |
| Focus ring | `#8B5CF6` | 2 px ring with a 2 px offset. Never remove focus. |
| Disabled | `#6D6862` | Disabled labels on light. Use 60 percent opacity on dark. |

### Neutral Scale

| Name | Hex | Role |
|---|---|---|
| Graphite | `#6D6862` | Secondary text on ivory. |
| Stone | `#E4DED3` | Borders, dividers, quiet fills. |
| Mist | `#B8B1A7` | Secondary text on ink. |
| Smoke | `#6E675F` | Disabled surfaces. |
| White | `#FFFFFF` | Only for the white core of the ribbon and the primary button on ink. |

### Surface & Borders

| Name | Hex | Role |
|---|---|---|
| Stage | `#08070A` | Dark section background. |
| Panel | `#141019` | Cards on dark. |
| Panel border | `#2A2430` | 1 px border on dark cards. |
| Page | `#F7F4EC` | Light section background. |
| Card | `#FBF9F4` | Cards on light. |
| Card border | `#E4DED3` | 1 px border on light cards. |
| Success | `#9FE3C0` | Active, renewed, healthy. |
| Due | `#F5C26B` | Inside the renewal window. |
| Danger | `#FF7A6B` | Lapsed, failed, over cap. |
| Retry | `#FDBA74` | Retry scheduled. |

Status must be readable without color. Pair every color with a label and a shape.

## 3. Typography Rules

### Font Family

Primary display: Editorial New, by Pangram Pangram. Fallback: Instrument Serif, then Georgia, serif.

Secondary UI and body: Satoshi, by Indian Type Foundry. Fallback: DM Sans, then Inter, system sans.

Label and measurement: Georama, by Production Type. Fallback: Space Grotesk, then system sans.

Figma note: the Figma file uses Instrument Serif in place of Editorial New and DM Sans in place of Satoshi because those are the closest available cuts in the Figma font library. Production CSS should load the licensed families. Do not ship Instrument Serif or DM Sans as the final brand fonts.

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display 1 | Editorial New | 96 px | Regular | 92 px | -3% | Hero statements only. One per page. |
| Display 2 | Editorial New | 72 px | Regular | 76 px | -2% | Section openers. |
| Heading 3 | Editorial New | 40 px | Regular | 44 px | -1% | Card titles and pull quotes. |
| Body Large | Satoshi | 20 px | Regular | 32 px | 0 | Hero subhead and lead paragraphs. |
| Body Regular | Satoshi | 16 px | Regular | 26 px | 0 | Default body. |
| Link | Satoshi | 14 px | Medium | 20 px | 0 | Pair with an arrow, never color alone. |
| Input | Satoshi | 16 px | Regular | 24 px | 0 | Amounts and names. |
| Label | Georama | 12 px | Medium | 16 px | 10% | Uppercase. Windows, chains, states. |
| Caption | Satoshi | 12 px | Regular | 18 px | 0 | Footnotes and proof metadata. |

### Principles

- Serif is for memory, tension and the thing being protected.
- Sans is for instruction, amounts and what the user should do next.
- Georama is for measurement. Use it for windows, dates, chain names and status labels.
- Never set a paragraph in the display serif. Three lines is the limit.
- Negative tracking belongs to display sizes only. Body stays at 0.
- Labels are uppercase and tracked. Do not uppercase body copy.
- Numbers are the proof. Set them in the serif at large sizes and in Georama at small sizes.

## 4. Component Stylings

### Buttons

| Property | Primary | Secondary | Tertiary |
|---|---|---|---|
| Background | `#F7F4EC` | Transparent | Transparent |
| Text Color | `#08070A` | `#F7F4EC` on dark, `#08070A` on light | `#FB7185` |
| Padding | 24 px horizontal, 16 px vertical | 24 px horizontal, 16 px vertical | 0 |
| Border Radius | 999 px | 999 px | 0 |
| Border | None | 1 px `rgba(247,244,236,0.35)` | None |
| Font | Satoshi Medium 14 px | Satoshi Regular 14 px | Satoshi Medium 14 px |
| Height | 52 px | 52 px | 20 px |
| Hover | Ivory shifts to `#FFFFFF` | Border reaches `#F7F4EC` | Coral shifts to `#FF8FA3` |
| Active | Scale 0.98, no glow | Scale 0.98 | Underline |

The primary button is a light object on a dark stage. On light sections, invert it: ink fill, ivory text.

### Cards & Containers

| Property | Standard Card | Feature Card | Highlighted Container |
|---|---|---|---|
| Background | `#FBF9F4` | `#141019` | `#08070A` |
| Text | `#08070A` | `#F7F4EC` | `#F7F4EC` |
| Padding | 28 px | 32 px | 32 px |
| Border Radius | 20 px | 24 px | 32 px |
| Border | 1 px `#E4DED3` | 1 px `#2A2430` | None |
| Box Shadow | None | None | None |
| Width | Fluid, max 400 px | Fluid, max 540 px | Fluid, max 1200 px |

Cards are flat. Depth comes from tone, a 1 px border and the image behind it. Do not add drop shadows.

### Inputs & Forms

| Property | Text Input | Input Label | Helper Text |
|---|---|---|---|
| Background | `#08070A` on dark, `#FBF9F4` on light | Transparent | Transparent |
| Text | `#F7F4EC` on dark, `#08070A` on light | `#F7F4EC` | `#B8B1A7` |
| Padding | 16 px horizontal, 16 px vertical | 0 | 0 |
| Border Radius | 12 px | 0 | 0 |
| Border | 1 px `#2A2430` | None | None |
| Font | Satoshi 16 px | Satoshi Medium 14 px | Satoshi 12 px |
| Height | 56 px | 20 px | 18 px |
| Placeholder | `#6D6862` | n/a | n/a |
| Focus | 1 px `#8B5CF6` plus a 2 px ring at 24 percent | n/a | n/a |
| Disabled | 40 percent opacity, no pointer events | n/a | n/a |

### Navigation

| Property | Primary Navigation | Navigation Link |
|---|---|---|
| Background | Transparent over the hero, ink elsewhere | Transparent |
| Text | `#B8B1A7` | `#B8B1A7` |
| Padding | 24 px vertical, 30 px page gutter | 8 px vertical, 0 horizontal |
| Active | Ivory text plus a 1 px coral underline | Ivory text |
| Hover | Ivory text | Ivory text plus a 1 px violet underline |

The navigation always carries the seal, the wordmark, one testnet pill and one primary action. No more than four links.

## 5. Layout Principles

### Spacing System

Base unit: 4 px.

| Token | Value | Use |
|---|---|---|
| `space-1` | 4 px | Icon to label. |
| `space-2` | 8 px | Chip padding, tight stacks. |
| `space-3` | 12 px | Label to value. |
| `space-4` | 16 px | Input padding, button padding. |
| `space-6` | 24 px | Card padding, paragraph gaps. |
| `space-8` | 32 px | Section inner rhythm. |
| `space-12` | 48 px | Card to card. |
| `space-16` | 64 px | Section header to body. |
| `space-24` | 96 px | Section to section on desktop. |
| `space-32` | 128 px | Hero breathing room. |

### Grid & Container

Max width: 1200 px. Page gutter: 80 px at 1440, 40 px at 1024, 20 px at 640. Use a 12 column grid with 24 px gaps. The hero is a 55/45 split: copy left, ribbon right. Section openers align to the first column. Cards use 3 columns on desktop, 2 on tablet, 1 on mobile. Evidence tables always keep the transaction hash and the chain label on the same row.

### Whitespace Philosophy

The page should feel expensive because it is unhurried. Give the hero room to breathe. Let a display line stand alone. Let the ribbon run past the edge. On light sections, the ivory itself is the luxury. Do not fill every gap with a card or a badge. The empty space is part of the promise that nothing is shouting for attention.

### Border Radius Scale

| Token | Value | Use |
|---|---|---|
| `radius-0` | 0 | Hairlines, full-bleed images. |
| `radius-2` | 8 px | Small tags and inline code. |
| `radius-3` | 12 px | Inputs, small swatches. |
| `radius-4` | 20 px | Standard cards. |
| `radius-5` | 24 px | Feature cards, dark panels. |
| `radius-6` | 32 px | Large containers and hero panels. |
| `radius-full` | 999 px | Pills, chips, primary buttons. |

The seal uses a 27.5 percent corner radius, which reads as a squircle at small sizes.

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat | No border, no shadow | Full-bleed sections, the engraving. |
| Hairline | 1 px border at 12 to 18 percent opacity | Cards, inputs, navigation rules. |
| Surface | Tone shift from ink to panel or ivory to paper | Cards on a section. |
| Image | A single image behind text, with a gradient veil | Hero ribbon, final CTA, footer engraving. |
| Focus | 2 px violet ring with 2 px offset | Keyboard focus only. |

No drop shadows. No glass blur. No floating cards with 40 px shadows. The ribbon and the engraving are the only atmospheric depth.

## 7. Do's and Don'ts

### Do

- Use ink and ivory as the two rooms of the brand.
- Keep one ribbon per page and let it bleed off the edge.
- Set the display serif at 64 px or larger.
- Use Georama for every date, window, chain and status label.
- Pair every status color with a word.
- Keep the coral point to one per view.
- Show real transaction hashes, real expiry dates and real amounts.
- Use the seal at 24 px minimum and keep half a seal of clearspace.
- Keep the seal corner radius at 27.5 percent and the S stroke at 4.2 percent of the seal size.

### Don't

- Do not use purple gradients as a background wash.
- Do not add a second accent color or a second ribbon.
- Do not set body copy in the display serif.
- Do not use glassmorphism, glow buttons, or floating orbs.
- Do not use green for anything except active or renewed.
- Do not show a balance or expiry that is not read from the chain.
- Do not rotate, outline, bevel or gradient the logo.
- Do not place the logo on a busy image without a solid field.

## 8. Responsive Behavior

### Breakpoints

| Name | Width | Key Changes |
|---|---|---|
| Mobile | 0 to 639 px | One column. Hero copy 48 px. Navigation collapses to the seal, wordmark and menu. Cards stack. Ribbon crops to the right. |
| Tablet | 640 to 1023 px | Two columns for cards. Hero 56 px. Gutters 40 px. Evidence card stacks below the stats. |
| Desktop | 1024 to 1439 px | Full 12 column grid. Hero 76 px. Gutters 60 px. |
| Wide | 1440 px and up | Max width 1200 px. Hero 88 px. Gutters 80 px. Ribbon bleeds to the viewport edge. |

### Touch Targets

Minimum 44 by 44 px. Recommended 48 by 48 px. Keep 8 px between adjacent targets. The mobile menu button is 48 by 48 px. The close button is 48 by 48 px. Never make a text link the only way to dismiss a critical state.

### Collapsing Strategy

The hero stacks copy above the ribbon. The ribbon becomes a 60 percent height crop, not a background behind the text. Cards become full width. The evidence table becomes a vertical list with the hash first and the chain second. The footer engraving keeps its full width and loses height before it loses detail. The seal stays square. The wordmark never wraps. The Figma reference frames are grouped on the Mobile / Flow board at 390 px.

## 9. Agent Prompt Guide

### Quick Color Reference

- Stage: `#08070A`
- Panel: `#141019`
- Page: `#F7F4EC`
- Card: `#FBF9F4`
- Primary text on dark: `#F7F4EC`
- Primary text on light: `#08070A`
- Secondary text on dark: `#B8B1A7`
- Secondary text on light: `#6D6862`
- System accent: `#7C3AED`
- Renewal point: `#FB7185`
- Warm ribbon: `#FDBA74`
- Border on dark: `#2A2430`
- Border on light: `#E4DED3`
- Active: `#9FE3C0`
- Due: `#F5C26B`
- Danger: `#FF7A6B`

### Iteration Guide

1. Always use `#08070A` for dark sections and `#F7F4EC` for light sections. Never use pure black or pure white as a page background.
2. Always set the hero headline in Editorial New at 96 px, line height 92 px, tracking -3 percent. Use the Figma fallback Instrument Serif only in the design file.
3. Always set body copy in Satoshi at 16 px, line height 26 px. Use DM Sans only in the design file.
4. Always set labels in Georama Medium at 12 px, uppercase, tracking 10 percent.
5. Always use `#FB7185` for the coral point and for the single most important critical state on the view.
6. Always keep the logo in one color. The seal and the wordmark share the same color.
7. Always keep 0.5x the seal size as clearspace. Never place the logo on a busy image without a solid field.
8. Always use a 1 px hairline border instead of a shadow.
9. Always pair a status color with a word and a shape.
10. Always show the chain, the transaction hash and the expiry for every proof row.
11. Always let the ribbon bleed off the edge. Never frame it in a card.
12. Always write testnet and unaudited on the page. Never imply mainnet, insurance or custody.
