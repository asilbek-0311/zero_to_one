"""
Render the 3D set to transparent PNGs, then to WebP.

  uv run --no-project --python 3.11 --with bpy --with pillow python design/3d/build.py [name ...]

Options: --draft renders small and fast. Output: src/assets/3d/<name>.webp
"""
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import kit  # noqa: E402
import objects  # noqa: E402

# name -> camera overrides
SET = {
    "table": dict(elev=22, azim=-16),
    "cloche": dict(elev=16, azim=-20),
    "calendar": dict(elev=12, azim=-26),
    "bell": dict(elev=16, azim=-14),
    "armchair": dict(elev=18, azim=-32),
    "phone": dict(elev=8, azim=-28),
    "pin": dict(elev=16, azim=-24),
    "cake": dict(elev=20, azim=-14),
    "plate": dict(elev=52, azim=-14),
    # Cuisines, named after their taxonomy keys in src/lib/restaurants/presentation.ts.
    "plov": dict(elev=34, azim=-18),
    "teapot": dict(elev=22, azim=-8),
    "khinkali": dict(elev=30, azim=-12),
    "shashlik": dict(elev=40, azim=-14),
    "sushi": dict(elev=36, azim=-16),
    "simit": dict(elev=38, azim=-12),
    "pasta": dict(elev=34, azim=-14),
    "borscht": dict(elev=36, azim=-14),
    "croissant": dict(elev=34, azim=-10),
}

# Objects that move in parts: file name -> (group in objects.py, keep only it?).
# Every layer is cropped like the whole object, so they stack exactly.
LAYERS = {"phone": {"phone-screen": ("bubble", False), "phone-bubble": ("bubble", True)}}


def export(png, out, size, like=None):
    from PIL import Image
    im = Image.open(png).convert("RGBA")
    whole = Image.open(like or png).convert("RGBA")
    im = im.crop(whole.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(out, "WEBP", quality=88, method=6, alpha_quality=95)


def main():
    args = sys.argv[1:]
    draft = "--draft" in args
    names = [a for a in args if not a.startswith("--")] or list(SET)
    tmp = pathlib.Path(next((a.split("=", 1)[1] for a in args if a.startswith("--tmp=")), HERE / "out"))
    out = HERE.parents[1] / "src" / "assets" / "3d"
    tmp.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    if len(names) > 1:
        # A fresh process per object: Blender keeps GPU memory between renders and dies on long runs.
        flags = [a for a in args if a.startswith("--")]
        for name in names:
            subprocess.run([sys.executable, __file__, *flags, name], check=True)
        return
    for name in names:
        kit.reset()
        getattr(objects, name.replace("-", "_"))()
        png = tmp / f"{name}.png"
        layers = {tmp / f"{part}.png": spec for part, spec in LAYERS.get(name, {}).items()}
        kit.render(png, size=420 if draft else 1300, samples=40 if draft else 220, layers=layers, **SET[name])
        if not draft:
            export(png, out / f"{name}.webp", 900)
            for part in layers:
                export(part, out / f"{part.stem}.webp", 900, like=png)
        print("rendered", name, flush=True)


main()
