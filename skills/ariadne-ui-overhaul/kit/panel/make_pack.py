"""Build a judge pack from an Ariadne run set: PNG screenshots (one per distinct route+viewport, most complex first),
the digest markdown, a contrast summary and the walkthroughs. Usage: make_pack.py <desktopRun> <mobileRun> <outDir> [maxShots]"""
import json, sys, os, shutil
from PIL import Image
d_run, m_run, out = sys.argv[1:4]; cap = int(sys.argv[4]) if len(sys.argv) > 4 else 14
os.makedirs(out + '/screens', exist_ok=True)
lines = []
for vp, run in (('desktop', d_run), ('mobile', m_run)):
    g = json.load(open(run + '/graph.json'))
    states = g['states'] if isinstance(g['states'], list) else list(g['states'].values())
    seen = {}
    for st in states:
        vis = [c for c in st.get('controls', []) if c.get('visibility') != 'hidden']
        key = st['route'] + '|' + '|'.join(st.get('dialogs') or []) + '|' + '|'.join(st.get('selectedTabs') or [])
        if key in seen: continue
        seen[key] = (st, len(vis))
    picked = sorted(seen.values(), key=lambda t: (t[0]['depth'], -t[1]))[: cap // 2 + 2]
    for st, nvis in picked:
        src = f"{run}/screens/{st['id']}.webp"
        if not os.path.exists(src): continue
        im = Image.open(src).convert('RGB')
        w, h = im.size
        if h > 4000: im = im.crop((0, 0, w, 4000))
        name = f"{vp}-{st['route'].strip('/').replace('/', '_') or 'home'}-{st['id'][:6]}.png"
        im.save(f"{out}/screens/{name}")
        lines.append(f"- screens/{name}: {vp} route `{st['route']}` heading {st['headings'][:3]} dialogs {st.get('dialogs')} — {nvis} visible controls, {st.get('wordCount')} words, page height {st.get('pageHeight')}px")
open(out + '/SCREENS.md', 'w').write('# Screens\n' + '\n'.join(lines) + '\n')
for f in ('measures.md',):
    p = d_run + '/' + f
    if os.path.exists(p): shutil.copy(p, out + '/measures-desktop.md')
    p = m_run + '/' + f
    if os.path.exists(p): shutil.copy(p, out + '/measures-mobile.md')
print(out, len(lines), 'screens')
