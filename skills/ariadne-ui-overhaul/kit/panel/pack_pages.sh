#!/usr/bin/env bash
# pack_pages.sh <url> <packDir> <desktopRun> <mobileRun>: judge pack for a one-page site. Full-page shots
# (dark+light, desktop+mobile, reduced motion) sliced into readable chunks, plus both digests.
set -e
KIT=$(cd "$(dirname "$0")/.." && pwd); A=${ARIADNE_REPO:-/pantheon/code/ariadne}; P=$(realpath -m "$2"); mkdir -p "$P/screens"
(cd "$A" && scripts/env.sh node "$KIT/shot.mjs" "$1" "$P/full" > /dev/null)
python3 - "$P" <<'PY'
import sys, os
from PIL import Image
P = sys.argv[1]; lines = []
for vp, chunk in (('desktop', 1300), ('mobile', 1700)):
    for th in ('dark', 'light'):
        im = Image.open(f'{P}/full-{vp}-{th}.png').convert('RGB'); w, h = im.size; i = 0
        for y in range(0, h, chunk):
            n = f'screens/{vp}-{th}-{i:02d}.png'; im.crop((0, y, w, min(h, y + chunk))).save(f'{P}/{n}')
            lines.append(f'- {n}: {vp} {th} theme, page slice {y}-{min(h, y + chunk)}px of {h}px'); i += 1
        os.remove(f'{P}/full-{vp}-{th}.png')
open(f'{P}/SCREENS.md', 'w').write('# Screens (one long single-page site, sliced top to bottom)\n' + '\n'.join(lines) + '\n')
PY
cp "$3/measures.md" "$P/measures-desktop.md"; cp "$4/measures.md" "$P/measures-mobile.md"
echo "$(grep -c '' "$P/SCREENS.md") lines"
