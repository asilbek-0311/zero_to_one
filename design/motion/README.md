# Moving pictures

Two small movements on the home page. The pictures themselves are always our own
3D renders (`design/3d`); movement is only laid on top.

## Steam over the plov

`public/media/steam.mp4`, 480 x 240, a 5 second loop, about 31 KB. White vapour
on black; `src/components/art/Steam.tsx` lays it over the still picture with
`mix-blend-mode: screen`. Remade from `steam-source.mp4` with:

```bash
uv run --no-project --with pillow --with numpy python design/motion/steam.py design/motion/steam-source.mp4 public/media/steam.mp4
```

The source clip was generated on Higgsfield (Seedance 2.5, 1:1, 8 s, 480p,
24 credits) from our plov render on `#111210`. Only the vapour is used: the dish
in the clip changes colour, so it is cut out. Prompt:

> Locked camera, static shot of a plate of food that has just been served. Real
> steam like in macro food photography: one wide, very thin, irregular veil of
> water vapour lifts off the whole surface of the rice and meat, uneven and
> broken, slowly folding and drifting a little to the right, getting thinner and
> disappearing high above the plate. It looks like natural vapour lit softly from
> the side, low contrast, mostly transparent. The vapour is already there from
> the first second and stays constant until the end. The plate, rice, meat,
> garlic and flat plain background stay perfectly still and unchanged. Real-time
> speed.

Asking for "two or three wisps" gave little mushroom shapes that look generated.

## Message popping out of the phone

No video: `phone-screen.webp` and `phone-bubble.webp` are two layers of the same
render (`LAYERS` in `design/3d/build.py`), moved by CSS in
`src/components/art/PhoneMessage.tsx`.
