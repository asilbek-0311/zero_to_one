# Joyband 3D objects

Every 3D picture on the site is modelled in code and rendered with Blender, so
we own them and can change any of them.

- `kit.py` - materials, rounded shapes, studio light, automatic camera framing
- `objects.py` - one function per object (`plov`, `teapot`, `table`, ...)
- `build.py` - renders to `src/assets/3d/<name>.webp` with a transparent background

Blender does not need to be installed: the official `bpy` package is fetched by uv.

```bash
# everything
uv run --no-project --python 3.11 --with bpy --with pillow python design/3d/build.py
# one object, quick preview into design/3d/out
uv run --no-project --python 3.11 --with bpy --with pillow python design/3d/build.py --draft plov
```

Some objects move on the page. `LAYERS` in `build.py` renders their parts with
the same camera and light, so they stack exactly (`phone-screen`, `phone-bubble`).

Rules: never stretch, recolour or crop a render; scale it proportionally and
put it on a tile from the palette. To add an object, write a function in
`objects.py`, add its camera to `SET` in `build.py`, then register the file in
`src/components/art/objects.ts`.
