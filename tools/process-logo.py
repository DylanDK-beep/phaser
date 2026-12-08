"""Create web-ready transparent logo files from the original black-background logo.

Usage: python3 tools/process-logo.py
Reads brand/phaser-logo-original-dark.png, writes src/assets/img/logo/*.
The original artwork and proportions are preserved: black is converted to
transparency (luminance key) and the image is trimmed to its content.
"""
from pathlib import Path
from PIL import Image
import numpy as np

root = Path(__file__).resolve().parent.parent
src = root / "brand" / "phaser-logo-original-dark.png"
out = root / "src" / "assets" / "img" / "logo"
out.mkdir(parents=True, exist_ok=True)

im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
mx = im.max(axis=2)
T = 48.0  # pixels brighter than this are fully opaque
alpha = np.clip((mx - 6) / (T - 6), 0, 1)
# un-premultiply against black so dim edge pixels keep their colour
safe = np.where(alpha > 0, alpha, 1)[..., None]
rgb = np.clip(im / safe, 0, 255)
rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(rgba, "RGBA")
bbox = img.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
pad = 6
bbox = (max(bbox[0]-pad,0), max(bbox[1]-pad,0), min(bbox[2]+pad,img.width), min(bbox[3]+pad,img.height))
img = img.crop(bbox)
print("trimmed size", img.size)
for w in (240, 480, 960):
    h = round(img.height * w / img.width)
    r = img.resize((w, h), Image.LANCZOS)
    r.save(out / f"phaser-logo-{w}.webp", "WEBP", quality=90, method=6)
    r.save(out / f"phaser-logo-{w}.png", "PNG", optimize=True)
print("ratio", img.width / img.height)
