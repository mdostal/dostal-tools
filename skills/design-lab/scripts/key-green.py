"""Design lab, step 4: key out the flat chroma-green background print-ready.mjs puts behind a shirt print.

    python3 -I key-green.py <in-green.png> <out.png>

Green connected to the image border (and enclosed pockets as saturated as the backdrop) becomes transparent, edges get
a soft alpha, and green spill on edge pixels is pulled back. Greens inside the art survive. The result is trimmed to the design and saved as RGBA,
ready for a print file. Run print-ready/scripts/cleanup.py after it, then look at the result on black and on white
before shipping it.
"""
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# The backdrop is chroma green, or magenta for designs that contain green (print-ready.mjs --magenta). Its "flat" color
# is really blotches of several shades. Key strength = how far the backdrop's channel(s) beat the others.
border_px = np.concatenate([im[:8].reshape(-1, 3), im[-8:].reshape(-1, 3), im[:, :8].reshape(-1, 3), im[:, -8:].reshape(-1, 3)])
bgc = np.median(border_px, axis=0)
magenta = bgc[0] > bgc[1] and bgc[2] > bgc[1]
dark = max(bgc) < 50  # near-black backdrop: only for prints that go on black garments, where keyed darks read as shirt
if dark:
    green = (95.0 - np.maximum(np.maximum(r, g), b)) * 2.0
elif magenta:
    green = np.minimum(r - g, b - g)
else:
    green = np.minimum(g - r, g - b)
# Background: greenish regions that touch the image border, plus enclosed pockets that are as saturated as the
# backdrop (letter counters, gaps between tail and body). Design greens inside the art (candles, trees) are
# enclosed and darker, so they stay.
greenish = green > 45
labels, count = ndimage.label(greenish)
edge_ids = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
background = np.isin(labels, list(edge_ids))
for i, sl in enumerate(ndimage.find_objects(labels), start=1):
    if i in edge_ids or sl is None:
        continue
    region = labels[sl] == i
    # A near-black backdrop scores at most ~140 here (max channel ~25), so enclosed backdrop on it (letter counters, the
    # inside of a neon sign or a coiled tail) needs a lower bar than chroma green; designs' own darks sit well below it.
    if np.median(green[sl][region]) > (110 if dark else 150):
        background[sl] |= region
# Soft edge: within the background, alpha follows greenness, so anti-aliased edge pixels blend instead of fringing.
alpha = np.where(background, 1.0 - np.clip((green - 45.0) / 60.0, 0.0, 1.0), 1.0)
# The backdrop's blotches leave wide half-transparent smears. A real anti-aliased edge is a pixel or two thick, so any
# half-transparent area thicker than that is backdrop: clear it.
partial = (alpha > 0) & (alpha < 0.95)
smear = ndimage.binary_dilation(ndimage.binary_opening(partial, structure=np.ones((7, 7))), iterations=2)
alpha = np.where(smear & background, 0.0, alpha)
# Faint leftovers outside the art: drop small low-alpha specks too.
alpha = np.where(alpha < 0.12, 0.0, alpha)
# Spill on the soft edge only: pull the backdrop's channel(s) back to neutral there.
edge = background & (alpha > 0)
if dark:
    g2 = g
elif magenta:
    r = np.where(edge, np.minimum(r, g + 10), r)
    b = np.where(edge, np.minimum(b, g + 10), b)
    g2 = g
else:
    g2 = np.where(edge, np.minimum(g, np.maximum(r, b)), g)
rgba = np.dstack([r, g2, b, alpha * 255.0]).clip(0, 255).astype(np.uint8)
result = Image.fromarray(rgba, "RGBA")
# Drop specks: anything nearly transparent becomes fully transparent, then trim to the design with a small margin.
a = np.asarray(result)[..., 3]
mask = Image.fromarray(np.where(a > 24, 255, 0).astype(np.uint8))
box = mask.getbbox()
if box is None:
    sys.exit(f"{src}: nothing left after keying")
pad = 24
box = (max(0, box[0] - pad), max(0, box[1] - pad), min(result.width, box[2] + pad), min(result.height, box[3] + pad))
result.crop(box).save(out, optimize=True)
print(out, result.crop(box).size)
