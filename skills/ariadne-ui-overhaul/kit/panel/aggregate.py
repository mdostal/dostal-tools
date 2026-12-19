"""aggregate.py <surface> <passDir>...  e.g. aggregate.py pages panel/pages-pass1 panel/pages-pass2 panel/pages-pass3
Persona score = mean of its 6 dimensions. Prints cohort mean (min) per pass, overall, and a paired Wilcoxon
signed-rank test (normal approximation, ties dropped) of first vs last pass across the 30 personas."""
import json, sys, math, os, statistics as st
DIMS = ['clarity','flow_efficiency','visual_craft_motion','accessibility','delight_fun','would_recommend']
NAMES = {1:'First-Time Evaluators',2:'Daily Power Users',3:'Accessibility & Contrast',4:'Mobile & Compact',5:'Design, Motion & Craft',6:'Decision Makers & Buyers'}
surface, dirs = sys.argv[1], sys.argv[2:]
passes = []
for d in dirs:
    per = {}; fr = {}
    for n in range(1, 7):
        f = f'{d}/cohort-{n}.json'
        if not os.path.exists(f): continue
        j = json.load(open(f))
        fr[n] = j.get('friction', [])
        for p in j['personas']:
            per[int(p['id'])] = (n, st.mean(float(p[k]) for k in DIMS), {k: p[k] for k in DIMS})
    passes.append((d, per, fr))
def wilcoxon(a, b):
    d = [y - x for x, y in zip(a, b) if y != x]
    n = len(d)
    if n == 0: return 0, 1.0
    r = sorted(range(n), key=lambda i: abs(d[i])); ranks = [0]*n; i = 0
    while i < n:
        j = i
        while j + 1 < n and abs(d[r[j+1]]) == abs(d[r[i]]): j += 1
        for k in range(i, j+1): ranks[r[k]] = (i + j) / 2 + 1
        i = j + 1
    wp = sum(rk for rk, x in zip(ranks, d) if x > 0)
    mu = n*(n+1)/4; sd = math.sqrt(n*(n+1)*(2*n+1)/24)
    z = (wp - mu) / sd
    p = math.erfc(abs(z)/math.sqrt(2))
    return z, p
hdr = '| Cohort (5 personas each) | ' + ' | '.join(f'P{i+1} mean (min)' for i in range(len(passes))) + ' | Δ P1→P' + str(len(passes)) + ' |'
print(f'### {surface}: 30-persona scorecard\n'); print(hdr); print('|' + '---|' * (len(passes) + 2))
rows = list(range(1, 7)) + ['all']
for c in rows:
    cells = []; means = []
    for d, per, fr in passes:
        v = [s for (n, s, _) in per.values() if c == 'all' or n == c]
        if not v: cells.append('n/a'); means.append(None); continue
        cells.append(f'{st.mean(v):.2f} ({min(v):.2f})'); means.append(st.mean(v))
    delta = f'{means[-1]-means[0]:+.2f}' if None not in (means[0], means[-1]) and len(means) > 1 else ''
    name = f'**Overall (30)**' if c == 'all' else f'{c}. {NAMES[c]}'
    print(f'| {name} | ' + ' | '.join(cells) + f' | {delta} |')
if len(passes) > 1:
    a = passes[0][1]; b = passes[-1][1]; ids = sorted(set(a) & set(b))
    z, p = wilcoxon([a[i][1] for i in ids], [b[i][1] for i in ids])
    up = sum(1 for i in ids if b[i][1] > a[i][1]); down = sum(1 for i in ids if b[i][1] < a[i][1])
    print(f'\nPaired Wilcoxon signed-rank, P1 vs P{len(passes)} (n={len(ids)} personas): z={z:.2f}, p={p:.2g}; improved {up}, regressed {down}, unchanged {len(ids)-up-down}.')
    for k in DIMS:
        da = st.mean(a[i][2][k] for i in ids); db = st.mean(b[i][2][k] for i in ids)
        print(f'- {k}: {da:.2f} → {db:.2f} ({db-da:+.2f})')
print('\n#### Friction (latest pass)')
for n, items in sorted(passes[-1][2].items()):
    print(f'- C{n}: ' + ' / '.join(items))
