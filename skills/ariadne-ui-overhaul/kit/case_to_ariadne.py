#!/usr/bin/env python3
"""case_to_ariadne.py: turn one overhaul's evidence into an Ariadne site case (site/cases/cases.json format).

Every number on an Ariadne case card must be a figure id that resolves, with a source, in the case's numbers
file. This script copies the evidence to a stable place, writes the numbers file from it, and writes a case
entry whose tiles all point at real figure ids.

  case_to_ariadne.py --id gigradar --name "Gig Radar" --what "Job-search dashboard" \
      --scratch /pantheon/scratch/gigradar/ui-overhaul-1217 \
      --app app-pass1,app-pass2,pass3ship --pages pages-pass1,pages-pass2,pages-pass3 \
      --app-panel panel/app-pass1,panel/app-pass2,panel/app-pass3 \
      --pages-panel panel/pages-pass1,panel/pages-pass2,panel/pages-pass3 \
      [--case case-study.json] [--repo URL] [--pr URL] [--status draft|published] [--out DIR]

Evidence goes to /pantheon/shared/ariadne/cases/<id>/ (metrics.jsonl, panel cohort JSONs). Output:
<out>/numbers.json and <out>/case.json (default out: that same directory). Copy numbers.json to
site/cases/<id>/numbers.json in Ariadne and add case.json to site/cases/cases.json.
Panel figures are always marked simulated. Status stays "draft" until the PR has merged.
"""
import argparse, json, os, shutil, statistics as st, datetime

DIMS = ['clarity', 'flow_efficiency', 'visual_craft_motion', 'accessibility', 'delight_fun', 'would_recommend']
KEYS = ['states', 'meanComplexity', 'maxComplexity', 'heavyScreens', 'meanControls', 'maxControls',
        'contrastLight', 'contrastDark', 'deadEnds']
SHARED = '/pantheon/shared/ariadne/cases'

ap = argparse.ArgumentParser()
ap.add_argument('--id', required=True); ap.add_argument('--name', required=True); ap.add_argument('--what', default='')
ap.add_argument('--scratch', required=True)
ap.add_argument('--app', default=''); ap.add_argument('--pages', default='')
ap.add_argument('--app-panel', default=''); ap.add_argument('--pages-panel', default='')
ap.add_argument('--case'); ap.add_argument('--repo'); ap.add_argument('--pr')
ap.add_argument('--status', default='draft'); ap.add_argument('--out')
ap.add_argument('--tile', action='append', default=[], help='"label|beforeId|afterId|note"; repeatable, replaces the defaults')
ap.add_argument('--caveat', default='', help='extra caveat appended to the standard one (say what did NOT improve)')
ap.add_argument('--fig', action='append', default=[], help='extra figure "id|value|source" for numbers not in metrics.jsonl, e.g. route_compare.py output')
a = ap.parse_args()

dest = os.path.join(SHARED, a.id); os.makedirs(dest, exist_ok=True)
out = a.out or dest; os.makedirs(out, exist_ok=True)
split = lambda s: [x for x in s.split(',') if x]

# Evidence: metrics.jsonl and the panel folders, copied so the sources outlive the scratch dir.
mfile = os.path.join(a.scratch, 'metrics.jsonl')
shutil.copy2(mfile, os.path.join(dest, 'metrics.jsonl'))
rows = {}
for line in open(mfile):
    line = line.strip()
    if line:
        d = json.loads(line); rows[d['label']] = d

figs = []
def fig(fid, value, source):
    figs.append({'id': fid, 'value': value, 'source': source})

for surface, labels in (('app', split(a.app)), ('pages', split(a.pages))):
    for i, label in enumerate(labels, 1):
        if label not in rows: raise SystemExit(f'no metrics row labelled {label!r} in {mfile}')
        for vp in ('desktop', 'mobile'):
            m = rows[label].get(vp) or {}
            for k in KEYS:
                if k in m:
                    fig(f'{surface}.p{i}.{vp}.{k}', m[k], f'cases/{a.id}/metrics.jsonl: label {label}, {vp}.{k} (Ariadne digest)')
            if 'contrastLight' in m and 'contrastDark' in m:
                fig(f'{surface}.p{i}.{vp}.contrastFails', m['contrastLight'] + m['contrastDark'],
                    f'cases/{a.id}/metrics.jsonl: label {label}, {vp}.contrastLight + contrastDark')
            if m.get('flows') and None not in m['flows'].values():
                fig(f'{surface}.p{i}.{vp}.flowSteps', sum(m['flows'].values()),
                    f'cases/{a.id}/metrics.jsonl: label {label}, sum of {vp}.flows step counts')

def wilcoxon(x, y):
    import math
    d = [b - a_ for a_, b in zip(x, y) if b != a_]; n = len(d)
    if not n: return 0.0, 1.0
    r = sorted(range(n), key=lambda i: abs(d[i])); ranks = [0] * n; i = 0
    while i < n:
        j = i
        while j + 1 < n and abs(d[r[j + 1]]) == abs(d[r[i]]): j += 1
        for k in range(i, j + 1): ranks[r[k]] = (i + j) / 2 + 1
        i = j + 1
    wp = sum(rk for rk, v in zip(ranks, d) if v > 0)
    mu = n * (n + 1) / 4; sd = math.sqrt(n * (n + 1) * (2 * n + 1) / 24); z = (wp - mu) / sd
    return z, math.erfc(abs(z) / math.sqrt(2))

for surface, dirs in (('app', split(a.app_panel)), ('pages', split(a.pages_panel))):
    per_pass = []
    for i, d in enumerate(dirs, 1):
        src = os.path.join(a.scratch, d); rel = f'cases/{a.id}/panel/{surface}-p{i}'
        os.makedirs(os.path.join(dest, 'panel', f'{surface}-p{i}'), exist_ok=True)
        per = {}
        for n in range(1, 7):
            f = os.path.join(src, f'cohort-{n}.json')
            if not os.path.exists(f): continue
            j = json.load(open(f))
            # Scores only: judge rationales and friction quote the screenshots, which may show private data.
            slim = {'cohort': j.get('cohort', n), 'personas': [{k: p[k] for k in ['id', 'name'] + DIMS if k in p} for p in j['personas']]}
            json.dump(slim, open(os.path.join(dest, 'panel', f'{surface}-p{i}', f'cohort-{n}.json'), 'w'), indent=1)
            for p in j['personas']:
                per[int(p['id'])] = (n, st.mean(float(p[k]) for k in DIMS))
        if not per: raise SystemExit(f'no cohort JSONs in {src}')
        per_pass.append(per)
        v = [s for _, s in per.values()]
        tag = f'{rel}/cohort-*.json, SIMULATED 30-persona panel (mean of 6 dimensions, 1-10)'
        fig(f'panel.{surface}.p{i}.mean', round(st.mean(v), 2), tag)
        fig(f'panel.{surface}.p{i}.min', round(min(v), 2), tag)
        for n in range(1, 7):
            c = [s for (cn, s) in per.values() if cn == n]
            if c: fig(f'panel.{surface}.p{i}.c{n}.mean', round(st.mean(c), 2), tag)
    if len(per_pass) > 1:
        x, y = per_pass[0], per_pass[-1]; ids = sorted(set(x) & set(y))
        z, p = wilcoxon([x[i][1] for i in ids], [y[i][1] for i in ids])
        src = f'cases/{a.id}/panel/{surface}-p1 vs p{len(per_pass)}, paired Wilcoxon signed-rank (SIMULATED panel)'
        fig(f'panel.{surface}.wilcoxon.z', round(z, 2), src)
        fig(f'panel.{surface}.wilcoxon.p', float(f'{p:.2g}'), src)
        fig(f'panel.{surface}.improved', sum(1 for i in ids if y[i][1] > x[i][1]), src)

for x in a.fig:
    fid, val, src = x.split('|', 2)
    fig(fid, float(val) if val.replace('.', '', 1).lstrip('-').isdigit() else val, src)
ids = {f['id'] for f in figs}
numbers = {
    'about': f'Every figure the {a.name} case uses, with its source. Paths are relative to {os.path.dirname(SHARED)}/. '
             'Panel figures are SIMULATED: 30 invented personas role-played by a model; directional, not user research.',
    'generated': datetime.date.today().isoformat(),
    'figures': figs,
}
json.dump(numbers, open(os.path.join(out, 'numbers.json'), 'w'), indent=1)

# Case entry: tiles only for figures that exist.
def tile(label, before, after, note):
    return {'label': label, 'before': before, 'after': after, 'note': note} if before in ids and after in ids else None
last = lambda s: len(split(getattr(a, s)))
pa, pp = last('app'), last('pages')
default_tiles = [
    tile('Mean screen complexity, desktop', 'app.p1.desktop.meanComplexity', f'app.p{pa}.desktop.meanComplexity', '0 to 100, lower is calmer'),
    tile('Heaviest screen, phone', 'app.p1.mobile.maxComplexity', f'app.p{pa}.mobile.maxComplexity', 'max complexity, 390 px'),
    tile('Contrast failures, light + dark', 'app.p1.desktop.contrastFails', f'app.p{pa}.desktop.contrastFails', 'WCAG 2 and APCA, desktop'),
    tile('Simulated panel score', 'panel.app.p1.mean', f'panel.app.p{last("app_panel")}.mean', '30 personas, 1 to 10'),
    tile('Pages contrast failures, phone', 'pages.p1.mobile.contrastFails', f'pages.p{pp}.mobile.contrastFails', 'GitHub Pages site'),
]
tiles = [t for t in default_tiles if t][:4]
if a.tile:
    tiles = []
    for t in a.tile:
        lab, b, af, note = (t.split('|') + [''])[:4]
        if b not in ids or af not in ids: raise SystemExit(f'tile {lab!r}: unknown figure {b if b not in ids else af}')
        tiles.append({'label': lab, 'before': b, 'after': af, 'note': note})
cs = json.load(open(a.case)) if a.case and os.path.exists(a.case) else {}
case = {
    'id': a.id, 'status': a.status, 'name': a.name, 'what': a.what or cs.get('oneLiner', ''),
    'date': datetime.date.today().isoformat(), 'repo': a.repo or cs.get('repoUrl') or f'https://github.com/mdostal/{a.id}',
    'numbers': f'cases/{a.id}/numbers.json',
    'summary': cs.get('summary') or f'Ariadne crawled {a.name} on desktop and phone, three measured passes each for the app and its GitHub Pages site, with a simulated 30-persona panel after every pass.',
    'metrics': tiles,
    'changed': cs.get('highlights', [])[:4],
    'caveat': ('The panel was 30 invented personas role-played by a model: directional, not user research. Crawls ran on a sandbox with fictional data. ' + a.caveat).strip(),
    'links': [l for l in ([{'label': 'Pull request', 'href': a.pr or cs.get('prUrl')}] if (a.pr or cs.get('prUrl')) else [])]
             + [{'label': 'Repository', 'href': a.repo or f'https://github.com/mdostal/{a.id}'}],
}
json.dump(case, open(os.path.join(out, 'case.json'), 'w'), indent=1)
print(f'{len(figs)} figures, {len(tiles)} tiles -> {out}/numbers.json, {out}/case.json (status {a.status})')
