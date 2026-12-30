#!/usr/bin/env node
// build.mjs: build the motion option catalogue. MIT, (c) 2026 Mathew Dostal.
//
//   node catalogue/build.mjs <out-dir> [--version X.Y.Z] [--source DIR] [--min-per-kind N (default 10)] [--kinds a,b]
//
// Validates the sources (validate.mjs), appends every <source>/history-*.json to its options, and writes
// to <out-dir>:
//   catalogue.json       { schema: 1, kind: 'dostal-motion-catalogue', version, budget, kinds, options }
//   catalogue.html       every option's demo, with its budget label, code and floor notes
//   catalogue-next.html  the page the navigation demos go to
//   options.css          every option's use.css, as the two pages load it
//   motion-kit.js, js/<tier>-<kind>.js   what the demos run
//   demo/*                the demo pictures, from <source>/<tier>/demo/ (the catalogue's own, neutral copies)
// The release build is committed in catalogue/dist/ (npm run catalogue:release, version 1.0.0) and copied to
// docs/motion-kit/catalogue/dist/ for Pages; a test checks both equal a fresh build. The format is in README.md.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, KIT, TIERS, parseArgs, validateCatalogue } from './validate.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const OPTION_ORDER = ['id', 'kind', 'alsoFits', 'name', 'sees', 'trigger', 'spec', 'liveliness', 'budget', 'reducedMotion', 'hoverTwin', 'touch', 'layout', 'use', 'demo', 'history', 'sources'];

/** The public form of a loaded option: no source-only fields, defaults filled, fields in a fixed order. */
export function publicOption(o) {
  const full = { ...o, alsoFits: o.alsoFits ?? [], history: o.history ?? [], use: { css: o.use?.css ?? '', ...(o.use?.js ? { js: o.use.js } : {}) } };
  const out = {};
  for (const k of OPTION_ORDER) if (full[k] !== undefined) out[k] = full[k];
  return out;
}

/** Options in catalogue order: by kind, then seed, harvest, new, then as written. */
function ordered(options) {
  const kindAt = new Map(KINDS.map((k, i) => [k.id, i]));
  const tierAt = { seed: 0, harvest: 1, new: 2 };
  return options.map((o, i) => ({ o, i })).sort((a, b) => kindAt.get(a.o.kind) - kindAt.get(b.o.kind) || tierAt[a.o._tier] - tierAt[b.o._tier] || a.i - b.i).map((x) => x.o);
}

const PAGE_CSS = `
  :root { color-scheme: light; --cat-bg: #f6f6f3; --cat-panel: #ffffff; --cat-ink: #1b1d1f; --cat-muted: #52585e; --cat-line: #d6d5cf;
    --cat-stage: #ecebe6; --cat-focus: #1d4ed8; --cat-fit: #1d6534; --cat-out: #8a3b00; --cat-accent: #2f5d8a; --cat-accent-ink: #ffffff;
    --cat-danger: #a1271e; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--cat-bg); color: var(--cat-ink); font: 16px/1.5 ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; }
  a { color: var(--cat-accent); }
  :focus-visible { outline: 2px solid var(--cat-focus); outline-offset: 2px; }
  .cat-skip { position: absolute; left: -9999px; top: 0; }
  .cat-skip:focus { left: 1rem; top: 1rem; z-index: 10; background: var(--cat-panel); padding: 0.5rem 0.75rem; }
  header, main, footer { max-width: 80rem; margin: 0 auto; padding: 0 1.25rem; }
  header { padding-top: 2rem; display: grid; gap: 0.75rem; }
  header h1 { margin: 0; font-size: clamp(1.6rem, 3vw, 2.2rem); line-height: 1.15; }
  header p { margin: 0; max-width: 60rem; color: var(--cat-muted); }
  .cat-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
  .cat-rules { margin: 0; padding-left: 1.25rem; color: var(--cat-muted); font-size: 0.92rem; }
  nav ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; font-size: 0.95rem; }
  main { display: grid; gap: 2.5rem; padding-top: 1.5rem; padding-bottom: 3rem; }
  .cat-kind > h2 { margin: 0 0 0.25rem; font-size: 1.35rem; }
  .cat-kind > p { margin: 0 0 1rem; color: var(--cat-muted); }
  .cat-grid { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 22rem), 1fr)); align-items: start; }
  .cat-option { min-width: 0; background: var(--cat-panel); border: 1px solid var(--cat-line); border-radius: 12px; padding: 1rem; display: grid; gap: 0.6rem; align-content: start; }
  .cat-option h3 { margin: 0; font-size: 1.08rem; }
  .cat-meta, .cat-sees { margin: 0; font-size: 0.92rem; }
  .cat-meta { color: var(--cat-muted); }
  .cat-budget { margin: 0; font-size: 0.92rem; font-weight: 600; }
  .cat-budget.is-fit { color: var(--cat-fit); }
  .cat-budget.is-out { color: var(--cat-out); }
  .cat-budget ul { margin: 0.2rem 0 0; padding-left: 1.2rem; font-weight: 400; }
  .cat-stage { position: relative; block-size: 16rem; overflow: auto; border-radius: 10px; background: var(--cat-stage); color: var(--cat-ink); padding: 1rem; display: grid; place-items: center; }
  /* A stage a theme switch has turned dark: every page token a demo reads gets a dark value (4.5:1 text, 3:1 lines and focus). */
  .cat-stage[data-cat-theme='dark'] { background: #16181b; color: #eceae4; --cat-panel: #212428; --cat-line: #3a3f44; --cat-ink: #eceae4;
    --cat-muted: #a8aeb4; --cat-fit: #7fcf98; --cat-accent: #8ab4e0; --cat-accent-ink: #16181b; --cat-focus: #93c5fd; --cat-danger: #f28b82; }
  .cat-controls { display: flex; gap: 0.5rem; }
  .cat-option details { font-size: 0.9rem; }
  .cat-option summary { cursor: pointer; }
  .cat-option dl { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 0.75rem; margin: 0.5rem 0; }
  .cat-option dt { font-weight: 600; }
  .cat-option dd { margin: 0; }
  pre { margin: 0.5rem 0 0; max-height: 18rem; overflow: auto; background: #f0efea; border: 1px solid var(--cat-line); border-radius: 8px; padding: 0.75rem; font-size: 0.8rem; }
  footer { padding-bottom: 3rem; color: var(--cat-muted); font-size: 0.9rem; }
  /* Neutral demo pieces options may use in demoHtml (see README). */
  .cat-btn { min-height: 2.5rem; padding: 0 1rem; border: 1px solid var(--cat-line); border-radius: 8px; background: var(--cat-panel); color: var(--cat-ink); font: inherit; font-weight: 550; cursor: pointer; }
  .cat-btn-solid { min-height: 2.5rem; padding: 0 1.1rem; border: 1px solid var(--cat-accent); border-radius: 6px; background: var(--cat-accent); color: var(--cat-accent-ink); font: inherit; cursor: pointer; }
  .cat-btn-line { min-height: 2.5rem; padding: 0 1.1rem; border: 1px solid var(--cat-accent); border-radius: 6px; background: transparent; color: var(--cat-accent); font: inherit; cursor: pointer; }
  .cat-card { display: grid; gap: 0.25rem; max-width: 18rem; padding: 0.9rem 1rem; border: 1px solid var(--cat-line); border-radius: 8px; background: var(--cat-panel); color: inherit; text-decoration: none; }
  .cat-panel { display: grid; gap: 0.5rem; justify-items: start; padding: 1rem; border-radius: 10px; background: var(--cat-panel); border: 1px solid var(--cat-line); }
  .cat-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; inline-size: min(100%, 20rem); }
  .cat-list > li { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem 0.4rem 0.75rem; border: 1px solid var(--cat-line); border-radius: 8px; background: var(--cat-panel); }
  .cat-thumb { display: block; position: relative; inline-size: 12rem; block-size: 8rem; overflow: hidden; border: 1px solid var(--cat-line); border-radius: 6px; }
  .cat-thumb img { display: block; inline-size: 100%; block-size: 100%; object-fit: cover; }
  .cat-avatar { inline-size: 2.5rem; block-size: 2.5rem; border-radius: 50%; display: grid; place-items: center; font-weight: 700; color: #fff; text-decoration: none; box-shadow: 0 0 0 3px var(--cat-stage); }
  .cat-stack { display: grid; gap: 0.75rem; justify-items: center; inline-size: 100%; }
  .cat-sr { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .cat-copy { margin: 0; max-inline-size: 22rem; }
  .cat-big { font-size: 2.6rem; font-weight: 700; letter-spacing: -0.02em; }
  .cat-lead { margin: 0; font-size: 1.4rem; font-weight: 700; text-align: center; }
  .cat-checks { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; color: var(--cat-fit); }
  .cat-checks > li { display: flex; gap: 0.5rem; align-items: center; color: var(--cat-ink); }
  .cat-checks svg { color: var(--cat-fit); }
  .cat-toasts { inline-size: min(100%, 20rem); min-block-size: 3.5rem; }
  .cat-grip { min-inline-size: 2.25rem; min-block-size: 2.25rem; border: 0; border-radius: 6px; background: transparent; color: var(--cat-muted); font: inherit; font-size: 1.1rem; }
  .cat-list > li:has(.cat-grip) { justify-content: start; }
  .cat-del { min-block-size: 2rem; border: 0; border-radius: 6px; background: transparent; color: var(--cat-danger); font: inherit; font-weight: 600; padding: 0 0.6rem; cursor: pointer; }
  .cat-swipes { display: grid; gap: 0.5rem; inline-size: min(100%, 20rem); }
  .cat-swipe { border: 1px solid var(--cat-line); border-radius: 10px; }
  .cat-swipe .mk-swipe-content { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.75rem 0.9rem; }
  .cat-hint { color: var(--cat-muted); }
  .cat-act { min-inline-size: 4.75rem; border: 0; font: inherit; font-weight: 600; color: var(--cat-accent-ink); background: var(--cat-accent); }
  .cat-act.is-danger { background: var(--cat-danger); }
  .cat-fan { --mk-fan-anchor: 0.5; }
  .cat-depth-wrap { inline-size: 100%; display: grid; gap: 0.5rem; justify-items: center; --mk-depth-card: 7.5rem; }
  .cat-depth-wrap > [data-depth] { inline-size: 100%; }
  .cat-depth-card { aspect-ratio: 4 / 3; border-radius: 10px; display: grid; place-items: end start; padding: 0.6rem; color: #fff; font-weight: 700; }
  .cat-thumbs { display: flex; gap: 0.75rem; flex-wrap: wrap; justify-content: center; }
  .cat-thumb.is-small { inline-size: 8rem; block-size: 6rem; }
  /* Kit tokens the demos set: neutral, never a site's brand. */
  :root { --mk-thread: var(--cat-accent); }
  .cat-stage { --mk-thread: var(--cat-accent); --mk-toast-bg: var(--cat-panel); --mk-toast-fg: var(--cat-ink); --mk-toast-border: var(--cat-line); --mk-swipe-bg: var(--cat-panel); --mk-focus: var(--cat-focus); }
  @media (hover: hover) {
    .cat-btn:hover { border-color: var(--cat-muted); }
  }
`;

function budgetLabel(o, budget) {
  if (o.budget.fits) return '<p class="cat-budget is-fit">Fits the budget.</p>';
  const items = o.budget.trips.map((t) => `<li>${esc(budget.byId.get(t).says)} <span class="cat-sr">(rule ${esc(t)})</span></li>`).join('');
  return `<div class="cat-budget is-out"><p>Outside the budget:</p><ul>${items}</ul></div>`;
}

function optionCard(o, budget, kindName) {
  const also = o.alsoFits?.length ? ` · Also fits: ${o.alsoFits.map((k) => esc(kindName(k))).join(', ')}` : '';
  const rows = [
    ['Triggers', o.trigger.join(', ')],
    ['Timing', `${o.spec.durationMs} ms, ${o.spec.easing}`],
    ['Travel', `${o.spec.travelPx} px`],
    ['Scale', o.spec.scale ? o.spec.scale.join(' to ') : 'none'],
    ['Moves', o.spec.properties.join(', ')],
    ['Reduced motion', o.reducedMotion],
    ...(o.hoverTwin ? [['Keyboard twin', o.hoverTwin]] : []),
    ['Touch', o.touch],
    ['Layout', o.layout === 'stable' ? 'stable: nothing around it moves' : 'changes: it moves its own container by design'],
    ['Picked', o.history?.some((h) => h.picked) ? o.history.filter((h) => h.picked).map((h) => `${h.site} (${h.pickedBy}, ${h.date})`).join('; ') : 'not yet'],
  ];
  return `
      <article class="cat-option" id="opt-${esc(o.id)}" aria-labelledby="h-${esc(o.id)}" data-option="${esc(o.id)}">
        <h3 id="h-${esc(o.id)}" tabindex="-1">${esc(o.name)}</h3>
        <p class="cat-meta">${esc(kindName(o.kind))}${also} · ${esc(o.liveliness)}</p>
        ${budgetLabel(o, budget)}
        <p class="cat-sees">${esc(o.sees)}</p>
        <div class="cat-stage" id="${esc(o.demo)}" data-cat-stage="${esc(o.id)}" data-cat-trigger="${esc(o.trigger.join(' '))}" role="group" aria-label="Demo: ${esc(o.name)}">
${o.demoHtml}
        </div>
        <div class="cat-controls"><button class="cat-btn" type="button" data-cat-play="${esc(o.id)}" hidden>Play ${esc(o.name)}</button></div>
        <details>
          <summary>How it behaves, and its code</summary>
          <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          ${o.use.css ? `<p>CSS</p><pre><code>${esc(o.use.css)}</code></pre>` : ''}
          ${o.use.js ? `<p>JavaScript</p><pre><code>${esc(o.use.js)}</code></pre>` : ''}
          <p>Sources: ${o.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.title)}</a> (${esc(s.licence)}, took ${esc(s.took)})`).join('; ')}</p>
        </details>
      </article>`;
}

function headScripts(demoFiles) {
  const imports = demoFiles.map((f, i) => `import d${i} from './${f}';`).join('\n');
  const list = demoFiles.map((_, i) => `d${i}`).join(', ');
  return { imports, list };
}

/** The HTML of catalogue.html. */
export function renderPage({ options, budget, version, demoFiles }) {
  const kindName = (id) => KINDS.find((k) => k.id === id)?.name ?? id;
  const { imports, list } = headScripts(demoFiles);
  const sections = KINDS.map((k) => {
    const opts = options.filter((o) => o.kind === k.id);
    const also = options.filter((o) => o.alsoFits?.includes(k.id));
    const note = `${opts.length} option${opts.length === 1 ? '' : 's'}${k.core ? ' (a core kind)' : ''}${also.length ? `; also fitting here: ${also.map((o) => `<a href="#opt-${esc(o.id)}">${esc(o.name)}</a>`).join(', ')}` : ''}.`;
    return `
    <section class="cat-kind" id="kind-${k.id}" aria-labelledby="k-${k.id}">
      <h2 id="k-${k.id}">${esc(k.name)}</h2>
      <p>${note}</p>
      ${opts.length ? `<div class="cat-grid">${opts.map((o) => optionCard(o, budget, kindName)).join('')}
      </div>` : '<p>No options yet.</p>'}
    </section>`;
  }).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Motion option catalogue ${esc(version)}</title>
<meta name="description" content="Motion options by kind, each with a live demo, its budget label, its reduced-motion and keyboard behaviour, and its code.">
<link rel="stylesheet" href="options.css">
<style>${PAGE_CSS}</style>
<script type="module" blocking="render">
import * as kit from './motion-kit.js';
${imports}
for (const d of [${list}]) for (const demo of Object.values(d)) demo.head?.(kit);
</script>
</head>
<body>
<a class="cat-skip" href="#kinds">Skip to the options</a>
<header>
  <h1>Motion option catalogue</h1>
  <p>Version ${esc(version)}. ${options.length} options in ${new Set(options.map((o) => o.kind)).size} kinds. Every demo shows its end state under reduced motion, has a keyboard twin for any hover, and moves nothing outside its own box. Each card says whether the option fits the house budget; one outside it is still a choice, labelled.</p>
  <div class="cat-bar"><button class="cat-btn" type="button" id="cat-reduce" aria-pressed="false">Reduce motion</button></div>
  <details>
    <summary>The budget (${budget.budget.rules.length} rules)</summary>
    <ul class="cat-rules">${budget.budget.rules.map((r) => `<li><strong>${esc(r.id)}</strong>: ${esc(r.says)}</li>`).join('')}</ul>
  </details>
  <nav aria-label="Kinds" id="kinds">
    <ul>${KINDS.map((k) => `<li><a href="#kind-${k.id}">${esc(k.name)} (${options.filter((o) => o.kind === k.id).length})</a></li>`).join('')}</ul>
  </nav>
</header>
<main>${sections}
</main>
<script>
// catalogue.html?only=<id> keeps that option's card and removes the others (the browser floor opens one option at a
// time). A classic script, so it runs before the deferred setup module below. An unknown id leaves no card and marks
// the page data-cat-only="missing". The head() hooks above still ran for every demo.
{
  const only = new URLSearchParams(location.search).get('only');
  if (only !== null) {
    let kept = 0;
    for (const card of document.querySelectorAll('article.cat-option')) {
      if (card.dataset.option === only) kept += 1;
      else card.remove();
    }
    document.documentElement.dataset.catOnly = kept ? only : 'missing';
  }
}
</script>
<footer>MIT, part of <a href="https://github.com/mdostal/dostal-tools">dostal-tools</a> (motion-kit/catalogue). The format: motion-kit/catalogue/README.md.</footer>
<script type="module">
import * as kit from './motion-kit.js';
${imports}
const demos = Object.assign({}, ${list});
const plays = new Map();
for (const stage of document.querySelectorAll('[data-cat-stage]')) {
  const id = stage.dataset.catStage;
  try {
    const api = demos[id]?.setup?.(stage, kit);
    if (api && typeof api.play === 'function') {
      plays.set(id, api.play);
      const b = document.querySelector('[data-cat-play="' + id + '"]');
      b.hidden = false;
      b.addEventListener('click', () => api.play());
    }
  } catch (e) {
    stage.dataset.catError = String(e);
    console.error('demo ' + id + ': ' + e);
  }
}
const reduce = document.getElementById('cat-reduce');
reduce.addEventListener('click', () => {
  const on = document.documentElement.dataset.motion !== 'reduce';
  if (on) document.documentElement.dataset.motion = 'reduce';
  else delete document.documentElement.dataset.motion;
  reduce.setAttribute('aria-pressed', String(on));
});
window.catalogue = { ready: true, hasPlay: (id) => plays.has(id), play: (id) => Promise.resolve(plays.get(id)?.()) };
</script>
</body>
</html>
`;
}

/**
 * The HTML of catalogue-next.html: the page the navigation demos go to, and come back from.
 * `?option=<id>` (a known option id) sets data-cat-option on <html> before the head() hooks run, so a page change's
 * hook can add its own class and View Transition types. The page names no option: it offers three blocks
 * (data-cat-next-block="1".."3") and one big picture (data-cat-next-picture) for the hooks to mark.
 */
export function renderNextPage({ demoFiles, ids = [] }) {
  const { imports, list } = headScripts(demoFiles);
  const known = JSON.stringify(ids).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>A page about harbours: motion option catalogue</title>
<link rel="stylesheet" href="options.css">
<style>${PAGE_CSS}
  main { max-width: 46rem; }
  h1 { inline-size: fit-content; font-size: 2.25rem; line-height: 1.15; margin: 2rem 0 1rem; }
  main { gap: 1rem; padding-top: 0; }
  main > h1 { margin-bottom: 0; }
  .cat-next-block > p { margin: 0; }
  .cat-next-picture { display: block; inline-size: 100%; block-size: auto; aspect-ratio: 3 / 2; border-radius: 10px; }
</style>
<script>
{
  const option = new URLSearchParams(location.search).get('option');
  if (option && ${known}.includes(option)) document.documentElement.dataset.catOption = option;
}
</script>
<script type="module" blocking="render">
import * as kit from './motion-kit.js';
${imports}
for (const d of [${list}]) for (const demo of Object.values(d)) demo.head?.(kit);
</script>
</head>
<body>
<main>
  <h1>A page about harbours</h1>
  <section class="cat-next-block" data-cat-next-block="1">
    <p>The page a navigation demo goes to. Go back to see the way back.</p>
  </section>
  <section class="cat-next-block" data-cat-next-block="2">
    <img class="cat-next-picture" data-cat-next-picture src="demo/harbour.svg" width="1200" height="800" alt="A harbour at sunset, wide.">
  </section>
  <section class="cat-next-block" data-cat-next-block="3">
    <p>Boats come in on the evening tide. <a href="catalogue.html" id="cat-back">Back to the catalogue</a></p>
  </section>
</main>
</body>
</html>
`;
}

/** Build the catalogue from `source` into `out`. Returns { catalogue, errors }; writes nothing when there are errors. */
export async function build({ out, source, version = '0.0.0-dev', minPerKind = 0, kinds = null }) {
  const { options, demos, budget, errors } = await validateCatalogue(source, { minPerKind, kinds });
  // Demo pictures: each tier's demo/ folder. The catalogue keeps its own neutral copies, never the kit
  // demo's pictures (which carry a site's colour).
  const pictures = new Map();
  for (const tier of TIERS) {
    const d = join(source, tier, 'demo');
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).sort()) {
      if (pictures.has(f)) errors.push(`${tier}/demo/${f}: is also ${pictures.get(f).rel}; give it another name`);
      else pictures.set(f, { file: join(d, f), rel: `${tier}/demo/${f}` });
    }
  }
  if (errors.length) return { errors };
  const list = ordered(options);
  const catalogue = {
    schema: 1,
    kind: 'dostal-motion-catalogue',
    version,
    budget: budget.budget,
    kinds: KINDS.map(({ id, name, core }) => ({ id, name, core })),
    options: list.map(publicOption),
  };
  mkdirSync(join(out, 'js'), { recursive: true });
  mkdirSync(join(out, 'demo'), { recursive: true });
  const demoFiles = demos.map((d) => {
    const name = `js/${d.tier}-${d.kind}.js`;
    copyFileSync(d.file, join(out, name));
    return name;
  });
  copyFileSync(join(KIT, 'motion-kit.js'), join(out, 'motion-kit.js'));
  for (const [f, p] of pictures) copyFileSync(p.file, join(out, 'demo', f));
  const css = list.filter((o) => o.use?.css).map((o) => `/* ${o.id} (${o.kind}) */\n${o.use.css}\n`).join('\n');
  writeFileSync(join(out, 'options.css'), `/* Every option's use.css, as catalogue.html loads it. Built by motion-kit/catalogue/build.mjs. */\n\n${css}`);
  writeFileSync(join(out, 'catalogue.json'), `${JSON.stringify(catalogue, null, 2)}\n`);
  writeFileSync(join(out, 'catalogue.html'), renderPage({ options: list.map((o) => ({ ...publicOption(o), demoHtml: o.demoHtml })), budget, version, demoFiles }));
  writeFileSync(join(out, 'catalogue-next.html'), renderNextPage({ demoFiles, ids: list.map((o) => o.id) }));
  return { catalogue, errors: [] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
    if (args.rest.length !== 1) throw new Error('give the output directory: node catalogue/build.mjs <out-dir>');
  } catch (e) {
    console.error(`build: ${e.message}`);
    process.exit(2);
  }
  const out = resolve(args.rest[0]);
  const version = args.version ?? JSON.parse(readFileSync(join(KIT, 'package.json'), 'utf8')).version;
  const { catalogue, errors } = await build({ out, source: args.source, version, minPerKind: args.minPerKind, kinds: args.kinds });
  if (errors.length) {
    for (const e of errors) console.error(e);
    console.error(`build: ${errors.length} problem(s); nothing written`);
    process.exit(1);
  }
  console.log(`build: ${catalogue.options.length} option(s), version ${version}, written to ${out}`);
}
