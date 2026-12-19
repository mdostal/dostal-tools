"""Make judge inputs: every candidate as a small JPEG (640 x 800 max), transparent art composited on the garment color
it will be shown on, so all candidates reach the judges the same way and a pass-2 run compares with pass 1.

    python3 -I prep-judge.py <outDir> <bgHex> <file.png> [<file.png> ...]
    e.g. prep-judge.py judge-in 151515 pass2/full/*.png text/*-dark.png

Output names are the input names with .jpg, so name the inputs after their candidate ids (s01-A.png -> s01-A.jpg).
"""
import os
import sys

from PIL import Image

out, bg_hex, files = sys.argv[1], sys.argv[2].lstrip("#"), sys.argv[3:]
bg = tuple(int(bg_hex[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
os.makedirs(out, exist_ok=True)
for f in files:
    im = Image.open(f).convert("RGBA")
    base = Image.new("RGBA", im.size, bg)
    base.alpha_composite(im)
    base = base.convert("RGB")
    base.thumbnail((640, 800))
    base.save(os.path.join(out, os.path.splitext(os.path.basename(f))[0] + ".jpg"), quality=85)
print(len(files), "->", out)
