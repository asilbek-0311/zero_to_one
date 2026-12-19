"""
Cut the steam out of a generated clip and turn it into a small seamless loop.

  uv run --no-project --with pillow --with numpy python design/motion/steam.py clip.mp4 public/media/steam.mp4

The clip (Higgsfield, Seedance 2.5, 1:1) starts on our own plov render on a flat
dark background. Only the vapour is kept: white on black, so the page can lay it
over the original picture with `mix-blend-mode: screen`. The dish itself is never
taken from the clip.
"""
import pathlib
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
START, LOOP, BLEND = 26, 120, 44  # frames at 24 fps: first one used, loop length, cross-fade
TOP, GAIN = 0.5, 1.15  # keep this share of the height; brightness of the vapour
OUT_WIDTH = 480


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def food_mask(size):
    """1 where the dish is, placed as in the start frame (84% wide, 40/1080 from the bottom)."""
    dish = Image.open(ROOT / "src/assets/3d/plov.webp").convert("RGBA")
    w = int(size * 0.84)
    dish = dish.resize((w, round(dish.height * w / dish.width)), Image.LANCZOS)
    a = Image.new("L", (size, size), 0)
    a.paste(dish.getchannel("A"), ((size - w) // 2, size - dish.height - round(40 * size / 1080)))
    a = a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(5))
    return np.asarray(a, np.float32) / 255


def main(clip, out):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-v", "error", "-i", clip, f"{tmp}/%03d.png"], check=True)
        files = sorted(pathlib.Path(tmp).glob("*.png"))[START - 1 : START - 1 + LOOP + BLEND]
        assert len(files) == LOOP + BLEND, "clip too short"
        lum = np.stack([np.asarray(Image.open(f).convert("L"), np.float32) for f in files])
    size = lum.shape[2]
    floor = float(np.percentile(lum[:, : size // 8, : size // 10], 50)) + 3  # background plus codec noise
    steam = np.clip((lum - floor) / (255 - floor), 0, 1) * (1 - food_mask(size))

    h = int(size * TOP) // 2 * 2
    y, x = np.linspace(0, 1, h)[:, None], np.linspace(0, 1, size)[None, :]
    edges = smooth(y / 0.5) * smooth(x / 0.2) * smooth((1 - x) / 0.25) * smooth((1 - y) / 0.06)
    steam = steam[:, :h] * edges * GAIN

    loop = steam[:LOOP].copy()
    for i in range(BLEND):
        w = smooth(np.float32(i / BLEND))
        loop[i] = steam[i] * w + steam[LOOP + i] * (1 - w)

    ow, oh = OUT_WIDTH, round(OUT_WIDTH * h / size / 2) * 2
    ff = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{size}x{h}", "-r", "24", "-i", "-",
         "-vf", f"scale={ow}:{oh}:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-profile:v", "main", "-preset", "veryslow",
         "-crf", "27", "-an", "-movflags", "+faststart", "-map_metadata", "-1", out],
        stdin=subprocess.PIPE)
    for f in loop:
        ff.stdin.write((np.clip(f, 0, 1) * 255).round().astype(np.uint8).tobytes())
    ff.stdin.close()
    assert ff.wait() == 0
    print(out, f"{ow}x{oh}", f"{pathlib.Path(out).stat().st_size // 1024} KB", "peak", round(float(loop.max()), 2))


main(*sys.argv[1:3])
