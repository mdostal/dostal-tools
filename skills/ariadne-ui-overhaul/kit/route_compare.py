"""route_compare.py <runA> <runB>: like-for-like mean complexity per route (ids collapsed to :id), dialogs excluded.
Use it to explain a mean-complexity change caused by reaching more routes rather than by heavier pages."""
import json, re, statistics as st, sys
def norm(r): return re.sub(r'/[0-9a-f%:\-_.]{6,}[^/]*', '/:id', r.split('?')[0].split('#')[0])
def load(run):
    d = {}
    for s in json.load(open(run + '/measures.json'))['screens']:
        if s.get('dialogs'): continue
        d.setdefault(norm(s['route']), []).append(s['score'])
    return {k: st.mean(v) for k, v in d.items()}
A, B = load(sys.argv[1]), load(sys.argv[2]); common = sorted(set(A) & set(B))
for k in common: print(f'{k:50s} {A[k]:5.1f} -> {B[k]:5.1f}')
if common: print(f'common-route mean {st.mean(A[k] for k in common):.1f} -> {st.mean(B[k] for k in common):.1f}; routes A={len(A)} B={len(B)}')
print('only in B:', sorted(set(B) - set(A)))
