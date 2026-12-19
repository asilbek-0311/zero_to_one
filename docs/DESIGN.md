# Joyband design rules

How every screen should look. The tokens live in `src/app/globals.css`.

## The style in five lines

1. Light, calm and appetising: sage-white page, white cards, big simple text.
2. Balance 60 / 30 / 10: white and sage, then lime and the tile colours, then black.
3. Lime means "the main thing" or "yours, happening now". One large lime block per screen.
4. Coal (black) means an action or a fact: buttons, the chosen day, a seated table.
5. One thought per block. A number instead of a paragraph, an object instead of a description.

## Colour

| Token | Hex | Use |
|---|---|---|
| `canvas` | `#eef0e7` | page background |
| `surface` | `#ffffff` | cards |
| `tile` | `#f3f4ee` | chips, time slots, anything waiting |
| `line` | `#e6e8de` | thin separators |
| `ink` / `ink-2` / `muted` | `#111210` / `#34382e` / `#62665a` | text |
| `coal` | `#111210` | buttons, chosen state |
| `lime` | `#e7fe54` | the one main block, active state |
| `olive` | `#4c5a1c` | links and small accents on white |
| `art-*` | lime, wood, teal, sage | tiles under 3D objects only |

- Never white text on lime, and never lime text on a light background.
- Status is always a word plus a calm colour; problems use orange (`alert`). No plain red or green for good and bad.
- No gradients.

## Type

One family, Onest. Use `type-display`, `type-h1`, `type-h2`, `type-h3`. Sentence case only,
no capitals, no monospace, no emoji, and no "·" or "|" between words: write a normal phrase
or use a second line. Keep 20% spare width, Uzbek is longer than Russian.

## Shape and depth

- Radius: 40 large panel, 28 card, 22 button and field, full for pills and days.
- Cards have no shadow. Only 3D objects and floating bars do.
- No glass, no blur, no dashed outlines, no coloured stripe on one side of a card.

## Logo

- Files: `design/logo` (SVG, plus square 1:1 PNGs for Telegram and Instagram: `joyband-icon-1x1.png`, `joyband-logo-1x1.png`). In code: `Logo`, `LogoMark`, `Wordmark` from `src/components/ui/Logo.tsx`.
- "Joy band" means "this place is taken": the J is a sofa seen from above hugging a round table, the clover is four seats, the filled "o" is the same table.
- On black use the inverted version (lime clover, black J). Never stretch it, recolour it or add effects. Not smaller than 20 px high; below that use the square icon.

## Pictures

- 3D objects come from `design/3d` and sit on a tile. Never stretch, crop or recolour them.
- Icons are Lucide outlines, 2 to 2.2 px stroke, in the text colour.
- No stock photos. A restaurant without photos gets the dish of its cuisine.

## Numbers

`180 000 so'm` / `180 000 сум`: space between thousands, currency after the number.

## Motion

Fade and rise by 24 px, 300 to 420 ms, 80 ms apart. Nothing spins or flies in.
One living detail per section at most: steam over the plov on the home page, the message popping out of the phone in "three steps". How they are made: `design/motion`.
Generated video is never used for dishes, people or restaurants, only for movement over our own pictures.
Everything switches off with "reduce motion".
