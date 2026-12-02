"""Second pass, assembly step: build the pass-2 candidate set from fixes.json, the work folder and your picks.

    python3 -I assemble.py <fixes.json> <workDir> <outDir> [--choices choices.json]

For every slot in fixes.json "slots": the edited image if there is one, else the picked redraw take, else the pass-1
image as it was. Writes <outDir>/<slot>.png and <outDir>/changes.json ({slot: "kept" | "edited" | "redrawn"}).

choices.json is what you decided by eye on the before/after sheets:
  {"s04-B": "r1"}     use redraw take 1 (default is r0)
  {"s09-A": "keep"}   the fix did not land: force the slot back to pass 1 (rollback)
Rerun it after every change to choices.json; it only copies files.
"""
import json
import os
import shutil
import sys

args = sys.argv[1:]
choices = {}
if "--choices" in args:
    i = args.index("--choices")
    if os.path.exists(args[i + 1]):
        choices = json.load(open(args[i + 1]))
    del args[i:i + 2]
fixes_path, W, out = args
here = os.path.dirname(os.path.abspath(fixes_path))
fixes = json.load(open(fixes_path))
os.makedirs(out, exist_ok=True)
src = {}
for slot, orig in fixes["slots"].items():
    pick, how = os.path.join(here, orig), "kept"
    c = choices.get(slot)
    if c == "keep":
        pass
    elif slot in fixes.get("edit", {}) and os.path.exists(f"{W}/{slot}-e.png"):
        pick, how = f"{W}/{slot}-e.png", "edited"
    elif slot in fixes.get("regen", {}):
        t = c or "r0"
        if os.path.exists(f"{W}/{slot}-{t}.png"):
            pick, how = f"{W}/{slot}-{t}.png", "redrawn"
    shutil.copy(pick, os.path.join(out, f"{slot}.png"))
    src[slot] = how
json.dump(src, open(os.path.join(out, "changes.json"), "w"), indent=1)
print({k: sum(1 for x in src.values() if x == k) for k in ("kept", "edited", "redrawn")})
