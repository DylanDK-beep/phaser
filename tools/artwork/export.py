"""Export responsive web images from the rendered masters.

    python3 tools/artwork/export.py
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[2]
masters = Path(__file__).resolve().parent / "masters"
img_out = root / "src" / "assets" / "img"
pub = root / "public"
img_out.mkdir(parents=True, exist_ok=True)

sets = {
    "hero": ([768, 1280, 1920, 2560], 1280),
    "blueprint": ([800, 1400, 2000], 1400),
    "shadowboard": ([640, 1000, 1400], 1000),
    "streaks": ([1200, 2000], 1200),
}
for name, (widths, jpg_w) in sets.items():
    m = Image.open(masters / f"{name}.png").convert("RGB")
    for w in widths:
        h = round(m.height * w / m.width)
        r = m.resize((w, h), Image.LANCZOS)
        r.save(img_out / f"{name}-{w}.avif", "AVIF", quality=55, speed=4)
        r.save(img_out / f"{name}-{w}.webp", "WEBP", quality=74, method=6)
        if w == jpg_w:
            r.save(img_out / f"{name}-{w}.jpg", "JPEG", quality=78, optimize=True, progressive=True)
    print(name, m.size)

Image.open(masters / "og.png").convert("RGB").save(pub / "og-image.jpg", "JPEG", quality=85, optimize=True, progressive=True)
icon = Image.open(masters / "icon.png").convert("RGBA")
for size, fname in [(180, "apple-touch-icon.png"), (192, "icon-192.png"), (512, "icon-512.png"), (32, "favicon-32.png")]:
    icon.resize((size, size), Image.LANCZOS).save(pub / fname, "PNG", optimize=True)
icon.save(pub / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("done")
