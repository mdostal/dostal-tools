// check_case.mjs <caseDir>: resolve a case_to_ariadne.py output with Ariadne's own site code, read-only.
// ARIADNE_SITE points at an Ariadne checkout's site/ folder that has src/pages/cases.mjs (PR #29 or later).
import { readFileSync } from 'node:fs';
// Default: a read-only export of Ariadne's dev branch site/ (refresh with
//   git -C /pantheon/code/ariadne archive origin/dev site/src | tar -x -C <dir>).
const site = process.env.ARIADNE_SITE || '/pantheon/scratch/tools-overhaul-1217/ariadne-cases/ariadne-dev-site/site';
const { resolveCase, casesBody } = await import(site + '/src/pages/cases.mjs');
const dir = process.argv[2];
const c = JSON.parse(readFileSync(dir + '/case.json', 'utf8'));
const nums = JSON.parse(readFileSync(dir + '/numbers.json', 'utf8'));
const figs = new Map(nums.figures.map((f) => [f.id, f]));
const { metrics, missing } = resolveCase(c, figs);
const unsourced = [...new Set(c.metrics.flatMap((m) => [m.before, m.after]))].filter((id) => figs.has(id) && !figs.get(id).source);
if (missing.length || unsourced.length) { console.error('FAIL', { missing, unsourced }); process.exit(1); }
for (const m of metrics) console.log(`${m.label}: ${m.before} -> ${m.after}`);
const html = casesBody('/', [{ ...c, metrics }]);
console.log(`OK: ${c.id} renders (${html.length} chars), ${c.changed.length} highlights, status ${c.status}`);
