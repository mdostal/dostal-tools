"""Build a tap-to-pick review page from a page spec: shrink every image to WebP, attach the judge tallies, and inject
it all into the template.

    python3 -I build-page.py <page.json> <outDir> [--template ../template/page-template.html]

Writes <outDir>/index.html, <outDir>/img/*.webp and <outDir>/files.json (the map to pass as the Artifact tool's
`files`). Image paths in page.json are relative to page.json.

page.json:
{
  "title": "Sayings lineup: second pass",
  "lede": "What the page is for, what changed, how to pick. Picks save as you tap.",
  "meta": "Pass 2 (date): 38 fixes, 11 redraws, same 90-trial panel. Scores drift between runs; read the notes.",
  "tally": "pass2/tally.json",            // optional: tally.py output for this pass
  "tally1": "pass1/tally.json",           // optional: the previous pass, for the "(pass 1: 7.2)" delta
  "garments": [ {"key": "adult", "label": "adult 12 in", "chestIn": 21, "printWIn": 12, "printHIn": 16, "color": "#1a1a1a", "ink": "dark"},
                {"key": "toddler", "label": "toddler 7 in", "chestIn": 13, "printWIn": 7, "printHIn": 8, "color": "#1a1a1a", "ink": "dark"} ],
  "cats": {"maker": "Maker and 3D printing"},
  "fields": [ {"name": "format", "label": "Make it as", "options": [["text", "Text only"], ["full", "Full print"], ["both", "Both"], ["skip", "Skip"]]},
              {"name": "audience", "label": "For", "options": [["kids", "Kids"], ["adults", "Adults"], ["both", "Both"]]} ],
  "tasks": [ {"id": "t1", "group": "Before launch", "text": "Approve the 30 picks", "detail": "Where, which account, why it matters"} ],
  "items": [ {"id": "s01", "n": 1, "cat": "maker", "title": "It's not a mess, it's a prototype.", "badge": "Kids-friendly",
              "options": [ {"key": "T", "label": "Text only", "garmentColors": {"toddler": "#ffcfd9"}, "garmentInks": {"toddler": "light"}, "img": {"dark": "text/s01-dark.png", "light": "text/s01-light.png"},
                            "prev": {"dark": "pass1/text/s01-dark.png", "light": "pass1/text/s01-light.png"},
                            "change": "Reset", "why": "Biggest words now: PROTOTYPE.", "tally": "s01-T"} ] } ]
}
"garmentColors"/"garmentInks" can sit on an item or on one option (the option wins); ink "dark" is the light-ink file
made for dark garments, "light" the dark-ink file for light garments.
An option's "tally" names its row in "tally" (and in "tally1" for the delta, unless "tally1" is given per option).
Leave "garments" out for decisions that are not garments; options then show flat.
"""
import glob
import json
import os
import sys

from PIL import Image

args = sys.argv[1:]
here_script = os.path.dirname(os.path.abspath(__file__))
template = os.path.join(here_script, "..", "template", "page-template.html")
if "--template" in args:
    i = args.index("--template")
    template = args[i + 1]
    del args[i:i + 2]
spec_path, OUT = args
here = os.path.dirname(os.path.abspath(spec_path))
spec = json.load(open(spec_path))
IMG = os.path.join(OUT, "img")
os.makedirs(IMG, exist_ok=True)
load = lambda p: json.load(open(os.path.join(here, p))) if p and os.path.exists(os.path.join(here, p)) else {}
t2, t1 = load(spec.get("tally")), load(spec.get("tally1"))


def webp(rel, w=760):
    """Shrink one image into img/ and return its page path. Keeps aspect; transparency survives."""
    if not rel:
        return None
    src = os.path.join(here, rel)
    name = "--".join(os.path.normpath(rel).split(os.sep)[-3:]).rsplit(".", 1)[0] + ".webp"
    dst = os.path.join(IMG, name)
    if not (os.path.exists(dst) and os.path.getmtime(dst) > os.path.getmtime(src)):
        im = Image.open(src).convert("RGBA")
        im.thumbnail((w, w * 2))
        im.save(dst, "WEBP", quality=82, method=6)
    return f"img/{name}"


def imgs(v):
    if isinstance(v, dict):
        return {k: webp(p) for k, p in v.items()}
    return webp(v)


items = []
for it in spec["items"]:
    opts = []
    for o in it["options"]:
        row = dict(o)
        row["img"], row["prev"] = imgs(o.get("img")), imgs(o.get("prev"))
        tid = o.get("tally")
        row["t"] = t2.get(tid) if tid else None
        prev_id = o.get("tally1", tid)
        row["t1"] = t1.get(prev_id) if prev_id and o.get("change", "kept") != "kept" else None
        row.pop("tally", None)
        row.pop("tally1", None)
        opts.append(row)
    items.append({**it, "options": opts})

data = {k: v for k, v in spec.items() if k not in ("items", "tally", "tally1")}
data["items"] = items
data.setdefault("fields", [])
payload = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
html = open(template).read()
assert "/*DATA*/null" in html, "template has no /*DATA*/null placeholder"
html = html.replace("/*DATA*/null", payload)
html = html.replace("<title>Design Picks</title>", f"<title>{spec.get('pageTitle', 'Design Picks')}</title>", 1)
open(os.path.join(OUT, "index.html"), "w").write(html)
files = {f"img/{os.path.basename(f)}": os.path.join(OUT, "img", os.path.basename(f)) for f in glob.glob(IMG + "/*")}
json.dump(files, open(os.path.join(OUT, "files.json"), "w"), indent=1)
size = sum(os.path.getsize(f) for f in glob.glob(IMG + "/*")) / 1e6
print("items", len(items), "images", len(files), "MB", round(size, 1), "->", os.path.join(OUT, "index.html"))
