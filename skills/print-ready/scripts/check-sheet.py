"""Show transparent print files on black and on white side by side, so leftover backdrop, fringes, specks and holes are
easy to see before a file ships.

    python3 -I check-sheet.py <out.png> <file.png> [<file.png> ...]

Each row: the file on near-black, the file on white, and a 4x zoom where the art first meets the background (top edge) on mid grey.
"""
import os
import sys

from PIL import Image, ImageDraw

out, files = sys.argv[1], sys.argv[2:]
tw, th = 360, 440
sheet = Image.new("RGB", (tw * 3, max(1, len(files)) * (th + 24)), (60, 60, 60))
d = ImageDraw.Draw(sheet)
for k, f in enumerate(files):
    im = Image.open(f).convert("RGBA")
    y = k * (th + 24)
    for j, bg in enumerate([(18, 18, 18, 255), (255, 255, 255, 255)]):
        t = im.copy()
        t.thumbnail((tw - 8, th - 8))
        tile = Image.new("RGBA", (tw - 8, th - 8), bg)
        tile.alpha_composite(t, ((tile.width - t.width) // 2, (tile.height - t.height) // 2))
        sheet.paste(tile.convert("RGB"), (j * tw + 4, y + 22))
    # Zoom on the first edge the art touches: where fringes and halos show.
    a = im.getchannel("A")
    box = a.getbbox() or (0, 0, im.width, im.height)
    zw, zh = (tw - 8) // 4, (th - 8) // 4
    ry = min(im.height - 1, box[1] + 8)
    xs = [x for x in range(box[0], box[2]) if a.getpixel((x, ry)) > 24]
    cx = xs[0] if xs else box[0]
    left, top = max(0, cx - zw // 2), max(0, ry - zh // 2)
    crop = im.crop((left, top, min(im.width, left + zw), min(im.height, top + zh)))
    crop = crop.resize((crop.width * 4, crop.height * 4), Image.NEAREST)
    tile = Image.new("RGBA", (tw - 8, th - 8), (128, 128, 128, 255))
    tile.alpha_composite(crop)
    sheet.paste(tile.convert("RGB"), (2 * tw + 4, y + 22))
    d.text((6, y + 4), f"{os.path.basename(f)}  {im.width}x{im.height}px  (black | white | 4x edge on grey)", fill=(255, 220, 120))
sheet.save(out)
print(len(files), "files ->", out)
