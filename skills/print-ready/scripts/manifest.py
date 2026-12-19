"""Write manifest.json for a print-ready folder: one row per file with its wording, pixel size, print size at 300 dpi,
status and the check notes, so whoever uploads the files knows exactly what each one is and that it was verified.

    python3 -I manifest.py <printReadyDir> <review.json>

review.json is what you recorded while checking each file (paths relative to printReadyDir):
{
  "s01-A": {"item": 1, "text": "It's not a mess, it's a prototype.", "variant": "A", "path": "illustrated/s01-A.png",
            "status": "ok", "note": "4K re-render of the approved pass-2 art, green key + cleanup; wording and characters
            checked against the approved image; clean on black and white"},
  "s07-B": {"item": 7, "text": "...", "variant": "B", "path": null, "status": "failed", "note": "2 redos still changed the
            wording; needs a human decision"}
}
status is "ok" only when the wording matches the approved art, the file is clean on black and on white, and the size
is right. Anything else ("failed", "needs-review") stays in the manifest with its reason, never silently dropped.
"""
import collections
import json
import os
import sys

from PIL import Image

P, review_path = sys.argv[1], sys.argv[2]
REV = json.load(open(review_path))
rows = []
for key, r in REV.items():
    path = r.get("path")
    full = os.path.join(P, path) if path else None
    px = list(Image.open(full).size) if full and os.path.exists(full) else None
    if r.get("status") == "ok" and not px:
        r = dict(r, status="missing", note=f"marked ok but {path} does not exist")
    rows.append({
        "id": key,
        "item": r.get("item"),
        "text": r.get("text"),
        "variant": r.get("variant"),
        "path": path if px else None,
        "px": px,
        "inchesAt300dpi": [round(px[0] / 300, 1), round(px[1] / 300, 1)] if px else None,
        "status": r.get("status", "needs-review"),
        "note": r.get("note", ""),
    })
json.dump(rows, open(os.path.join(P, "manifest.json"), "w"), indent=1, ensure_ascii=False)
print(collections.Counter(r["status"] for r in rows), "->", os.path.join(P, "manifest.json"))
