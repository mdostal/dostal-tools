"""Tally a judge-panel run: per candidate, the mean score, keep votes, toddler-ok votes, a spelling verdict from the two
transcribing lenses, and the defects every lens cited.

    python3 -I tally.py <manifest.json> <judging.json> <tally.json> [--redo <judging-redo.json>]

--redo merges a recheck (judge-panel.mjs run with ONLY=...): every candidate the recheck scored takes the recheck's
verdicts instead of the first run's.

Spelling compares the transcribed words with the item's "expect" text:
  ok           every word, in order, nothing else
  punctuation  same words, a period or comma differs
  extra        every expected word in order, plus words that were not asked for
  misspelled   anything else
One reader's slip is noise, so the verdict is the more lenient of the two readings. A print is only "misspelled" when
both transcribers disagree with the expected text. Treat "misspelled" as keep=false whatever the score says.
"""
import collections
import json
import re
import sys

args = sys.argv[1:]
redo_path = None
if "--redo" in args:
    i = args.index("--redo")
    redo_path = args[i + 1]
    del args[i:i + 2]
manifest_path, judging_path, out_path = args

M = json.load(open(manifest_path))
TRANSCRIBERS = set(M.get("transcribers", ["text-accuracy", "proofreader"]))
TODDLER = M.get("toddlerLens", "toddler-legibility")
QUIET = set(M.get("quietLenses", ["consistency"]))  # lenses whose defects are too generic to list per candidate
# candidate id -> expected text
expect = {}
for items in M["groups"].values():
    for it in items:
        for cid in it["candidates"]:
            expect[cid] = it.get("expect")


def norm(t):
    t = t.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').lower()
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9'\". :,\-]", " ", t)).strip()


def words(t):
    return re.sub(r"[^a-z0-9.]", " ", norm(t).replace("'", "")).split()


def cand(name):
    """Match a judge's "file" field to a manifest candidate id (judges sometimes add an extension or a prefix)."""
    s = str(name).strip()
    if s in expect:
        return s
    s = re.sub(r"\.(jpe?g|png|webp)$", "", s)
    if s in expect:
        return s
    for cid in sorted(expect, key=len, reverse=True):
        if cid in s:
            return cid
    return None


J = json.load(open(judging_path))
results = J["results"]
redo_ids = set()
if redo_path:
    R = json.load(open(redo_path))["results"]
    redo_ids = {cand(x.get("file", "")) for r in R for x in r.get("scores", [])} - {None}
    results = [dict(r, scores=[x for x in r.get("scores", []) if cand(x.get("file", "")) not in redo_ids]) for r in results] + R

rows = collections.defaultdict(lambda: {"scores": [], "keep": 0, "n": 0, "toddler": [0, 0], "reads": [], "defects": []})
for r in results:
    for s in r.get("scores", []):
        f = cand(s.get("file", ""))
        if not f:
            continue
        row = rows[f]
        row["scores"].append(float(s.get("score") or 0))
        row["n"] += 1
        row["keep"] += 1 if s.get("keep") else 0
        if r["lens"] == TODDLER:
            row["toddler"][1] += 1
            row["toddler"][0] += 1 if s.get("toddler_ok") else 0
        if r["lens"] in TRANSCRIBERS:
            row["reads"].append(str(s.get("text_read", "")))
        for d in s.get("defects") or []:
            row["defects"].append([r["lens"], str(d)])


def verdict(read, exp):
    a, b = words(read), words(exp)
    if a == b:
        return "ok"
    strip = lambda ws: [w.strip(".") for w in ws if w.strip(".")]
    if strip(a) == strip(b):
        return "punctuation"
    it = iter(strip(a))
    if all(w in it for w in strip(b)):
        return "extra"  # every expected word, in order, plus extra words
    return "misspelled"


ORDER = ["ok", "punctuation", "extra", "misspelled"]
out = {}
for f, row in rows.items():
    exp = expect.get(f)
    if exp:
        vs = [verdict(rd, exp) for rd in row["reads"]]
        spelling = min(vs, key=ORDER.index) if vs else "unread"
    else:
        spelling = None  # nothing to spell-check
    out[f] = {
        "mean": round(sum(row["scores"]) / max(1, len(row["scores"])), 2),
        "keep": row["keep"],
        "n": row["n"],
        "toddler": row["toddler"],
        "rechecked": f in redo_ids,
        "spelling": spelling,
        "reads": row["reads"],
        "defects": [d for d in row["defects"] if d[0] not in QUIET][:40],
    }
json.dump(out, open(out_path, "w"), indent=1, ensure_ascii=False)
for f in sorted(out):
    o = out[f]
    flag = "" if o["spelling"] in ("ok", None) else f"  <- {o['spelling']}: {o['reads']}"
    print(f, o["mean"], f"keep {o['keep']}/{o['n']}", "toddler", o["toddler"], o["spelling"] or "-", flag)
