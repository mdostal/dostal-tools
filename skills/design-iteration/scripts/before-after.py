"""Before/after sheet: each pass-2 work file next to its pass-1 original, two pairs per row, so you can eyeball whether
a fix landed before anything is re-judged.

    python3 -I before-after.py <fixes.json> <workDir> <out.png> [glob, default "*"]

e.g. before-after.py fixes.json work sheet-edits.png "*-e"   (edits only)
     before-after.py fixes.json work sheet-redraws.png "*-r*" (every redraw take)
"""
import glob
import json
import os
import sys

from PIL import Image, ImageDraw

fixes_path, W, out = sys.argv[1:4]
pat = sys.argv[4] if len(sys.argv) > 4 else "*"
here = os.path.dirname(os.path.abspath(fixes_path))
slots = json.load(open(fixes_path))["slots"]
fs = sorted(f for f in glob.glob(f"{W}/{pat}.png"))
pairs = []
for f in fs:
    name = os.path.basename(f)[:-4]
    slot = name.rsplit("-", 1)[0]  # s04-B-r1 -> s04-B
    if slot in slots:
        pairs.append((name, os.path.join(here, slots[slot]), f))
tw, th, cols = 300, 375, 2
rows = max(1, (len(pairs) + cols - 1) // cols)
sheet = Image.new("RGB", (cols * 2 * tw, rows * (th + 24)), (40, 40, 40))
d = ImageDraw.Draw(sheet)
for k, (name, orig, new) in enumerate(pairs):
    x, y = (k % cols) * 2 * tw, (k // cols) * (th + 24)
    for j, p in enumerate([orig, new]):
        im = Image.open(p).convert("RGB")
        im.thumbnail((tw - 4, th - 4))
        sheet.paste(im, (x + j * tw + 2, y + 22))
    d.text((x + 4, y + 4), f"{name}   (left: pass 1, right: pass 2)", fill=(255, 220, 120))
sheet.save(out)
print(len(pairs), "pairs ->", out)
