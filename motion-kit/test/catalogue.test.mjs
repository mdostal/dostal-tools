// The motion option catalogue: the budget, the validator, the build and the seed (no browser).
// Story motion-option-catalogue; the behaviour is in catalogue/specs/motion-option-catalogue.feature.
// The release (story motion-catalogue-release, catalogue/specs/motion-catalogue-release.feature): ten per core
// kind, script-repeat, element-led classes, site colours in any form, hand-offs, page contrast, dist and README.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  KINDS, KIT, SOURCE_DIR, TIERS, budgetFindings, classesOf, cssRules, decls, guardFindings, labelProblems, loadBudget, loadHistory, loadSources,
  specTrips, validateCatalogue,
} from '../catalogue/validate.mjs';
import { build } from '../catalogue/build.mjs';

const run = promisify(execFile);
const VALIDATE = fileURLToPath(new URL('../catalogue/validate.mjs', import.meta.url));
const BUILD = fileURLToPath(new URL('../catalogue/build.mjs', import.meta.url));
const budget = loadBudget();
const scratch = mkdtempSync(join(tmpdir(), 'motion-catalogue-'));
after(() => rmSync(scratch, { recursive: true, force: true }));
let n = 0;
const dir = (name) => {
  const d = join(scratch, `${n++}-${name}`);
  mkdirSync(d, { recursive: true });
  return d;
};

/** A valid option of kind `kind` with its CSS block; `over` replaces fields (undefined removes one). */
function option(id, kind = 'cards', over = {}) {
  const o = {
    id, kind, name: `Option ${id}`, sees: 'It fades in.', trigger: ['enter'],
    spec: { durationMs: 120, easing: 'ease-out', travelPx: 0, scale: null, properties: ['opacity'] },
    liveliness: 'calm', budget: { fits: true, trips: [] }, reducedMotion: 'Shown at once.', touch: 'Nothing to touch.',
    layout: 'stable', demo: `demo-${id}`, demoHtml: `<button class="cat-btn t-${id}" type="button">Go</button>`,
    sources: [{ title: 'test', url: 'https://example.com/', licence: 'MIT', took: 'idea' }],
    ...over,
  };
  for (const [k, v] of Object.entries(over)) if (v === undefined) delete o[k];
  return o;
}
const fitCss = (id) => `/* @option ${id} */\n.t-${id} { transition: opacity 120ms ease-out; }\n@media (prefers-reduced-motion: reduce) { .t-${id} { transition: none; } }\n`;

/** Write <root>/<tier>/<kind>.json (+ .css) from a list of options and their CSS blocks. */
function source(root, tier, kind, options, css = options.map((o) => fitCss(o.id)).join('\n')) {
  mkdirSync(join(root, tier), { recursive: true });
  writeFileSync(join(root, tier, `${kind}.json`), JSON.stringify({ options }, null, 2));
  if (css) writeFileSync(join(root, tier, `${kind}.css`), css);
}

/** Distinctive colours of the sites whose options pages fed the catalogue. None may appear in a built file;
 * plain greys stay allowed. */
const SITE_COLOURS = [
  // Ariadne's brand system (.pHive/brand/brand-system.yaml: primary, primary_soft, secondary, brass, brass_text; light and dark).
  '#932c66', '#e48dbf', '#f5e2ec', '#2d1c27', '#3c665f', '#6fa89d', '#a8783a', '#c99a5c', '#7d5622',
  // tools.mdostal.com (mdostal/mdostal-tools-hub src/app/globals.css at 1c97d4d): --accent and --accent-text,
  // dark (#ff6b00, #ff8a3d) and light (#b34a00).
  '#ff6b00', '#ff8a3d', '#b34a00',
  // audit.mdostal.com (the site's apps/web/app/globals.css at b90e3fb5): --primary #ff6b00 (both themes, above), --brand
  // and --ring #c25100 light (#ff6b00 dark).
  '#c25100',
  // mdostal.com (the site's app/globals.css at 40ea196): HSL channels. Light --primary 25 100% 35% (#b34a00, above) and
  // --ring 25 100% 38% (#c25100, above); dark --primary and --ring 24 100% 50% (#ff6600). Listed as hex and as written.
  '#ff6600', '25 100% 35%', '25 100% 38%', '24 100% 50%',
];

/** hsl (degrees, percent, percent) to [r, g, b] in 0..255. */
function hslToRgb(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n) => {
    const k = (n + hue / 30) % 12;
    return (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [f(0), f(8), f(4)];
}

/**
 * Every colour written in `text`, as { text, rgb }: hex (3, 4, 6 or 8 digits), rgb()/rgba() and hsl()/hsla() in
 * comma or space syntax with or without alpha (hue bare or in deg, grad, rad or turn; S and L with or without %), and bare HSL channels ("25 100% 35%", as
 * mdostal.com writes its tokens). Alpha is dropped.
 */
function coloursIn(text) {
  const out = [];
  for (const m of text.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi)) {
    const h = m[1].length <= 4 ? [...m[1].slice(0, 3)].map((c) => c + c).join('') : m[1].slice(0, 6);
    out.push({ text: m[0], rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) });
  }
  const sep = String.raw`\s*[,\s]\s*`;
  const num = String.raw`(-?[\d.]+)`;
  for (const m of text.matchAll(new RegExp(String.raw`rgba?\(\s*${num}(%?)${sep}${num}(%?)${sep}${num}(%?)\s*(?:[,/][^)]*)?\)`, 'gi'))) {
    out.push({ text: m[0], rgb: [1, 3, 5].map((i) => Number(m[i]) * (m[i + 1] ? 2.55 : 1)) });
  }
  // hsl(): the hue bare (degrees) or in deg, grad, rad or turn; saturation and lightness with or without % (CSS
  // Color 4 takes bare numbers, hsl(25 100 35)).
  const DEG = { '': 1, deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 };
  for (const m of text.matchAll(new RegExp(String.raw`hsla?\(\s*${num}(deg|grad|rad|turn)?${sep}${num}%?${sep}${num}%?\s*(?:[,/][^)]*)?\)`, 'gi'))) {
    out.push({ text: m[0], rgb: hslToRgb(Number(m[1]) * DEG[(m[2] ?? '').toLowerCase()], Number(m[3]), Number(m[4])) });
  }
  for (const m of text.matchAll(/(?<![\w.%(-])(\d{1,3}(?:\.\d+)?)\s+(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%/g)) {
    out.push({ text: m[0], rgb: hslToRgb(Number(m[1]), Number(m[2]), Number(m[3])) });
  }
  return out;
}

// HSL written with whole percentages lands up to about 2 units off the hex it stands for (hsl(326 54% 37%) is
// rgb(145 44 102), #932c66 is rgb(147 44 102)), so a colour matches a site colour within 3 per channel.
const SITE_RGB = SITE_COLOURS.map((c) => ({ site: c, rgb: coloursIn(c)[0].rgb }));
const NEAR = 3;

/** Each site colour in `text`, as "<what is written> is site colour <site>". */
function siteColoursIn(text) {
  const out = [];
  for (const c of coloursIn(text)) {
    const hit = SITE_RGB.find((s) => s.rgb.every((v, i) => Math.abs(v - c.rgb[i]) <= NEAR));
    if (hit) out.push(`${c.text} is site colour ${hit.site}`);
  }
  return out;
}

/** Site colours in each file under `root`, as "<file>: <what> is site colour <site>". */
function siteColourProblems(root) {
  const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
  return files(root).flatMap((f) => siteColoursIn(readFileSync(f, 'utf8')).map((m) => `${f.slice(root.length + 1)}: ${m}`));
}

/**
 * The seed's coverage of the kit: each function motion-kit.js exports for a piece is in exactly one seed
 * option's use.js, and each class-only piece in exactly one seed option's CSS, filed as the story says.
 * Only the seed tier counts: a harvest or new option may call the same function.
 */
function seedPieceProblems(options) {
  const seed = options.filter((o) => o._tier === 'seed');
  const problems = [];
  const kit = readFileSync(join(KIT, 'motion-kit.js'), 'utf8');
  const exported = [...kit.matchAll(/^export (?:async )?function (\w+)/gm)].map((m) => m[1]);
  const HELPERS = ['reducedMotion', 'whenVisible']; // used by pieces, not pieces themselves
  const KIND_OF = {
    themeWipe: 'theme-switch', odometer: 'counters', textDecode: 'text-effects', checkmark: 'form-feedback', drawCheck: 'form-feedback',
    toastStack: 'toasts-notices', dragLift: 'rows-lists', swipeActions: 'rows-lists', deleteCollapse: 'rows-lists', avatarFan: 'avatars-groups',
    carouselDepth: 'carousels', imageViewer: 'images-viewer', titleMorph: 'page-changes', navProgress: 'page-changes',
  };
  const pieces = exported.filter((f) => !HELPERS.includes(f));
  if (pieces.slice().sort().join() !== Object.keys(KIND_OF).sort().join()) problems.push(`the story's pieces are ${Object.keys(KIND_OF).sort()}, motion-kit.js exports ${pieces.sort()}`);
  const filed = (o, kind) => [o.kind, ...(o.alsoFits ?? [])].includes(kind);
  for (const f of pieces) {
    const users = seed.filter((o) => new RegExp(`\\b${f}\\b`).test(o.use?.js ?? ''));
    if (users.length !== 1) problems.push(`${f} is in ${users.map((o) => o.id).join(', ') || 'no seed option'}`);
    else if (!filed(users[0], KIND_OF[f])) problems.push(`${f} is filed under ${users[0].kind}, not ${KIND_OF[f]}`);
  }
  // The pieces that are classes only: each in exactly one seed option's CSS.
  const CLASS_OF = { 'mk-bounce': 'solid-buttons', 'mk-press': 'solid-buttons', 'mk-sweep': 'outline-buttons', 'mk-thread-edge': 'cards', 'mk-door': 'thumbnails', 'mk-peek': 'thumbnails', 'mk-link-thread': 'text-links' };
  for (const [cls, kind] of Object.entries(CLASS_OF)) {
    const users = seed.filter((o) => cssRules(o.use?.css ?? '').some((r) => classesOf(r.prelude).has(cls)));
    if (users.length !== 1) problems.push(`.${cls} is in ${users.map((o) => o.id).join(', ') || 'no seed option'}`);
    else if (!filed(users[0], kind)) problems.push(`.${cls} is filed under ${users[0].kind}, not ${kind}`);
  }
  const underline = seed.find((o) => o.id === 'kit-thread-underline');
  if (JSON.stringify(underline?.alsoFits) !== '["outline-buttons"]') problems.push('kit-thread-underline also fits outline-buttons');
  return { problems, count: { functions: pieces.length, classes: Object.keys(CLASS_OF).length } };
}

describe('budget.json', () => {
  test('equals the rules and limits of Ariadne\'s UI motion guard (test/ui-motion-guard.test.ts, motionBudget)', () => {
    const lim = (id) => budget.byId.get(id).limit;
    assert.deepEqual([...budget.ids], ['max-duration', 'max-travel', 'scale-range', 'properties', 'no-keyframes', 'no-view-transitions', 'no-rotate-skew-3d', 'hover-media', 'reduced-motion']);
    assert.equal(lim('max-duration').maxMs, 320);
    assert.equal(lim('max-travel').maxPx, 4);
    assert.deepEqual([lim('scale-range').min, lim('scale-range').max], [0.95, 1.05]);
    assert.deepEqual(lim('properties').allowed, ['transform', 'opacity', 'color', 'background-color', 'border-color', 'box-shadow', 'outline-color', 'background-size']);
    for (const r of budget.budget.rules) assert.ok(r.says.length > 20, `${r.id} says what it checks`);
    assert.match(budget.budget.source.commit, /^[0-9a-f]{40}$/);
  });

  test('matches the guard in an Ariadne checkout when ARIADNE_DIR names one', { skip: !process.env.ARIADNE_DIR && 'set ARIADNE_DIR to compare with a checkout' }, () => {
    const guard = readFileSync(join(process.env.ARIADNE_DIR, 'test/ui-motion-guard.test.ts'), 'utf8');
    const props = guard.match(/const BUDGET_PROPS = new Set\(\[([^\]]*)\]\)/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1)).filter((p) => p !== 'none');
    assert.deepEqual(budget.byId.get('properties').limit.allowed, props);
    assert.equal(budget.byId.get('max-duration').limit.maxMs, Number(guard.match(/const MAX_MS = (\d+);/)[1]));
    assert.equal(budget.byId.get('max-travel').limit.maxPx, Number(guard.match(/const MAX_TRAVEL_PX = (\d+);/)[1]));
    assert.match(guard, /k < 0\.95 \|\| k > 1\.05/);
  });

  test('the scan finds each way to break it that Ariadne\'s guard plants, under its rule id', () => {
    const base = '.x { transition: opacity 120ms ease-out; }\n@media (prefers-reduced-motion: reduce) { .x { transition: none; } }\n';
    assert.deepEqual(budgetFindings(base, budget), []);
    const plants = [
      ['.x { transition: width 200ms ease-out; }', 'properties'],
      ['.x { transition: opacity 600ms ease-out; }', 'max-duration'],
      ['.x { transition: transform 0.5s; }', 'max-duration'],
      ['@media (hover: hover) { .x:hover { transform: translateY(-12px); } }', 'max-travel'],
      ['@media (hover: hover) { .x:hover { transform: translateY(-50%); } }', 'max-travel'],
      ['@media (hover: hover) { .x:hover { transform: scale(1.2); } }', 'scale-range'],
      ['.x { transform: scaleX(0.5); }', 'scale-range'],
      ['@media (hover: hover) { .x:hover { transform: rotate(3deg); } }', 'no-rotate-skew-3d'],
      ['.x:hover { transform: translateY(-2px); }', 'hover-media'],
      ['@keyframes bob { to { opacity: 0.5; } }', 'no-keyframes'],
      ['.x { animation: bob 1s; }', 'no-keyframes'],
      ['.x { view-transition-name: hero; }', 'no-view-transitions'],
      ['html { scroll-behavior: smooth; }', 'no-view-transitions'],
    ];
    for (const [add, rule] of plants) {
      const found = budgetFindings(`${base}\n${add}\n`, budget).map((f) => f.rule);
      assert.ok(found.includes(rule), `${add} -> ${found.join(', ') || 'nothing'}`);
    }
    assert.deepEqual(budgetFindings('.x { transition: opacity 100ms; }', budget).map((f) => f.rule), ['reduced-motion']);
  });

  test('the scan also reads var() from the CSS\'s own :root tokens, so a token cannot hide a slow transition', () => {
    const css = ':root { --slow: 520ms; }\n.x { transition: transform var(--slow) ease-out; }\n@media (prefers-reduced-motion: reduce) { .x { transition: none; } }\n';
    assert.deepEqual(budgetFindings(css, budget).map((f) => f.rule), ['max-duration']);
  });
});

describe('validate', () => {
  test('a valid source passes, with the library default --min-per-kind 0', async () => {
    const root = dir('valid');
    source(root, 'new', 'cards', [option('a-one'), option('a-two')]);
    const { errors, options } = await validateCatalogue(root);
    assert.deepEqual(errors, []);
    assert.equal(options.length, 2);
  });

  test('an option missing a required field fails, naming the option and the field', async () => {
    for (const field of ['sees', 'trigger', 'spec', 'budget', 'reducedMotion', 'touch', 'layout', 'demo', 'demoHtml', 'sources', 'liveliness', 'name']) {
      const root = dir(`missing-${field}`);
      source(root, 'new', 'cards', [option('b-one', 'cards', { [field]: undefined })]);
      const { errors } = await validateCatalogue(root);
      assert.ok(errors.some((e) => e.includes('option "b-one"') && e.includes(`${field} is missing`)), `${field}: ${errors.join(' | ')}`);
    }
    const root = dir('missing-spec-field');
    source(root, 'new', 'cards', [option('b-two', 'cards', { spec: { durationMs: 100, easing: 'ease', travelPx: 0, scale: null } })]);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => e.includes('option "b-two"') && e.includes('spec.properties is missing')), errors.join(' | '));
  });

  test('the CLI exits 1 and prints the option and the field', async () => {
    const root = dir('cli-missing');
    source(root, 'new', 'cards', [option('c-one', 'cards', { sees: undefined })]);
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root]), (e) => e.code === 1 && /option "c-one": sees is missing/.test(e.stderr));
  });

  test('a hover with no hoverTwin fails', async () => {
    const root = dir('hover');
    source(root, 'new', 'cards', [option('d-one', 'cards', { trigger: ['hover'] })]);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => e.includes('option "d-one"') && e.includes('hoverTwin is missing')), errors.join(' | '));
    const ok = dir('hover-ok');
    source(ok, 'new', 'cards', [option('d-two', 'cards', { trigger: ['hover', 'focus'], hoverTwin: 'Focus shows the same thing.' })]);
    assert.deepEqual((await validateCatalogue(ok)).errors, []);
  });

  test('a budget.trips id that is not in budget.json fails', async () => {
    const root = dir('trips');
    source(root, 'new', 'cards', [option('e-one', 'cards', { budget: { fits: false, trips: ['too-bouncy'] } })]);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => e.includes('option "e-one"') && e.includes('budget.trips "too-bouncy" is not a rule in budget.json')), errors.join(' | '));
  });

  test('a label that hides a break of the budget fails, from the CSS and from the spec', async () => {
    const root = dir('label');
    const css = '/* @option f-one */\n.t-f-one { transition: opacity 600ms ease-out; }\n@media (prefers-reduced-motion: reduce) { .t-f-one { transition: none; } }\n';
    source(root, 'new', 'cards', [option('f-one'), option('f-two', 'cards', { spec: { durationMs: 120, easing: 'ease', travelPx: 12, scale: null, properties: ['opacity'] } })], `${css}\n${fitCss('f-two')}`);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => e.includes('option "f-one"') && e.includes('leaves out "max-duration"')), errors.join(' | '));
    assert.ok(errors.some((e) => e.includes('option "f-two"') && e.includes('leaves out "max-travel", which its spec breaks')), errors.join(' | '));
    const fits = dir('fits-flag');
    source(fits, 'new', 'cards', [option('f-three', 'cards', { budget: { fits: true, trips: ['max-travel'] } })]);
    assert.ok((await validateCatalogue(fits)).errors.some((e) => e.includes('budget.fits must be true exactly when budget.trips is empty')));
  });

  test('a label is true when trips is exactly what Ariadne\'s guard finds in its CSS plus what its spec breaks (owner, 2026-12-28)', () => {
    const css = (id, more = '') => `.t-${id} { transition: opacity 120ms ease-out; }\n@media (prefers-reduced-motion: reduce) { .t-${id} { transition: none; } }\n${more}`;
    const opt = (id, trips, spec = {}, more = '') => ({ ...option(id, 'cards', { spec: { ...option(id).spec, ...spec }, budget: { fits: !trips.length, trips } }), use: { css: css(id, more) } });
    assert.deepEqual(labelProblems(opt('l-fit', []), budget), []);
    // The guard over the CSS alone, as written.
    assert.deepEqual(labelProblems(opt('l-css', ['max-travel'], {}, '@media (hover: hover) { .t-l-css:hover { transform: translateY(-8px); } }'), budget), []);
    assert.match(labelProblems(opt('l-css2', [], {}, '@media (hover: hover) { .t-l-css2:hover { transform: translateY(-8px); } }'), budget).join(), /leaves out "max-travel", which Ariadne's guard finds in its CSS \(line 3/);
    // A rule from the spec: motion a script drives, which the CSS cannot show.
    assert.deepEqual(labelProblems(opt('l-spec', ['max-duration'], { durationMs: 520 }), budget), []);
    assert.match(labelProblems(opt('l-spec2', [], { durationMs: 520 }), budget).join(), /leaves out "max-duration", which its spec breaks/);
    // Nothing else: a trip neither the guard nor the spec explains is a false label.
    assert.deepEqual(labelProblems(opt('l-extra', ['max-duration']), budget), ['budget.trips names "max-duration", which neither Ariadne\'s guard finds in its CSS nor its spec breaks']);
    // A smooth scroll or a View Transition a script runs: spec.properties names scroll-position or view-transition.
    assert.deepEqual([...specTrips({ durationMs: 0, travelPx: 0, scale: null, properties: ['transform', 'scroll-position'] }, budget)].sort(), ['no-view-transitions', 'properties']);
    assert.deepEqual(labelProblems(opt('l-scroll', ['no-view-transitions', 'properties'], { properties: ['opacity', 'scroll-position'] }), budget), []);
    // Each option's CSS is judged alone: no reduced-motion block of its own trips reduced-motion.
    const bare = { ...opt('l-bare', []), use: { css: '.t-l-bare { transition: opacity 120ms; }' } };
    assert.match(labelProblems(bare, budget).join(), /leaves out "reduced-motion"/);
    assert.deepEqual(guardFindings('', budget).map((f) => f.rule), ['reduced-motion'], 'an option with no CSS has no reduced-motion block');
    // A break hidden in a :root token must be in the spec (the guard reads the CSS as written).
    const token = { ...opt('l-token', []), use: { css: `:root { --slow: 520ms; }\n.t-l-token { transition: opacity var(--slow); }\n@media (prefers-reduced-motion: reduce) { .t-l-token { transition: none; } }` } };
    assert.match(labelProblems(token, budget).join(), /breaks "max-duration" once its :root tokens are filled in .*say so in its spec/);
    assert.deepEqual(labelProblems({ ...token, spec: { ...token.spec, durationMs: 520 }, budget: { fits: false, trips: ['max-duration'] } }, budget), []);
  });

  test('the command line\'s default --min-per-kind is 10: a nine-option core kind fails, an extra kind of one does not', async () => {
    const root = dir('min-cli');
    const nine = Array.from({ length: 9 }, (_, i) => option(`g-nine-${i + 1}`));
    source(root, 'new', 'cards', nine);
    source(root, 'new', 'search', [option('g-search', 'search')]);
    const fails = (e) => e.code === 1 && /kind "cards" has 9 option\(s\), fewer than --min-per-kind 10/.test(e.stderr) && !/kind "search"/.test(e.stderr);
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root]), fails);
    // The build command takes the same default, and writes nothing.
    const out = join(scratch, 'min-cli-out');
    await assert.rejects(run(process.execPath, [BUILD, out, '--source', root]), (e) => fails(e) && /nothing written/.test(e.stderr));
    assert.equal(existsSync(join(out, 'catalogue.json')), false, 'nothing written');
    // Ten pass; the library calls keep 0, so a fixture source still validates and builds.
    source(root, 'new', 'cards', [...nine, option('g-nine-10')]);
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root, '--kinds', 'cards,search']), (e) => /kind "search" has 1 option/.test(e.stderr) && !/kind "cards"/.test(e.stderr));
    await run(process.execPath, [VALIDATE, '--source', root, '--kinds', 'cards']);
    const one = dir('min-lib');
    source(one, 'new', 'cards', [option('g-lib')]);
    assert.deepEqual((await validateCatalogue(one)).errors, []);
    assert.deepEqual((await build({ out: join(scratch, 'min-lib-out'), source: one })).errors, []);
  });

  test('the real sources pass validate with its defaults: ten or more options in every core kind, each with a demo on the page', async () => {
    const { stdout } = await run(process.execPath, [VALIDATE]);
    assert.match(stdout, /option\(s\) are good/);
    const { options } = await loadSources(SOURCE_DIR);
    const counts = KINDS.filter((k) => k.core).map((k) => ({ kind: k.id, n: options.filter((o) => o.kind === k.id).length }));
    const min = Math.min(...counts.map((c) => c.n));
    assert.equal(counts.length, 15);
    assert.ok(min >= 10, counts.filter((c) => c.n < 10).map((c) => `${c.kind} ${c.n}`).join(', '));
    const out = join(scratch, 'per-kind-out');
    const { errors } = await build({ out, source: SOURCE_DIR, version: '0.0.0-test' });
    assert.deepEqual(errors, []);
    const html = readFileSync(join(out, 'catalogue.html'), 'utf8');
    for (const o of options) assert.ok(new RegExp(`id="${o.demo}" data-cat-stage="${o.id}"`).test(html), `${o.id}: its demo ${o.demo} renders`);
    console.log(`# motion.catalogue.options_per_kind = ${min} (the fewest in any of the ${counts.length} core kinds; ${options.length} options)`);
  });

  test('--min-per-kind counts each kind in --kinds', async () => {
    const root = dir('min');
    source(root, 'new', 'cards', [option('g-one')]);
    await run(process.execPath, [VALIDATE, '--source', root, '--min-per-kind', '0']);
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root, '--min-per-kind', '2', '--kinds', 'cards']), (e) => e.code === 1 && /kind "cards" has 1 option\(s\), fewer than --min-per-kind 2/.test(e.stderr));
    await run(process.execPath, [VALIDATE, '--source', root, '--min-per-kind', '1', '--kinds', 'cards']);
    // By default only the core kinds have a minimum; the extra kinds have none.
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root, '--min-per-kind', '1']), (e) => /kind "scroll-reveals" has 0 option/.test(e.stderr) && !/kind "search"/.test(e.stderr) && !/kind "cards"/.test(e.stderr));
    await run(process.execPath, [VALIDATE, '--source', root, '--min-per-kind', '1', '--kinds', 'cards']);
    await assert.rejects(run(process.execPath, [VALIDATE, '--source', root, '--kinds', 'cardz']), (e) => /"cardz" is not a kind/.test(e.stderr));
  });

  test('unknown fields, kinds and files, a kind filed in the wrong file and a private name all fail', async () => {
    const root = dir('strict');
    source(root, 'new', 'cards', [
      option('h-one', 'cards', { rating: 5 }),
      option('h-two', 'cards', { kind: 'thumbnails' }),
      option('h-three', 'cards', { alsoFits: ['cards', 'nope'] }),
      option('h-four', 'cards', { use: { js: "import { reelWipe } from '@dostal/motion-transitions';" } }),
    ]);
    writeFileSync(join(root, 'new', 'sliders.json'), '{ "options": [] }');
    // The private name in a kind's demo module or stylesheet (outside any option block) fails too.
    writeFileSync(join(root, 'new', 'cards.js'), "// adapted from @dostal/motion-transitions\nexport default {};\n");
    writeFileSync(join(root, 'new', 'cards.css'), `/* from dostal-tools-internal */\n${['h-one', 'h-two', 'h-three', 'h-four'].map(fitCss).join('\n')}`);
    const { errors } = await validateCatalogue(root);
    const has = (re) => assert.ok(errors.some((e) => re.test(e)), `${re} in ${errors.join(' | ')}`);
    has(/option "h-one": field "rating" is not in the format/);
    has(/option "h-two": kind "thumbnails" is filed in cards\.json/);
    has(/option "h-three": alsoFits repeats its own kind "cards"/);
    has(/option "h-three": alsoFits "nope" is not a kind/);
    has(/option "h-four": names @dostal\/motion-transitions/);
    has(/new\/sliders\.json: "sliders" is not a kind/);
    has(/^new\/cards\.js: names @dostal\/motion-transitions/);
    has(/^new\/cards\.css: names dostal-tools-internal/);
  });

  test('two options cannot style the same class differently, or set a :root token to two values', async () => {
    const root = dir('classes');
    const css = '/* @option i-one */\n:root { --mk-fast: 160ms; }\n.shared { transition: opacity 120ms; }\n@media (prefers-reduced-motion: reduce) { .shared { transition: none; } }\n'
      + '/* @option i-two */\n:root { --mk-fast: 90ms; }\n.shared { transition: opacity 100ms; }\n@media (prefers-reduced-motion: reduce) { .shared { transition: none; } }\n';
    source(root, 'new', 'cards', [option('i-one'), option('i-two')], css);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => /option "i-two": class \.shared is also styled by "i-one"/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /option "i-two": :root --mk-fast is "90ms" here and "160ms" in "i-one"/.test(e)), errors.join(' | '));
    assert.deepEqual([...classesOf('.mk-toasts:is(:hover, .is-open) .mk-toast.is-leaving')], ['mk-toasts']);
    assert.deepEqual([...classesOf('.nt-quiet .mk-toast, html[data-motion="reduce"] .mk-bounce')], ['nt-quiet', 'mk-bounce']);
  });

  test('a class led by an element name (dialog.x, html.x) belongs to one option too', async () => {
    assert.deepEqual([...classesOf('dialog.imv-settle[open]::backdrop')], ['imv-settle']);
    assert.deepEqual([...classesOf('html.mk-wiping::view-transition-old(root)')], ['mk-wiping']);
    assert.deepEqual([...classesOf('html:active-view-transition-type(pgc-x) .pgc-x-page')], ['pgc-x-page']);
    assert.deepEqual([...classesOf('html[data-motion="reduce"] dialog.mk-viewer')], ['mk-viewer']);
    const root = dir('element-led');
    const css = '/* @option x-one */\ndialog.x-a { transition: opacity 120ms; }\n@media (prefers-reduced-motion: reduce) { dialog.x-a { transition: none; } }\n'
      + '/* @option x-two */\ndialog.x-a { transition: opacity 200ms; }\n@media (prefers-reduced-motion: reduce) { dialog.x-a { transition: none; } }\n';
    source(root, 'new', 'cards', [option('x-one'), option('x-two')], css);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => /option "x-two": class \.x-a is also styled by "x-one"/.test(e)), errors.join(' | '));
    // The real catalogue counts its element-led classes and still has no clash.
    const { options } = await loadSources(SOURCE_DIR);
    const counted = new Set(options.flatMap((o) => cssRules(o.use.css).flatMap((r) => [...classesOf(r.prelude)])));
    for (const c of ['mk-viewer', 'mk-viewer-open', 'mk-wiping', 'imv-settle']) assert.ok(counted.has(c), `.${c} is counted`);
  });

  test('a script that repeats motion (spec.properties "script-repeat") breaks no-keyframes and properties', async () => {
    const spec = { durationMs: 120, easing: 'ease', travelPx: 0, scale: null, properties: ['opacity', 'script-repeat'] };
    assert.deepEqual([...specTrips(spec, budget)].sort(), ['no-keyframes', 'properties']);
    const root = dir('script-repeat');
    source(root, 'new', 'cards', [option('sr-one', 'cards', { spec, budget: { fits: false, trips: ['properties'] } })]);
    const { errors } = await validateCatalogue(root);
    assert.ok(errors.some((e) => e.includes('option "sr-one"') && e.includes('leaves out "no-keyframes", which its spec breaks')), errors.join(' | '));
    source(root, 'new', 'cards', [option('sr-one', 'cards', { spec, budget: { fits: false, trips: ['no-keyframes', 'properties'] } })]);
    assert.deepEqual((await validateCatalogue(root)).errors, []);
  });

  test('new-loading-breathing-status carries script-repeat and trips max-duration, properties and no-keyframes', async () => {
    const { options } = await loadSources(SOURCE_DIR);
    const o = options.find((x) => x.id === 'new-loading-breathing-status');
    assert.ok(o.spec.properties.includes('script-repeat'), o.spec.properties.join(', '));
    assert.deepEqual([...o.budget.trips].sort(), ['max-duration', 'no-keyframes', 'properties']);
  });
});

describe('build', () => {
  test('two options with the same id in different source files fail the build, naming both files', async () => {
    const root = dir('dupe');
    source(root, 'seed', 'cards', [option('same-id')]);
    source(root, 'new', 'cards', [option('same-id', 'cards', { demo: 'demo-other' })], fitCss('same-id').replace('.t-same-id', '.t-same-id-2').replace('.t-same-id {', '.t-same-id-2 {'));
    const out = join(scratch, 'dupe-out');
    const { errors } = await build({ out, source: root });
    assert.ok(errors.some((e) => e.startsWith('new/cards.json: option "same-id": id is also used in seed/cards.json')), errors.join(' | '));
    assert.equal(existsSync(join(out, 'catalogue.json')), false, 'nothing written');
    await assert.rejects(run(process.execPath, [BUILD, out, '--source', root]), (e) => e.code === 1 && /nothing written/.test(e.stderr));
  });

  test('history-*.json entries are appended to their option; an unknown id fails the build', async () => {
    const root = dir('history');
    source(root, 'new', 'cards', [option('j-one', 'cards', { history: [{ site: 'tools hub', date: '2026-12-22', offeredAs: 'B', picked: false }] }), option('j-two')]);
    writeFileSync(join(root, 'history-tools.json'), JSON.stringify({ 'j-one': [{ site: 'audit', date: '2026-12-22', offeredAs: 'D', panelMean: 6.4, flags: ['slow'], picked: true, pickedBy: 'owner' }] }));
    const out = join(scratch, 'history-out');
    const { errors, catalogue } = await build({ out, source: root, version: '1.2.3' });
    assert.deepEqual(errors, []);
    const one = catalogue.options.find((o) => o.id === 'j-one');
    assert.deepEqual(one.history.map((h) => h.site), ['tools hub', 'audit']);
    assert.deepEqual(one.history[1], { site: 'audit', date: '2026-12-22', offeredAs: 'D', panelMean: 6.4, flags: ['slow'], picked: true, pickedBy: 'owner' });
    assert.deepEqual(JSON.parse(readFileSync(join(out, 'catalogue.json'), 'utf8')), catalogue);

    writeFileSync(join(root, 'history-z.json'), JSON.stringify({ 'no-such-option': [{ site: 'x', date: '2026-12-22', offeredAs: 'A', picked: false }] }));
    const bad = await build({ out: join(scratch, 'history-bad'), source: root });
    assert.ok(bad.errors.some((e) => e === 'history-z.json: "no-such-option" is not an option id in the catalogue'), bad.errors.join(' | '));
  });

  test('history-*.json in a tier folder is read too; handoff-*.json and *.md notes beside it are not', async () => {
    const root = dir('lane-history');
    source(root, 'harvest', 'cards', [option('h-site-one'), option('h-site-two')]);
    writeFileSync(join(root, 'harvest', 'history-x.json'), JSON.stringify({ 'h-site-one': [{ site: 'audit', date: '2026-12-28', offeredAs: 'B', picked: true, pickedBy: 'owner' }] }));
    writeFileSync(join(root, 'harvest', 'handoff-x.json'), JSON.stringify({ lane: 'harvest-a', notes: 'not a kind and not history' }));
    writeFileSync(join(root, 'harvest', 'report-x.md'), '# What the lane did\n');
    writeFileSync(join(root, 'history-root.json'), JSON.stringify({ 'h-site-one': [{ site: 'tools hub', date: '2026-12-22', offeredAs: 'A', picked: false }] }));
    const { errors, catalogue } = await build({ out: join(scratch, 'lane-history-out'), source: root });
    assert.deepEqual(errors, []);
    assert.deepEqual(catalogue.options.find((o) => o.id === 'h-site-one').history.map((h) => h.site), ['tools hub', 'audit']);
    writeFileSync(join(root, 'harvest', 'history-y.json'), JSON.stringify({ nope: [{ site: 'x', date: '2026-12-28', offeredAs: 'A', picked: false }] }));
    const bad = await build({ out: join(scratch, 'lane-history-bad'), source: root });
    assert.deepEqual(bad.errors, ['harvest/history-y.json: "nope" is not an option id in the catalogue']);
  });

  test('a history entry with a note, a rating or a person for pickedBy fails: those stay private', async () => {
    const root = dir('history-private');
    source(root, 'new', 'cards', [option('k-one')]);
    writeFileSync(join(root, 'history-site.json'), JSON.stringify({ 'k-one': [
      { site: 'a', date: '2026-12-22', offeredAs: 'A', picked: true, pickedBy: 'owner', note: 'loved it' },
      { site: 'a', date: '2026-12-22', offeredAs: 'A', picked: true, pickedBy: 'Sam' },
      { site: 'a', date: '22/12/2026', offeredAs: 'A', picked: false, rating: 5 },
      { site: 'dostal-tools-internal demo', date: '2026-12-22', offeredAs: '@dostal/motion-transitions reel', picked: false },
    ] }));
    const { errors } = await build({ out: join(scratch, 'private-out'), source: root });
    assert.ok(errors.some((e) => /history field "note" is not in the format/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /pickedBy must be a role/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /history field "rating" is not in the format/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /date must be YYYY-MM-DD/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /history-site\.json: option "k-one" \[3\]: names @dostal\/motion-transitions/.test(e)), errors.join(' | '));
    assert.ok(errors.some((e) => /\[3\]: names dostal-tools-internal/.test(e)), errors.join(' | '));
  });
});

describe('the seed', () => {
  let built;
  const seedOut = join(scratch, 'seed-out');
  const ensure = async () => (built ??= await build({ out: seedOut, source: SOURCE_DIR, version: '0.0.0-test' }));

  test('validates with no problems, and builds', async () => {
    const { errors, catalogue } = await ensure();
    assert.deepEqual(errors, []);
    assert.equal(catalogue.schema, 1);
    assert.equal(catalogue.kind, 'dostal-motion-catalogue');
    assert.equal(catalogue.version, '0.0.0-test');
    assert.deepEqual(catalogue.budget, JSON.parse(readFileSync(join(KIT, 'budget.json'), 'utf8')));
    assert.equal(catalogue.kinds.length, 21);
    assert.equal(catalogue.kinds.filter((k) => k.core).length, 15);
    for (const f of ['catalogue.json', 'catalogue.html', 'catalogue-next.html', 'options.css', 'motion-kit.js', 'demo/harbour.svg']) assert.ok(existsSync(join(seedOut, f)), f);
    const html = readFileSync(join(seedOut, 'catalogue.html'), 'utf8');
    for (const o of catalogue.options) {
      assert.ok(html.includes(`id="${o.demo}"`), `${o.id} has its demo on the page`);
      assert.deepEqual(Object.keys(o).filter((k) => k.startsWith('_') || k === 'demoHtml'), [], `${o.id} has no source-only fields`);
    }
  });

  test('every function motion-kit.js exports for a piece is in exactly one seed option\'s use, filed where the story puts it', async () => {
    const { options } = await loadSources(SOURCE_DIR);
    const { problems, count } = seedPieceProblems(options);
    assert.deepEqual(problems, []);
    console.log(`# motion.catalogue.seeded_exports = ${count.functions + count.classes} (${count.functions} functions, ${count.classes} class-only pieces) in ${options.filter((o) => o._tier === 'seed').length} seed options`);
  });

  test('the seed has no entry for the private @dostal/motion-transitions transitions, and no history of its own', async () => {
    const { catalogue } = await ensure();
    assert.doesNotMatch(JSON.stringify(catalogue), /motion-transitions|dostal-tools-internal/i);
    const { options } = await loadSources(SOURCE_DIR);
    const seed = options.filter((o) => o._tier === 'seed');
    assert.ok(seed.length >= 20);
    assert.deepEqual(seed.filter((o) => o.history !== undefined).map((o) => o.id), [], 'seed/*.json carries no history; history-*.json files add it');
  });

  test('no built file carries a site colour (Ariadne, tools.mdostal.com, audit.mdostal.com and mdostal.com brand colours), the demo pictures included', async () => {
    await ensure();
    const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
    const built = files(seedOut);
    for (const f of ['catalogue.json', 'catalogue.html', 'catalogue-next.html', 'options.css', 'motion-kit.js', 'demo/tower.svg', 'demo/harbour.svg']) assert.ok(built.includes(join(seedOut, f)), f);
    assert.deepEqual(siteColourProblems(seedOut), []);
    // The planted case: the kit demo's own tower picture has Ariadne's thread colour, so the catalogue keeps a neutral copy.
    assert.notDeepEqual(siteColoursIn(readFileSync(join(KIT, 'demo', 'tower.svg'), 'utf8')), []);
  });

  test('the site-colour check finds a site colour written as hex, rgb(), hsl() or bare HSL channels, and passes greys', () => {
    const planted = {
      '#932c66': '#932c66', '#932C66': '#932c66', 'rgb(147 44 102)': '#932c66', 'rgb(147, 44, 102)': '#932c66', 'rgba(147, 44, 102, 0.5)': '#932c66',
      'rgb(255 107 0 / 40%)': '#ff6b00', 'hsl(326 54% 37%)': '#932c66', 'hsl(326deg, 54%, 37%)': '#932c66', 'hsla(25, 100%, 50%, 1)': '#ff6b00',
      '25 100% 35%': '#b34a00', 'hsl(25 100% 38%)': '#c25100', 'hsl(24 100% 50%)': '#ff6600', '#f60': '#ff6600',
      // CSS Color 4: bare numbers for S and L, and the hue in turn, rad or grad (326deg = 0.9056turn = 5.69rad = 362.2grad).
      'hsl(326 54 37)': '#932c66', 'hsl(25 100 35)': '#b34a00', 'hsl(24 100 50 / 0.5)': '#ff6600', 'hsl(0.9056turn 54% 37%)': '#932c66',
      'hsl(5.69rad 54% 37%)': '#932c66', 'hsl(362.2grad 54 37)': '#932c66', 'HSL(0.0694TURN 100% 50%)': '#ff6b00',
    };
    for (const [colour, site] of Object.entries(planted)) {
      const root = dir('planted-colour');
      writeFileSync(join(root, 'options.css'), `.x { color: ${colour}; }\n`);
      const found = siteColourProblems(root);
      assert.deepEqual(found, [`options.css: ${colour} is site colour ${site}`], colour);
    }
    const greys = 'rgb(0 0 0 / 0.08) rgb(255 255 255 / 0.6) rgb(128 128 128 / 0.2) rgb(14 16 18 / 0.5) rgba(0,0,0,.35) rgba(11,34,40,.12) #fff #000 #1b1d1f #ecebe6 #16181b'
      + ' hsl(0 0 50) hsl(210 10 20) hsl(0.5turn 10% 20%) hsl(326 54 70) hsl(326rad 54% 37%)';
    assert.deepEqual(siteColoursIn(greys), []);
  });

  test('later lanes may reuse a kit function in a new option and name a seed option in history-*.json (seed checks look at the seed only)', async () => {
    const root = dir('lanes');
    cpSync(SOURCE_DIR, root, { recursive: true, filter: (s) => !/\.(mjs|md)$/.test(s) && !s.includes(`${join(SOURCE_DIR, 'specs')}`) && !s.startsWith(join(SOURCE_DIR, 'dist')) });
    const toast = option('new-toast-top', 'toasts-notices', {
      name: 'Toasts from the top', use: { js: "import { toastStack } from './motion-kit.js';\nconst toasts = toastStack(document.querySelector('#toasts'), { from: 'top' });" },
    });
    source(root, 'new', 'toasts-notices', [toast], fitCss('new-toast-top'));
    writeFileSync(join(root, 'new', 'toasts-notices.js'), "export default { 'new-toast-top': { setup(stage, kit) { return { play() {} }; } } };\n");
    mkdirSync(join(root, 'harvest'), { recursive: true });
    writeFileSync(join(root, 'harvest', 'history-tools.json'), JSON.stringify({ 'kit-toast-stack': [{ site: 'tools hub', date: '2026-12-28', offeredAs: 'C', picked: true, pickedBy: 'owner' }] }));
    writeFileSync(join(root, 'harvest', 'handoff-tools.json'), JSON.stringify({ lane: 'harvest-a' }));
    const { errors, catalogue } = await build({ out: join(scratch, 'lanes-out'), source: root });
    assert.deepEqual(errors, []);
    assert.equal(catalogue.options.find((o) => o.id === 'kit-toast-stack').history.length, 1);
    assert.equal(catalogue.options.filter((o) => /\btoastStack\b/.test(o.use.js ?? '')).length, 2, 'two options use toastStack');
    const { options } = await loadSources(root);
    assert.deepEqual(seedPieceProblems(options).problems, []);
    assert.deepEqual(options.filter((o) => o._tier === 'seed' && o.history !== undefined), []);
  });

  test('its CSS is the kit\'s CSS: a rule motion-kit.css also styles has the same declarations', async () => {
    const norm = (s) => s.replace(/\s+/g, ' ').replace(/"/g, "'").trim();
    // Selector lists split; html[data-motion=...] :is(a, b) expanded to one selector each.
    const expand = (sel) => {
      const m = sel.match(/^(.*?):is\((.*)\)$/);
      return m && !m[1].includes('(') ? m[2].split(/,(?![^(]*\))/).map((s) => `${m[1]}${s.trim()}`) : [sel];
    };
    const index = (css) => {
      const map = new Map();
      for (const r of cssRules(css)) {
        const ctx = r.context.map(norm).join(' | ');
        for (const sel of r.prelude.split(/,(?![^(]*\))/).flatMap((s) => expand(norm(s)))) {
          const key = `${ctx} || ${norm(sel)}`;
          const set = map.get(key) ?? new Set();
          for (const d of decls(r.body)) set.add(`${d.prop}: ${norm(d.value.replace(/\s*!important$/, ''))}`);
          map.set(key, set);
        }
      }
      return map;
    };
    const kit = index(readFileSync(join(KIT, 'motion-kit.css'), 'utf8'));
    // Where the catalogue's copy differs from the kit on purpose.
    const ALLOWED = { 'kit-navigation-line': ['|| .mk-navline', 'background: var(--mk-thread, currentColor)'] };
    const { options } = await loadSources(SOURCE_DIR);
    let compared = 0;
    for (const o of options.filter((x) => x._tier === 'seed')) {
      for (const [key, set] of index(o.use.css)) {
        const theirs = kit.get(key);
        if (!theirs) continue; // a rule the catalogue adds (a keyboard twin, a reduced-motion line)
        compared++;
        for (const d of set) {
          if (theirs.has(d)) continue;
          if (/prefers-reduced-motion: reduce|data-motion='reduce'/.test(key) && d === 'transition: none') continue; // only removes motion
          if (ALLOWED[o.id]?.[0] === key.slice(key.indexOf('||')) && ALLOWED[o.id][1] === d) continue;
          assert.fail(`${o.id}: "${key}" has "${d}", which motion-kit.css does not`);
        }
      }
    }
    assert.ok(compared > 60, `compared ${compared} rules`);
  });

  test('builds the same bytes twice', async () => {
    await ensure();
    const again = join(scratch, 'seed-out-2');
    await build({ out: again, source: SOURCE_DIR, version: '0.0.0-test' });
    for (const f of ['catalogue.json', 'catalogue.html', 'options.css']) assert.equal(readFileSync(join(again, f), 'utf8'), readFileSync(join(seedOut, f), 'utf8'), f);
  });

  test('the kinds are the fifteen core kinds and six extra kinds of design 3.12', () => {
    assert.deepEqual(KINDS.filter((k) => k.core).map((k) => k.id), ['cards', 'solid-buttons', 'outline-buttons', 'text-links', 'images-viewer', 'page-changes', 'thumbnails', 'scroll-reveals', 'theme-switch', 'loading-progress', 'rows-lists', 'tabs-navigation', 'dialogs-menus', 'form-feedback', 'toasts-notices']);
    assert.deepEqual(KINDS.filter((k) => !k.core).map((k) => k.id), ['toggles-switches', 'search', 'counters', 'avatars-groups', 'carousels', 'text-effects']);
  });
});

/** What is left to file in every handoff-*.json under `root` (and its tier folders): only lane, date and an empty handedOff stay. */
function handoffProblems(root) {
  const out = [];
  for (const sub of ['', ...TIERS]) {
    const d = join(root, sub);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((n) => /^handoff-.+\.json$/.test(n)).sort()) {
      const rel = sub ? `${sub}/${f}` : f;
      const doc = JSON.parse(readFileSync(join(d, f), 'utf8'));
      for (const k of Object.keys(doc)) if (!['lane', 'date', 'handedOff'].includes(k)) out.push(`${rel}: key "${k}" is left to file`);
      for (const k of ['lane', 'date']) if (typeof doc[k] !== 'string') out.push(`${rel}: key "${k}" is missing`);
      if (!Array.isArray(doc.handedOff)) out.push(`${rel}: key "handedOff" must be a list`);
      else if (doc.handedOff.length) out.push(`${rel}: key "handedOff" holds ${doc.handedOff.length} item(s) left to file`);
    }
  }
  return out;
}

const WCAG = (hex) => {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [hi, lo] = [WCAG(a), WCAG(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * The catalogue page's contrast on a light and a dark stage, from the built catalogue.html: each pair below,
 * against the stage and a panel on it. Text needs 4.5:1, borders and the focus ring 3:1. Returns the failures.
 */
function contrastProblems(html) {
  const rules = cssRules(html.match(/<style>([\s\S]*?)<\/style>/)[1]).filter((r) => !r.context.length);
  const of = (sel) => Object.fromEntries(rules.filter((r) => r.prelude.trim() === sel).flatMap((r) => decls(r.body)).map((d) => [d.prop, d.value]));
  const root = of(':root');
  const dark = of(".cat-stage[data-cat-theme='dark']");
  const themes = { light: { ...root, stage: root['--cat-stage'] }, dark: { ...root, ...dark, stage: dark.background } };
  const colour = (value, t) => {
    let v = value;
    for (let k = 0; k < 5; k++) v = v.replace(/var\((--[\w-]+)\)/g, (_, name) => t[name] ?? '');
    const m = v.match(/#[0-9a-f]{6}\b/i);
    assert.ok(m, `"${value}" resolves to a hex colour`);
    return m[0].toLowerCase();
  };
  const btnLine = of('.cat-btn-line');
  const solid = of('.cat-btn-solid');
  const act = of('.cat-act');
  const parts = [
    // [part, foreground value, background values (null: the stage and a panel), minimum]
    ['link text', of('a').color, null, 4.5],
    ['cat-btn-line text', btnLine.color, null, 4.5],
    ['cat-btn-line border', btnLine.border, null, 3],
    ['cat-btn-solid text', solid.color, [solid.background], 4.5],
    ['cat-act text', act.color, [act.background], 4.5],
    ['cat-act danger text', act.color, [of('.cat-act.is-danger').background], 4.5],
    ['focus ring', of(':focus-visible').outline, null, 3],
    ['delete text', of('.cat-del').color, null, 4.5],
    ['muted text', of('.cat-hint').color, null, 4.5],
  ];
  const out = [];
  for (const [theme, t] of Object.entries(themes)) {
    for (const [part, fg, bgs, min] of parts) {
      for (const bg of bgs ?? ['var(--stage)', 'var(--cat-panel)']) {
        const f = colour(fg, t);
        const b = colour(bg.replace('var(--stage)', t.stage), t);
        const r = ratio(f, b);
        if (r < min) out.push(`${theme} ${part}: ${f} on ${b} is ${r.toFixed(2)}:1, needs ${min}:1`);
      }
    }
  }
  return out;
}

describe('the release', () => {
  const DIST = join(SOURCE_DIR, 'dist');
  let fresh;
  const freshOut = join(scratch, 'release-out');
  const ensure = async () => (fresh ??= await build({ out: freshOut, source: SOURCE_DIR, version: '1.0.0' }));
  const files = (d) => (existsSync(d) ? readdirSync(d, { recursive: true }).filter((f) => statSync(join(d, f)).isFile()).sort() : []);
  /** The files that differ between two builds, by name: missing on one side or other bytes. */
  const drift = (a, b) => {
    const fa = files(a);
    const fb = files(b);
    return [...new Set([...fa, ...fb])].sort().filter((f) => !fa.includes(f) || !fb.includes(f) || !readFileSync(join(a, f)).equals(readFileSync(join(b, f))));
  };

  test('the hand-offs are filed: every handoff-*.json holds only lane, date and an empty handedOff', () => {
    assert.deepEqual(handoffProblems(SOURCE_DIR), []);
    assert.ok(existsSync(join(SOURCE_DIR, 'harvest', 'handoff-a.json')) && existsSync(join(SOURCE_DIR, 'harvest', 'handoff-b.json')));
  });

  test('a hand-off with an item left, or a forRelease or notes key, fails and names the file and the key', () => {
    const root = dir('handoff-left');
    mkdirSync(join(root, 'harvest'));
    writeFileSync(join(root, 'harvest', 'handoff-x.json'), JSON.stringify({ lane: 'x', date: '2026-12-30', handedOff: [{ id: 'new-x' }] }));
    writeFileSync(join(root, 'harvest', 'handoff-y.json'), JSON.stringify({ lane: 'y', date: '2026-12-30', handedOff: [], forRelease: ['a'], notes: ['b'] }));
    assert.deepEqual(handoffProblems(root), [
      'harvest/handoff-x.json: key "handedOff" holds 1 item(s) left to file',
      'harvest/handoff-y.json: key "forRelease" is left to file',
      'harvest/handoff-y.json: key "notes" is left to file',
    ]);
  });

  test('the committed build in catalogue/dist is a fresh build at version 1.0.0', async () => {
    const { errors, catalogue } = await ensure();
    assert.deepEqual(errors, []);
    assert.deepEqual([catalogue.schema, catalogue.kind, catalogue.version], [1, 'dostal-motion-catalogue', '1.0.0']);
    assert.ok(existsSync(join(DIST, 'catalogue.json')), 'catalogue/dist/ holds the release build (npm run catalogue:release)');
    assert.deepEqual(drift(freshOut, DIST), [], 'rebuild with npm run catalogue:release');
    const json = JSON.parse(readFileSync(join(DIST, 'catalogue.json'), 'utf8'));
    assert.deepEqual([json.schema, json.kind, json.version], [1, 'dostal-motion-catalogue', '1.0.0']);
  });

  test('a stale build fails the drift check, naming catalogue.json and catalogue.html', async () => {
    await ensure();
    const root = dir('stale');
    cpSync(SOURCE_DIR, root, { recursive: true, filter: (s) => !s.startsWith(DIST) && !s.includes(join(SOURCE_DIR, 'specs')) });
    const file = join(root, 'seed', 'cards.json');
    const doc = JSON.parse(readFileSync(file, 'utf8'));
    doc.options[0].sees += ' Changed.';
    writeFileSync(file, JSON.stringify(doc, null, 2));
    const out = join(scratch, 'stale-out');
    assert.deepEqual((await build({ out, source: root, version: '1.0.0' })).errors, []);
    assert.deepEqual(drift(freshOut, out), ['catalogue.html', 'catalogue.json']);
  });

  test('the source loader ignores a dist/ folder beside seed/, harvest/ and new/', async () => {
    await ensure();
    const root = dir('with-dist');
    cpSync(SOURCE_DIR, root, { recursive: true, filter: (s) => !s.startsWith(DIST) && !s.includes(join(SOURCE_DIR, 'specs')) });
    cpSync(freshOut, join(root, 'dist'), { recursive: true });
    const before = await loadSources(SOURCE_DIR);
    const { options, demos, errors } = await validateCatalogue(root);
    assert.deepEqual(errors, []);
    assert.equal(options.length, before.options.length);
    assert.equal(demos.length, before.demos.length);
    assert.equal(loadHistory(root).entries.length, loadHistory(SOURCE_DIR).entries.length);
    const out = join(scratch, 'with-dist-out');
    assert.deepEqual((await build({ out, source: root, version: '1.0.0' })).errors, []);
    assert.deepEqual(drift(freshOut, out), [], 'the same build with dist/ there');
  });

  test('the build writes only into its output folder: the kit demo is not overwritten', async () => {
    await ensure();
    assert.notDeepEqual(siteColoursIn(readFileSync(join(KIT, 'demo', 'tower.svg'), 'utf8')), [], 'the kit demo keeps its own tower');
    for (const f of ['catalogue.html', 'catalogue.json', 'options.css', 'catalogue-next.html']) assert.equal(existsSync(join(KIT, f)), false, `${f} is not in motion-kit/`);
    assert.ok(readFileSync(join(KIT, 'index.html'), 'utf8').includes('href="catalogue/dist/catalogue.html"'), 'the kit demo links the catalogue');
  });

  test('the page is readable on a light and a dark stage: text 4.5:1, borders and focus 3:1, against the stage and a panel', async () => {
    await ensure();
    const html = readFileSync(join(freshOut, 'catalogue.html'), 'utf8');
    assert.deepEqual(contrastProblems(html), []);
    // No hard-coded accent: the action and delete buttons take the page tokens.
    const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    for (const [sel, prop] of [['.cat-act', 'color'], ['.cat-act', 'background'], ['.cat-act.is-danger', 'background'], ['.cat-del', 'color']]) {
      const r = cssRules(css).find((x) => x.prelude.trim() === sel);
      assert.match(decls(r.body).find((d) => d.prop === prop).value, /^var\(--cat-[\w-]+\)$/, `${sel} ${prop}`);
    }
    // The planted case: the old accent kept on the dark stage.
    const planted = html.replace(/(\.cat-stage\[data-cat-theme='dark'\][^}]*--cat-accent:\s*)#[0-9a-f]{6}/i, '$1#2f5d8a');
    assert.notEqual(planted, html);
    const found = contrastProblems(planted);
    assert.ok(found.some((p) => /^dark link text: #2f5d8a on #16181b is 2\.[5-7]\d:1, needs 4\.5:1$/.test(p)), found.join(' | '));
  });

  test('catalogue.html?only=<id> keeps one card, and an unknown id marks the page missing', async () => {
    await ensure();
    const html = readFileSync(join(freshOut, 'catalogue.html'), 'utf8');
    const script = html.match(/<\/main>\n<script>([\s\S]*?)<\/script>/)[1];
    const page = (search) => {
      const cards = ['kit-thread-edge', 'h-cards-lift', 'kit-bounce'].map((id) => ({ dataset: { option: id }, removed: false, remove() { this.removed = true; } }));
      const documentElement = { dataset: {} };
      new Function('location', 'document', script)({ search }, { documentElement, querySelectorAll: (sel) => (sel === 'article.cat-option' ? cards : []) });
      return { kept: cards.filter((c) => !c.removed).map((c) => c.dataset.option), only: documentElement.dataset.catOnly };
    };
    assert.deepEqual(page('?only=kit-thread-edge'), { kept: ['kit-thread-edge'], only: 'kit-thread-edge' });
    assert.deepEqual(page('?only=no-such-option'), { kept: [], only: 'missing' });
    assert.deepEqual(page(''), { kept: ['kit-thread-edge', 'h-cards-lift', 'kit-bounce'], only: undefined });
    // It runs before the setup module, and the render-blocking head() hooks stay for every demo.
    assert.ok(html.indexOf(script) < html.indexOf('const demos = Object.assign'));
    assert.match(html, /<script type="module" blocking="render">[\s\S]*demo\.head\?\.\(kit\)/);
  });

  test('catalogue-next.html?option=<id> marks the page with a known option id, and offers blocks and a picture to mark', async () => {
    await ensure();
    const html = readFileSync(join(freshOut, 'catalogue-next.html'), 'utf8');
    const script = html.match(/<\/style>\n<script>([\s\S]*?)<\/script>/)[1];
    const page = (search) => {
      const documentElement = { dataset: {} };
      new Function('location', 'document', script)({ search }, { documentElement });
      return documentElement.dataset.catOption;
    };
    assert.equal(page('?option=h-pages-stagger'), 'h-pages-stagger');
    assert.equal(page('?option=no-such-option'), undefined);
    assert.equal(page(''), undefined);
    assert.ok(html.indexOf(script) < html.indexOf('<script type="module" blocking="render">'), 'it runs before the head() hooks');
    for (const n of [1, 2, 3]) assert.ok(html.includes(`data-cat-next-block="${n}"`), `block ${n}`);
    assert.match(html, /<img class="cat-next-picture" data-cat-next-picture src="demo\/harbour\.svg"/);
    assert.doesNotMatch(html.replace(script, ''), /pgc-|h-pages-/, 'the page names no option');
  });

  test('README holds the release rules and its commands match the defaults', () => {
    const readme = readFileSync(join(SOURCE_DIR, 'README.md'), 'utf8').replace(/\s+/g, ' ');
    const rules = [
      ['state in data- or aria- attributes', /State goes in `data-` or `aria-` attributes.*`layout: stable` option fails the layout check when it toggles a class/],
      ['a markup sketch', /Every `use\.js` with code starts with a comment that sketches its markup/],
      ['three use.js forms', /a block `\{ \.\.\. \}`.*an ES module.*`<script type="module">`.*a comment only, for a CSS-only option/],
      ['binds only its own elements', /A script binds only to elements its option marks/],
      ['anchors in its own demo', /an anchor inside the option's own demo/],
      ['history date', /`date` is the pick date on a picked sighting and the offer date otherwise/],
      ['harvest fillers', /A harvest lane may file its own new fillers/],
      ['site names', /`tools\.mdostal\.com`, `audit\.mdostal\.com`, `mdostal\.com` or `Ariadne`/],
      ['revised entries', /A `revised` entry records a change to the option's `sees` or `spec`.*It is not an offering and never a pick/],
      ['dialogs and scroll lock', /Dialogs do not lock page scroll; the copier adds a lock if the page needs one/],
      ['numbers at the demo size', /menu glide's `travelPx` 108 assumes the demo's four items/],
      ['durationMs', /`durationMs` runs from the trigger until the last thing stops: delays, stagger and a loader's iterations are included/],
      ['a resize', /A resize counts its largest edge travel as `travelPx` and its size ratio as `scale`/],
      ['typed View Transition root', /A typed View Transition's root group keeps the browser's 250 ms; only the option's own named groups are timed/],
      ['script-repeat and hook variables', /`script-repeat`.*`no-keyframes`[\s\S]*`--mk-toast-bg`, `--mk-toast-fg`, `--mk-toast-border`, `--mk-focus` and `--mk-error`|`--mk-toast-bg`, `--mk-toast-fg`, `--mk-toast-border`, `--mk-focus` and `--mk-error`[\s\S]*`script-repeat`.*`no-keyframes`/],
      ['the new floor parts', /Copy alone.*Typed View Transitions|Typed View Transitions.*WCAG 2\.2\.2.*spread.*Tabs from the keyboard.*Copy alone/],
      ['data-motion in the floor', /under `html\[data-motion="reduce"\]` with no preference/],
      ['the release build', /`dist\/`.*`docs\/motion-kit\/catalogue\/dist\/`.*fails when a file in `dist\/` differs/],
      ['four sites', /Ariadne, tools\.mdostal\.com, audit\.mdostal\.com and mdostal\.com, written as hex, `rgb\(\)` or `hsl\(\)`/],
      ['default ten', /`--min-per-kind` \(default 10\)/],
      ['release command', /npm run catalogue:release.*version 1\.0\.0/],
    ];
    const missing = rules.filter(([, re]) => !re.test(readme)).map(([what]) => what);
    assert.deepEqual(missing, []);
    assert.doesNotMatch(readme, /default 0\)|against Ariadne's brand colours\./);
  });
});
