"""summarize.py <label> <run>... [--save]: one metrics row per pass (per viewport: states, mean/max complexity,
heavy screens, controls, light/dark contrast failures, dead ends, flow steps, and result-goal status and times when the config has result goals). --save appends to $KIT_SCRATCH/metrics.jsonl."""
import json, os, sys, statistics as st
args = [a for a in sys.argv[1:] if a != '--save']; label, runs = args[0], args[1:]
row = {'label': label}
for r in runs:
    m = json.load(open(r + '/measures.json')); vp = m['viewport']; sc = m['screens']
    scores = [s['score'] for s in sc]; ctl = [s['controls'] for s in sc]
    g = json.load(open(r + '/graph.json')); states = g['states'] if isinstance(g['states'], list) else list(g['states'].values())
    row[vp] = {
        'states': len(states), 'screens': len(sc),
        'meanComplexity': round(st.mean(scores), 1), 'maxComplexity': round(max(scores), 1),
        'heavyScreens': sum(1 for s in sc if s['score'] >= 55 or s['controls'] > 100),
        'meanControls': round(st.mean(ctl), 1), 'maxControls': max(ctl),
        'contrastLight': sum(s['contrast'].get('light', 0) or 0 for s in sc),
        'contrastDark': sum(s['contrast'].get('dark', 0) or 0 for s in sc),
        'deadEnds': m['deadEnds'] if isinstance(m['deadEnds'], int) else len(m['deadEnds']),
        'flows': {f.get('name'): (f.get('steps') if f.get('found', f.get('status') != 'not-found') else None) for f in m.get('flows', [])},
    }
    # Result goals (Ariadne >= mdostal/ariadne#32): status, steps (press included) and times per flow.
    res = {f['name']: {'status': f['result']['status'], 'steps': f.get('steps'), 'resultMs': f['result'].get('resultMs'),
                       'timeToResultMs': f['result'].get('timeToResultMs')} for f in m.get('flows', []) if f.get('result')}
    if res: row[vp]['flowResults'] = res
print(json.dumps(row))
if '--save' in sys.argv and os.environ.get('KIT_SCRATCH'):
    open(os.environ['KIT_SCRATCH'] + '/metrics.jsonl', 'a').write(json.dumps(row) + '\n')
