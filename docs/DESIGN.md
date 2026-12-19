# Joyband design rules

How every screen should look. The tokens live in `src/app/globals.css`.

## The style in five lines

1. Light, soft and friendly: lilac-white page, white cards, big simple text.
2. Balance 60 / 30 / 10: white and lilac, then orchid and the tile colours, then plum.
3. Orchid means "the main thing" or "yours, happening now". One large orchid block per screen.
4. Plum means an action or a fact: buttons, the chosen day, a seated table.
5. One thought per block. A number instead of a paragraph, an object instead of a description.

## Colour

| Token | Hex | Use |
|---|---|---|
| `canvas` | `#f4eff3` | page background |
| `surface` | `#ffffff` | cards |
| `tile` | `#f2e7f1` | chips, time slots, anything waiting |
| `line` | `#ebe0ea` | thin separators |
| `ink` / `ink-2` / `muted` | `#2d2233` / `#55405c` / `#6f6175` | text |
| `plum` | `#45364b` | buttons, chosen state |
| `orchid` | `#de80db` | the one main block, active state |
| `violet` | `#874a88` | links and small accents on white |
| `art-*` | orchid, blue, teal, violet | tiles under 3D objects only |

- Never white text on orchid: only `ink` or `ink-2`.
- No red or green for good and bad. Status is always a word plus a calm colour; problems use hot pink (`alert`).
- No gradients.

## Type

One family, Onest. Use `type-display`, `type-h1`, `type-h2`, `type-h3`. Sentence case only,
no capitals, no monospace, no emoji, and no "·" or "|" between words: write a normal phrase
or use a second line. Keep 20% spare width, Uzbek is longer than Russian.

## Shape and depth

- Radius: 40 large panel, 28 card, 22 button and field, full for pills and days.
- Cards have no shadow. Only 3D objects and floating bars do.
- No glass, no blur, no dashed outlines, no coloured stripe on one side of a card.

## Pictures

- 3D objects come from `design/3d` and sit on a tile. Never stretch, crop or recolour them.
- Icons are Lucide outlines, 2 to 2.2 px stroke, in the text colour.
- No stock photos. A restaurant without photos gets the dish of its cuisine.

## Numbers

`180 000 so'm` / `180 000 сум`: space between thousands, currency after the number.

## Motion

Fade and rise by 24 px, 300 to 420 ms, 80 ms apart. Nothing spins or flies in.
Everything switches off with "reduce motion".
