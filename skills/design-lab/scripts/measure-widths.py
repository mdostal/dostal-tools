"""Measure the advance width (in em) of every row of text in a text-prints spec, per face, so text-prints.mjs can size
each line exactly without a browser.

    python3 -I measure-widths.py <spec.json> <widths.json>

Reads the same spec.json as text-prints.mjs (font paths relative to it). Rerun whenever a row's text or a font changes.
"""
import json
import os
import sys

from PIL import ImageFont

spec_path, out_path = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path))
here = os.path.dirname(os.path.abspath(spec_path))
fonts = spec["fonts"]
faces = {"Display": fonts["display"], "Setup": fonts.get("setup", fonts["display"])}
if fonts.get("mono"):
    faces["Mono"] = fonts["mono"]
texts = {row[1] for item in spec["items"].values() for row in item["rows"]}
out = {}
for name, f in faces.items():
    ft = ImageFont.truetype(os.path.join(here, f), 100)
    out[name] = {t: ft.getlength(t) / 100 for t in texts}
json.dump(out, open(out_path, "w"), indent=1)
print(len(texts), "texts,", len(faces), "faces")
