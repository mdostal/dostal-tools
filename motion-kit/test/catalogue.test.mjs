// The motion option catalogue: the budget, the validator, the build and the seed (no browser).
// Story motion-option-catalogue; the behaviour is in catalogue/specs/motion-option-catalogue.feature.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import {
  KINDS, KIT, SOURCE_DIR, budgetFindings, classesOf, cssRules, decls, guardFindings, labelProblems, loadBudget, loadSources, specTrips,
  validateCatalogue,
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
  test('a valid source passes, with the default --min-per-kind 0', async () => {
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

  test('--min-per-kind counts each kind in --kinds; the default 0 passes', async () => {
    const root = dir('min');
    source(root, 'new', 'cards', [option('g-one')]);
    await run(process.execPath, [VALIDATE, '--source', root]);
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
    const site = new RegExp(SITE_COLOURS.join('|'), 'i');
    for (const f of built) assert.doesNotMatch(readFileSync(f, 'utf8'), site, f.slice(seedOut.length + 1));
    // The planted case: the kit demo's own tower picture has Ariadne's thread colour, so the catalogue keeps a neutral copy.
    assert.match(readFileSync(join(KIT, 'demo', 'tower.svg'), 'utf8'), site);
  });

  test('later lanes may reuse a kit function in a new option and name a seed option in history-*.json (seed checks look at the seed only)', async () => {
    const root = dir('lanes');
    cpSync(SOURCE_DIR, root, { recursive: true, filter: (s) => !/\.(mjs|md)$/.test(s) && !s.includes(`${join(SOURCE_DIR, 'specs')}`) });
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
