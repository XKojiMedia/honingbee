# Honingbee design guide

## Idea
*Honing* is Dutch for honey; in English, to hone is to sharpen. Honingbee is warm and precise: small, steady work that adds up.
The mark is one honeycomb cell that doubles as a bee's body.

## Logo
| File | Use |
|---|---|
| logo-horizontal.svg | Default, on light backgrounds |
| logo-horizontal-dark.svg | On Ink or dark photography |
| mark.svg | Tight spaces where the name is already clear |
| wordmark.svg | When the mark already appears nearby |
| mark-mono-ink.svg / mark-mono-white.svg | One-color printing, engraving |
| app-icon.svg, favicon.svg | App stores, browser tabs |

- Clear space: at least one stripe-gap-stripe height (about 1/4 of the mark) on all sides.
- Minimum size: mark 24 px, horizontal logo 120 px wide. Below 24 px use the favicon.
- Don't stretch, rotate, recolor, outline or add shadows. Don't retype the wordmark; use the file.

## Color
| Name | Hex | Role |
|---|---|---|
| Honey | #FFB81C | Primary actions, mark |
| Ink | #24163A | Text, dark surfaces |
| Amber | #9A5B00 | Links and accent text on light |
| Wax | #FFF0C2 | Highlights, selected rows |
| Wing | #BFD7FF | Informational accents |
| Paper | #FFFCF5 | Page background |

Proportion: about 70% Paper, 20% Ink, 10% Honey and accents.
Contrast: Ink on Paper 16.4:1, Ink on Honey 9.7:1, Amber on Paper 5.3:1.
**Never set Honey text on Paper (1.7:1).**

## Type
- Display: Bricolage Grotesque 700 (headings, big numbers).
- UI and body: Figtree 400/500/600.
- Scale (px / line height): 48/52, 32/38, 24/30, 20/28, 16/24, 14/20.
- Sentence case everywhere. Both fonts are free under the SIL Open Font License.

## UI
- 4 px spacing grid. Radius: 8 px controls, 14 px cards.
- Primary button: Honey fill, Ink text. One per view. Secondary: Ink 1 px border.
- Focus: 2 px outline in var(--text), 2 px offset.
- Separate with borders and space; use shadows only for overlays.
- Hexagons belong to the logo and avatars, not every card.

## Voice
Plain, friendly, specific. Say what happened and what to do next. At most one bee pun per page, never in errors.
- Yes: "Invite sent to Sam."
- No: "Buzz buzz! Your invite has taken flight!"
