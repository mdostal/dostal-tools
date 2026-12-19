#!/usr/bin/env python3
"""Write the design tokens (.pHive/brand/tokens.json) into the CSS of the hub page and the Pages site.

    scripts/sync-tokens.py           rewrite the token blocks
    scripts/sync-tokens.py --check   exit 1 if a block is out of date (used by the tests)

Each target holds one block between `tokens:start` and `tokens:end` comments. Everything else in the file is
hand-written and reads these variables.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS = ROOT / ".pHive" / "brand" / "tokens.json"
TARGETS = [ROOT / "hub" / "index.html", ROOT / "docs" / "styles.css"]
BLOCK = re.compile(r"(/\* tokens:start[^\n]*\*/\n).*?(/\* tokens:end \*/)", re.S)


def val(t, *path):
    for k in path:
        t = t[k]
    return t["$value"]


def css(t):
    c, light, dark = t["color"], t["color"]["light"], t["color"]["dark"]

    def colors(m, pad):
        names = ["bg", "panel", "line", "fg", "dim", "accent", "accent-fg", "accent-text", "good", "warn", "bad", "meter", "control"]
        rows = [f"--{n}: {m[n]['$value']};" for n in names]
        return "\n".join(pad + " ".join(rows[i:i + 5]) for i in range(0, len(rows), 5))

    ease = ", ".join(str(x) for x in val(t, "motion", "ease"))
    return (
        ":root {\n" + colors(light, "  ") + "\n"
        f"  --radius-control: {val(t, 'radius', 'control')}; --radius-card: {val(t, 'radius', 'card')}; --radius-pill: {val(t, 'radius', 'pill')};\n"
        f"  --sans: {val(t, 'font', 'sans')}; --mono: {val(t, 'font', 'mono')};\n"
        f"  --t-fast: {val(t, 'motion', 'fast')}; --t-base: {val(t, 'motion', 'base')}; --t-slow: {val(t, 'motion', 'slow')}; --ease: cubic-bezier({ease});\n"
        "}\n"
        # Dark follows the system unless the page pins a theme: <html data-theme="light|dark"> (the Pages site's toggle).
        "@media (prefers-color-scheme: dark) {\n  :root:not([data-theme=\"light\"]) {\n" + colors(dark, "    ") + "\n    color-scheme: dark;\n  }\n}\n"
        ":root[data-theme=\"dark\"] {\n" + colors(dark, "  ") + "\n  color-scheme: dark;\n}\n"
    )


def main():
    tokens = json.loads(TOKENS.read_text())
    block = css(tokens)
    stale = []
    for path in TARGETS:
        if not path.exists():
            continue
        text = path.read_text()
        new, n = BLOCK.subn(lambda m: m.group(1) + block + m.group(2), text)
        if n != 1:
            sys.exit(f"{path}: expected one tokens block, found {n}")
        if new != text:
            stale.append(path)
            if "--check" not in sys.argv:
                path.write_text(new)
    if "--check" in sys.argv and stale:
        sys.exit("out of date: " + ", ".join(str(p.relative_to(ROOT)) for p in stale) + " (run scripts/sync-tokens.py)")
    print("tokens in sync" if "--check" in sys.argv or not stale else "updated " + ", ".join(p.name for p in stale))


if __name__ == "__main__":
    main()
