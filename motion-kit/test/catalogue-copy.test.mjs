// Each option's copyable code, alone and next to others, on a blank page in Chromium (story motion-catalogue-release,
// AC2; catalogue/specs/motion-catalogue-release.feature, rule "Each option's copyable code works alone and next to
// others"). What is pasted is what a person copies: the option's use.css block, its use.js in its own form (a classic
// block, or a <script type="module">), and the markup its use.js comment sketches (copy-host.mjs says how a sketch is
// read). demoHtml is never used. The host page has a logo link <a href="/home"><img alt="Home"></a>, a control before
// and after, and a plain image link; it comes light and dark.
//  - The floor on the copy: under prefers-reduced-motion and under html[data-motion="reduce"] it is at its end state
//    50 ms after its trigger with nothing running; a hover has its keyboard twin and a tap leaves no stuck hover; the
//    boxes outside it hold still (after it too for a layout: stable option); at normal motion it moves; no page errors.
//  - Promised announcements land in a live region that was there first; screen-reader text is visually hidden.
//  - Focus that comes back after a dialog, menu, popover, viewer or notice closes comes from the copy's own focus()
//    call (not the browser's <dialog> restore), and never lands on <body>.
//  - Every var() a block reads has a source. Form fields are readable on the dark host.
//  - Varied markup (four tabs, a second tab selected, a fifth link, three and nine menu items); three options and the
//    logo on one page, as classic scripts and as modules; what a script really moves against spec.travelPx.
//  - Planted faults (fixtures at the end) prove the checks fail.
// Free of three artefacts of the earlier copy checks: <html>'s own `root` view-transition name is not "named at rest";
// the sketch's wrapper line is kept; a menu is held to what its use.js says (opens below its button, no flip), not to
// the viewport edge.
// CATALOGUE_SOURCE=<dir> runs it on another source directory; COPY_ONLY=<id,id> on some options only.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { SOURCE_DIR, loadSources } from '../catalogue/validate.mjs';
import { PICTURE, classesIn, formOf, hostPage, sketchLines, sketchMarkup, suppliesOf, varReads, varSets, withGlue } from './copy-host.mjs';

const SOURCE = process.env.CATALOGUE_SOURCE || SOURCE_DIR;
const ONLY = process.env.COPY_ONLY ? new Set(process.env.COPY_ONLY.split(',')) : null;
const { options: ALL, errors: loadErrors } = await loadSources(SOURCE);
assert.deepEqual(loadErrors, [], 'the sources load');
const OPTIONS = ALL.filter((o) => !ONLY || ONLY.has(o.id));
const BY_ID = new Map(ALL.map((o) => [o.id, o]));
const KIT_JS = readFileSync(new URL('../motion-kit.js', import.meta.url), 'utf8');
const KIT_CSS = readFileSync(new URL('../motion-kit.css', import.meta.url), 'utf8');
const CONCURRENCY = Number(process.env.COPY_CONCURRENCY) || 6;
const TIMING = !!process.env.COPY_TIMING;
/** How long a promised announcement may take to land in its live region (a wait on that state, bounded). */
const ANNOUNCE_MAX_MS = 2000;

// Kit tokens (motion-kit.css :root), the kit hooks a block may read with a fallback (README), and what the kit sets.
const KIT_TOKENS = new Set([...KIT_CSS.slice(0, KIT_CSS.indexOf('}')).matchAll(/(--mk-[\w-]+)\s*:/g)].map((m) => m[1]));
const KIT_HOOKS = new Set(['--mk-toast-bg', '--mk-toast-fg', '--mk-toast-border', '--mk-focus', '--mk-error']);
const KIT_SETS = varSets(KIT_JS);

// ---------------------------------------------------------------------------------------------------------------
// Glue: only where a sketch is a fragment. Each entry says why. `pre` binds the free identifiers the snippet says
// "your code supplies" (left out when the snippet declares the name itself, or its comment says
// "Your code supplies name(...)": the host page stubs those); `post` is the call your code makes, registered as
// window.__copyDrive; `markup` adds what the sketch leaves to your page, left out when `has` matches the sketch;
// `supply` is a stub that does what the comment says your code does (calls back), where the plain stub is not
// enough; `drive` says how a person sets it off when the trigger alone does not say (default: from spec trigger);
// `unless` drops the whole entry when the snippet wires itself. Nothing here edits the copy.
// ---------------------------------------------------------------------------------------------------------------
const NOTIFY = (call) => ({ drive: 'call', post: `window.__copyDrive = () => ${call};`, why: 'a notice is sent by your code: the call is the one the snippet exports' });
const GLUE = [
  [/^new-toasts-(quiet-fade|dot-pulse|edge-slide|spring-pop|bell-ring)$/, NOTIFY("notify('Draft saved')")],
  ['new-toasts-undo-timer', NOTIFY("undoable('Row deleted', () => {})")],
  ['new-toasts-banner-expand', NOTIFY("showBanner('The service is back')")],
  ['new-toasts-error-nudge', NOTIFY("failed('Could not save', () => {})")],
  ['new-toasts-status-roll', NOTIFY("say('Synced just now')")],
  ['new-toasts-saving-morph', { drive: 'call', post: 'window.__copyDrive = () => { saving(); requestAnimationFrame(saved); };', why: 'your code calls saving() and saved() around a save' }],
  ['new-ff-error-calm', { pre: { form: "document.querySelector('#copy form')", input: "document.querySelector('#copy input')", save: '() => {}' }, drive: { type: 'ana', press: 'Enter' }, why: 'form, input and save() are your own' }],
  ['new-ff-valid-check', { pre: { input: "document.querySelector('#copy input')", status: "document.querySelector('#copy [role=status]')" }, drive: { type: 'ana@example.com' }, why: 'input and status are your own elements' }],
  ['new-ff-validity-tint', { pre: { input: "document.querySelector('#copy input')" }, drive: { type: 'longenough' }, why: 'input is your own element' }],
  ['new-ff-char-counter', { pre: { area: "document.querySelector('#copy textarea')", count: "document.querySelector('#copy [data-max]')", sr: "document.querySelector('#copy [aria-live]')" }, drive: { type: 'x'.repeat(66) }, why: 'the textarea, counter and live line are your own elements' }],
  ['new-ff-strength-meter', { pre: { input: "document.querySelector('#copy input')", bars: "document.querySelector('#copy [class*=bars]')", word: "document.querySelector('#copy [id=strength]')" }, drive: { type: 'Harbour-lights-2026' }, why: 'input, bars and word are your own elements' }],
  ['new-ff-confirm-button', { has: /<form\b/, markup: (m) => `<form>${m}</form>`, pre: { form: "document.querySelector('#copy form')", button: "document.querySelector('#copy form button')", steps: "[...document.querySelectorAll('#copy [data-step]')]", status: "document.querySelector('#copy [role=status]')", save: '() => Promise.resolve()' }, drive: 'click', why: 'the form and save() are your own' }],
  ['new-ff-error-summary', { has: /<form\b/, markup: (m) => `<form><label>Name <input id="first"></label> <button>Send</button></form>${m}`, pre: { form: "document.querySelector('#copy form')", fields: "[...document.querySelectorAll('#copy form input')]", links: "[...document.querySelectorAll('#copy .ff-sum-list a')].slice(0, 1)", title: "document.querySelector('#copy [id=problems-title]')", box: "document.querySelector('#copy [role=group]')", save: '() => {}' }, drive: { target: '#copy form button', how: 'click' }, why: 'the form and its fields are your own (the sketch is the summary only)' }],
  ['new-ff-success-burst', { has: /<input\b/, markup: (m) => `<label>Email <input type="email"></label>${m}`, pre: { input: "document.querySelector('#copy input')", badge: "document.querySelector('#copy [class*=badge]')", status: "document.querySelector('#copy [role=status]') ?? document.createElement('p')" }, drive: { type: 'ana@example.com', press: 'Enter' }, why: 'it bursts on a good email: the test types one and sends the form' }],
  ['new-loading-stepped-bar', { has: /pct/, markup: (m) => `${m}<span class="pct" style="display: inline-block; inline-size: 5ch">0%</span>`, pre: { track: "document.querySelector('#copy [role=progressbar]')", pct: "document.querySelector('#copy .pct')", upload: 'new EventTarget()' }, post: "window.__copyDrive = () => upload.dispatchEvent(Object.assign(new Event('progress'), { lengthComputable: true, loaded: 60, total: 100 }));", drive: 'call', why: 'upload is your request; pct is your label' }],
  ['new-loading-steps-line', { supply: { publishSteps: "(step) => new Promise((ok) => { const q = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce' ? 0 : 150; let k = 0; const next = () => { if (k >= 6) return ok(); step(k >> 1, !!(k & 1)); k++; setTimeout(next, q); }; next(); })" }, why: 'your publishSteps(step) calls step(i, done) as each of the three steps is reached and done: the stub does that, 150 ms apart (at once under reduced motion)' }],
  ['kit-toast-stack', { post: "toasts.push('Second notice', { timeout: 0 }); toasts.push('Third notice', { timeout: 0 }); window.__copyDrive = () => toasts.push('Sample notice', { timeout: 0 });", drive: 'call', why: 'your code pushes the notices (toasts.push, as the snippet shows): a pile of three to fan out, and one more as the trigger; they stay until dismissed, so the 5 s timeout does not end the pile mid-check' }],
  ['kit-swipe-actions', { drive: { dx: -140, target: '#copy .mk-swipe-content' }, why: 'a swipe is a drag on the row' }],
  [/^new-search-(results-rise|highlight|pop)$/, { drive: { type: 'sam' }, why: 'it reacts to typing' }],
  ['new-rows-undo-strip', { unless: /addEventListener\(\s*['"]click/, post: "for (const row of document.querySelectorAll('.nrl-undo-row')) row.addEventListener('click', (e) => { if (e.target.closest('button')) setDeleted(row, !row.hasAttribute('data-deleted')); });", drive: { how: 'click', target: '#copy .nrl-undo-item button' }, why: 'the snippet gives setDeleted(row, deleted); your page calls it from Delete and Undo' }],
  ['new-loading-breathing-status', { unless: /addEventListener\(\s*['"]click/, post: "window.__copyDrive = () => { const box = document.querySelector('.nlp-breath'); return save(box, () => new Promise((ok) => setTimeout(ok, 900))); };", drive: 'call', why: 'the snippet gives save(box, doSave); your page calls it with its own save' }],
  ['new-tn-sticky-shadow', { markup: (m) => m.replace('class="ntn-shadow"', 'class="ntn-shadow" style="block-size: 180px; overflow: auto; background: Canvas"'), drive: { scrollBox: '#copy [role=region]' }, why: 'the sketch asks for "a box with a height and overflow: auto": the test gives the box both' }],
  ['new-tn-scroll-spy', { markup: (m) => m.replace(/<template data-copy-repeat="items"><\/template><\/nav>/, '</nav>').replace(/<section id="setup">Sample text<\/section><template data-copy-repeat="items"><\/template>/, '<section id="setup"><p>Setup</p>' + '<p>Sample text.</p>'.repeat(14) + '</section><section id="usage"><p>Usage</p>' + '<p>Sample text.</p>'.repeat(14) + '</section>').replace('class="ntn-spy-scroll"', 'class="ntn-spy-scroll" style="block-size: 200px"'), drive: { scrollBox: '#copy [role=region]' }, why: 'the sketch names two sections and "…": the test writes both out, in a box with a height' }],
];
const glueOf = (id, js = '') => {
  const g = GLUE.find(([k]) => (typeof k === 'string' ? k === id : k.test(id)))?.[1] ?? {};
  if (g.unless?.test(js)) return {}; // a snippet that wires itself needs no call from your code
  const supplied = new Set(suppliesOf(js));
  const pre = g.pre && Object.fromEntries(Object.entries(g.pre).filter(([k]) => !supplied.has(k)));
  const markup = g.markup && g.has?.test(sketchMarkup(js)) ? undefined : g.markup;
  return { ...g, pre, markup };
};

// ---------------------------------------------------------------------------------------------------------------
// The copy of one option
// ---------------------------------------------------------------------------------------------------------------
const PROMISES = /\bannounc(?:e|es|ed|ing)\b|\breads? out\b|\bspoken\b|\bscreen readers? (?:hear|say)/i;
function copyOf(o) {
  const js = o.use?.js;
  const form = formOf(js);
  const glue = glueOf(o.id, js);
  let markup = sketchMarkup(js);
  if (markup && glue.markup) markup = glue.markup(markup);
  return {
    o, js, form, glue, markup,
    css: o.use?.css ?? '',
    classes: [...classesIn(o.use?.css ?? '')],
    promises: [o.touch, o.sees, o.reducedMotion].filter((t) => typeof t === 'string' && PROMISES.test(t)),
  };
}
const COPIES = new Map(ALL.map((o) => [o.id, copyOf(o)]));

/** Why an option cannot be pasted at all (no browser needed), or ''. */
function unpastable(c) {
  if (c.form === 'none') return 'it has no use.js, so there is no markup sketch to paste (a CSS-only option carries a comment-only use.js that sketches its markup)';
  if (c.form === 'html') return 'its use.js is an HTML <script> tag, not JavaScript in one of the three forms (block, module, comment)';
  if (!c.markup) return 'its use.js comment sketches no markup a person could paste (a `// <tag ...>` line)';
  return '';
}

const scriptOf = (c, as = 'own') => {
  if (c.form !== 'classic' && c.form !== 'module') return [];
  return [{ key: c.o.id, code: withGlue(c.js, c.glue), module: c.form === 'module' || as === 'module' }];
};

/** Problems with the var() reads of a block (static): each needs a source. */
function varProblems(c) {
  const css = c.css;
  const js = c.js ?? '';
  const reads = varReads(css + '\n' + js);
  const sets = new Set([...varSets(css), ...varSets(js), ...varSets(c.markup ?? ''), ...varSets(sketchLines(js).join('\n'))]);
  const kit = /from\s+['"]\.\/motion-kit\.js['"]/.test(js) ? KIT_SETS : new Set();
  const wild = [...sets, ...kit].filter((s) => s.endsWith('*')).map((s) => s.slice(0, -1));
  const out = [];
  for (const [name, fallback] of reads) {
    if (name.startsWith('--cat-')) { out.push(`${name} is a catalogue page token: a copy must not read it`); continue; }
    if (fallback || sets.has(name) || kit.has(name) || KIT_TOKENS.has(name) || KIT_HOOKS.has(name) || wild.some((w) => name.startsWith(w))) continue;
    out.push(`${name} is read with no fallback and nothing sets it (not in the block, its use.js, its sketch, the kit it calls, nor a kit token)`);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Browser
// ---------------------------------------------------------------------------------------------------------------
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1000, height: 720 } };
const TOUCH = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const PAGES = new Map();
let pageN = 0;
const ALLOWED_ON_LEAVE = /ViewTransition opt-in disabled|Transition was aborted because of invalid state/;

async function context(opts = DESKTOP) {
  const ctx = await browser.newContext(opts);
  ctx.setDefaultTimeout(6000);
  await ctx.route('http://copy.test/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (PAGES.has(p)) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGES.get(p) });
    if (p.endsWith('/motion-kit.js')) return route.fulfill({ contentType: 'text/javascript', body: KIT_JS });
    if (p.endsWith('/logo.svg')) return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE(40, 40) });
    // Pictures: a thumbnail size, a big one for big.* and the viewer's picture, a tall page for a scroll peek.
    if (/\.(webp|jpe?g|png|svg|avif|gif)$/.test(p)) return route.fulfill({ contentType: 'image/svg+xml', body: /\/page\./.test(p) ? PICTURE(320, 960) : /\/(big|x)\./.test(p) ? PICTURE(1200, 800) : PICTURE(320, 214) });
    if (p === '/favicon.ico') return route.fulfill({ status: 204, body: '' });
    return route.fulfill({ contentType: 'text/html; charset=utf-8', body: `<!doctype html><meta charset="utf-8"><title>${p}</title><h1>${p}</h1>` });
  });
  return ctx;
}

/**
 * Open a host page with `copies` pasted in (each in its own section, scripts in order) and return helpers.
 * `defer`: leave the scripts for `run()` (for an option whose trigger is the page load or the content entering).
 */
async function openCopy(ctx, copies, { theme = 'light', dataMotion = false, as = 'own', items = 4, vary = null, defer = false, later = false, spacer = 0, gap = 0 } = {}) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message ?? e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const path = `/host/${++pageN}.html`;
  PAGES.set(path, hostPage({ theme, dataMotion, spacer, gap, later, supply: Object.assign({}, ...copies.map((c) => c.glue.supply ?? {})), css: copies.map((c) => c.css).join('\n'), sections: copies.map((c) => ({ id: c.o.id, markup: c.markup })), supplies: copies.flatMap((c) => suppliesOf(c.js)) }));
  await page.goto(`http://copy.test${path}`);
  await inPage(page, (n) => window.__copy.expandRepeats(n), items);
  if (vary) await inPage(page, vary);
  const scripts = copies.flatMap((c) => scriptOf(c, as));
  const run = () => inPage(page, (s) => window.__copy.run(s), scripts);
  if (!defer) await run();
  return { page, errs, run, close: () => { PAGES.delete(path); return page.close(); } };
}
const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);

/** The look of one option's own elements: its section, and what it added to the end of <body> (by its classes in a group). */
const look = (page, id, { outline = false, owned = null, shown = false } = {}) => inPage(page, ({ id, outline, owned, shown }) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  const at = sec.getBoundingClientRect();
  const added = [];
  for (let e = document.getElementById('host-foot').nextElementSibling; e; e = e.nextElementSibling) {
    if (/^(SCRIPT|TEMPLATE|STYLE)$/.test(e.tagName)) continue;
    if (owned && ![...e.classList].some((k) => owned.includes(k))) continue;
    added.push(e, ...e.querySelectorAll('*'));
  }
  const props = ['transform', 'translate', 'scale', 'rotate', 'opacity', 'visibility', 'display', 'color', 'backgroundColor', 'backgroundSize', 'backgroundPosition', 'boxShadow', 'clipPath', 'objectPosition', 'filter', 'borderTopColor', 'strokeDashoffset', ...(outline ? ['outlineStyle', 'outlineColor'] : [])];
  const pick = (s) => props.map((p) => s[p]).join('|');
  // `shown`: only what can be seen (a hidden panel's resting transform is not a look).
  const els = [...sec.querySelectorAll('*'), ...added].filter((el) => !shown || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  return els.map((el) => {
    const r = el.getBoundingClientRect();
    const o = sec.contains(el) ? at : { x: 0, y: 0 };
    // Not rendered (display: none): no box, so no position (its 0,0 rect would follow the section around).
    const box = el.getClientRects().length ? [Math.round(r.x - o.x), Math.round(r.y - o.y), Math.round(r.width), Math.round(r.height)] : ['-', '-', '-', '-'];
    return [el.tagName, el.getAttribute('class') ?? '', ...box,
      pick(getComputedStyle(el)), pick(getComputedStyle(el, '::before')), pick(getComputedStyle(el, '::after')),
      Math.round(el.scrollLeft), Math.round(el.scrollTop), el.open ?? '', el.childElementCount ? '' : el.textContent.trim().slice(0, 60)].join(';');
  });
}, { id, outline, owned, shown });

const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);

async function settle(page, id, { max = 5000, owned = null } = {}) {
  const t0 = Date.now();
  let prev = '';
  let last;
  while (Date.now() - t0 < max) {
    last = await look(page, id, { owned });
    const key = JSON.stringify(last);
    if (key === prev && (await running(page)) === 0) return last;
    prev = key;
    await page.waitForTimeout(100);
  }
  return last;
}

/** Boxes (page coordinates) of the host's own elements, and of the other sections: `before` the copy and `after` it. */
const hostBoxes = (page, id) => inPage(page, (id) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  const box = (el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.dataset.copy ? `[${el.dataset.copy}]` : ''} ${Math.round(r.x + scrollX)},${Math.round(r.y + scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}`; };
  const host = [...document.querySelectorAll('#host-head, #host-head *, #host-spacer, #host-foot, #host-foot *, [data-copy]')].filter((e) => e !== sec);
  const pos = (e) => (sec.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING ? 'before' : 'after');
  return { before: host.filter((e) => pos(e) === 'before').map(box), after: host.filter((e) => pos(e) === 'after').map(box) };
}, id);

const insideLayout = (page, id) => inPage(page, (id) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  const at = (el) => {
    let x = 0; let y = 0; let e = el;
    while (e && e !== sec && e !== document.body) {
      x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent;
      if (e && e !== sec && e !== document.body) { x += e.clientLeft; y += e.clientTop; }
    }
    return `${x},${y}`;
  };
  // Keyed by the element itself: a class that changes is not a layout change, and an element the script adds
  // and later removes (a letter span) is not one either; what is compared is where the lasting elements sit.
  const C = window.__copy;
  C.layoutKeys ??= new WeakMap();
  const out = {};
  for (const el of sec.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement) || el.offsetParent === null) continue;
    if (!C.layoutKeys.has(el)) C.layoutKeys.set(el, `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ')[0]}#${C.layoutKeys.n = (C.layoutKeys.n ?? 0) + 1}`);
    out[C.layoutKeys.get(el)] = `${at(el)} ${el.offsetWidth}x${el.offsetHeight}`;
  }
  return out;
}, id);
const layoutDiff = (a, b) => Object.keys(a).filter((k) => k in b && a[k] !== b[k]).slice(0, 3).map((k) => `${k.replace(/#\d+$/, '')} at ${a[k]}\n    became ${b[k]}`).join('\n  ');

const diff = (a, b) => [...a.map((x, i) => (x === b[i] ? null : `${x}\n    became ${b[i] ?? '(gone)'}`)), ...b.slice(a.length).map((x) => `(new) ${x}`)].filter(Boolean).slice(0, 3).join('\n  ');
const RETRY = new Set(['press', 'click', 'change', 'hover', 'focus']);
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([type=hidden]), textarea, select, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The element a person acts on: the glue's target, else a choice not yet chosen (a person picks another tab,
 * option or radio; the chosen one does nothing), else the focusable elements of the copy that show, in order.
 * `nth` picks the next candidate when the first does nothing on its own (the first row's "move up").
 */
const CHOICE = '[role="tab"][aria-selected="false"], [role="option"][aria-selected="false"], [role="radio"][aria-checked="false"], input[type="radio"]:not(:checked)';
const targetOf = (page, c, sel, nth = 0) => inPage(page, ({ id, sel, FOCUSABLE, CHOICE, nth }) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  // Buttons and links before fields (a press on a text field is no press), and "next"/"down" before
  // "previous"/"up" (the first row's Move up and a carousel's Previous do nothing at the start, by design).
  const back = (e) => /\b(prev|previous|back|up|earlier)\b|[‹←↑]/i.test(`${e.getAttribute('aria-label') ?? ''} ${e.textContent}`);
  const pressable = [...sec.querySelectorAll('button:not([disabled]), [role="button"], a[href], summary, input[type="submit"], input[type="button"], input[type="checkbox"], input[type="radio"]')];
  const all = sel ? [...document.querySelectorAll(sel)] : [...new Set([...sec.querySelectorAll(CHOICE), ...pressable.filter((e) => !back(e)), ...pressable, ...sec.querySelectorAll(FOCUSABLE)])];
  const shows = all.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[inert]'); });
  // What a person can reach first: a control another element covers (a notice behind the pile) comes last.
  const reach = (e) => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2; const y = r.top + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return true; const h = document.elementFromPoint(x, y); return !h || e === h || e.contains(h) || (e.labels && [...e.labels].some((l) => l.contains(h))); };
  const el = [...shows.filter(reach), ...shows.filter((e) => !reach(e))][nth];
  if (!el) return null;
  document.querySelectorAll('[data-copy-target]').forEach((e) => e.removeAttribute('data-copy-target'));
  el.setAttribute('data-copy-target', '');
  return '[data-copy-target]';
}, { id: c.o.id, sel, FOCUSABLE, CHOICE, nth });

/** How the option is set off: from the glue, else from its trigger. */
function driveOf(c) {
  const g = c.glue.drive;
  const t = c.o.trigger;
  // Leaving the page with a transition across documents (page changes, kit-title-morph): seen on the next page.
  if (t.includes('navigate') && /@view-transition\b/.test(c.css) && !g) return { how: 'crossdoc' };
  if (g && typeof g === 'object') {
    if (g.scrollBox) return { how: 'scrollBox', target: g.scrollBox };
    if (g.type) return { how: 'type', text: g.type, press: g.press, target: g.target };
    if (g.dx) return { how: 'drag', dx: g.dx, target: g.target };
    return { how: g.how, target: g.target };
  }
  if (typeof g === 'string') return { how: g };
  if (t.includes('hover')) return { how: 'hover' };
  if (t.includes('scroll') && !t.includes('press')) return { how: 'scroll' };
  if (t.includes('press')) return { how: 'press' };
  if (t.includes('focus')) return { how: 'focus' };
  // A change with no control in the sketch is your code's change: the snippet makes it as it runs (a count that rolls).
  if (t.includes('change') && !CONTROL.test(c.markup ?? '')) return { how: 'inject' };
  if (t.includes('change')) return { how: 'change' };
  if (t.includes('enter') || t.includes('load')) return { how: 'inject' };
  // Leaving the page: a transition across documents is seen on the next page; otherwise the click (held) shows it.
  if (t.includes('navigate')) return { how: /@view-transition\b/.test(c.css) ? 'crossdoc' : 'navigate' };
  return { how: 'none' };
}

const CONTROL = /<(?:a\s[^>]*href|button|input|select|textarea|summary)\b|\btabindex="0"|contenteditable/;

/** Tab from #before until focus is on `sel` (or anywhere inside the copy when sel is null). */
async function tabInto(page, id, sel = null) {
  await page.focus('#before');
  for (let k = 0; k < 12; k++) {
    await page.keyboard.press('Tab');
    const ok = await inPage(page, ({ id, sel }) => {
      const a = document.activeElement;
      return sel ? a?.matches(sel) : !!a?.closest(`[data-copy="${id}"]`) || (a !== document.body && !a?.closest('#host-head, #host-foot'));
    }, { id, sel });
    if (ok) return true;
  }
  return false;
}

/** Set the option off the way a person would; returns a function that lets go (for a press). */
async function drive(page, c, d, { wait = true, run } = {}) {
  const id = c.o.id;
  const none = async () => {};
  if (d.how === 'inject') { const p = run(); if (wait) await p; return none; }
  if (d.how === 'call') { if (wait) await inPage(page, () => window.__copyDrive()); else await inPage(page, () => void window.__copyDrive()); return none; }
  if (d.how === 'scroll') { await inPage(page, (id) => document.querySelector(`[data-copy="${id}"]`).scrollIntoView({ block: 'center' }), id); return none; }
  if (d.how === 'scrollBox') { await inPage(page, (s) => { const b = document.querySelector(s); b.scrollTop = Math.min(160, b.scrollHeight); }, d.target); return none; }
  const sel = await targetOf(page, c, d.target, d.nth ?? 0);
  if (!sel) throw new Error(d.nth ? 'no further control' : 'the copy has nothing to act on (no control that shows)');
  if (d.how === 'hover') { await page.hover(sel); return none; }
  if (d.how === 'focus') { await tabInto(page, id, sel); return none; }
  if (d.how === 'click' || d.how === 'navigate') { await page.click(sel); return none; } // navigate: the link is held
  if (d.how === 'type') { await page.click(sel); await page.keyboard.type(d.text, { delay: 5 }); if (d.press) await page.keyboard.press(d.press); return none; }
  if (d.how === 'drag') {
    const r = await page.locator(sel).boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(r.x + r.width / 2 + (d.dx * k) / 8, r.y + r.height / 2);
    await page.mouse.up();
    return none;
  }
  if (d.how === 'change') {
    const tab = await inPage(page, (id) => {
      document.querySelectorAll('[data-copy-tab]').forEach((e) => e.removeAttribute('data-copy-tab'));
      const t = document.querySelector(`[data-copy="${id}"] [role="tab"][aria-selected="false"]`);
      if (!t) return null;
      t.setAttribute('data-copy-tab', '');
      return '[data-copy-tab]';
    }, id);
    if (tab) { await page.click(tab); return none; }
    if (await page.locator(sel).evaluate((e) => e.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])'))) {
      await page.click(sel);
      await page.keyboard.type('Sample', { delay: 5 });
      return none;
    }
    await page.click(sel);
    return none;
  }
  if (d.how === 'press') {
    await page.hover(sel);
    await page.mouse.down();
    return async () => { await page.mouse.up(); };
  }
  throw new Error(`no way to set it off (trigger ${c.o.trigger.join(', ')}, drive ${d.how})`);
}

/** Elements other than <html> that carry a view-transition-name at rest (html's own `root` from the UA sheet is not one). */
const namedAtRest = (page) => inPage(page, () => [...document.querySelectorAll('body, body *')]
  .filter((e) => getComputedStyle(e).viewTransitionName !== 'none')
  .map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} (${getComputedStyle(e).viewTransitionName})`));

/** Screen-reader-only text that shows on screen: an element whose class says visually hidden but is not. */
const visibleSrText = (page, id) => inPage(page, (id) => [...document.querySelectorAll(`[data-copy="${id}"] [class*="visually-hidden"], [data-copy="${id}"] [class*="sr-only"]`)]
  .filter((e) => !window.__copy.visuallyHidden(e))
  .map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}.${e.getAttribute('class')} shows as ${Math.round(r.width)}x${Math.round(r.height)} px`; }), id);

// ---------------------------------------------------------------------------------------------------------------
// The floor on one copy, on one host
// ---------------------------------------------------------------------------------------------------------------
const OPENS = new Set(['dialogs-menus', 'images-viewer']);

/** The normal-motion part: keyboard, hover twin, it moves, layout, focus return, announcements, page errors. */
async function normalChecks(ctx, c, theme, P) {
  const d = driveOf(c);
  const id = c.o.id;
  const inject = d.how === 'inject';
  const { page, errs, run, close } = await openCopy(ctx, [c], { theme, defer: inject, later: inject, spacer: d.how === 'scroll' ? 1200 : 0 });
  try {
    const named = await namedAtRest(page);
    if (named.length) P.push(`elements carry a view-transition-name at rest: ${named.join(', ')}`);
    const sr = await visibleSrText(page, id);
    if (sr.length) P.push(`screen-reader text shows on screen (its class is not defined in the option's CSS): ${sr.join('; ')}`);
    let rest = await settle(page, id);

    // Keyboard: Tab from the control before the copy lands inside it with :focus-visible; a hover has its twin.
    if (!inject && d.how !== 'scroll') {
      const hasFocusable = await inPage(page, ({ id, F }) => [...document.querySelector(`[data-copy="${id}"]`).querySelectorAll(F)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[inert]') && e.tabIndex >= 0; }), { id, F: FOCUSABLE });
      if (hasFocusable || c.o.trigger.includes('hover')) {
        const inside = await tabInto(page, id);
        const where = await inPage(page, () => ({ visible: document.activeElement.matches(':focus-visible'), what: document.activeElement.outerHTML.slice(0, 80) }));
        if (!inside) P.push(`Tab from the control before it never lands inside the copy (focus went to ${where.what})`);
        else if (!where.visible) P.push(`${where.what} has focus but not :focus-visible`);
        if (inside && c.o.trigger.includes('hover')) {
          const twin = await settle(page, id);
          if (JSON.stringify(twin) === JSON.stringify(rest)) P.push('keyboard focus does not show the hover\'s twin (it looks as at rest, outlines aside)');
        }
        await inPage(page, () => document.activeElement?.blur());
        await page.mouse.move(1, 1);
        rest = await settle(page, id);
      }
    }

    // It moves, and the boxes around it hold still.
    if (c.promises.length) await inPage(page, () => window.__copy.watchLive());
    const boxes0 = await hostBoxes(page, id);
    const layout0 = await insideLayout(page, id);
    // Moving: the copy's look changes, or an animation starts that was not there before (a view transition of the
    // window changes nothing in the copy itself). Content that enters (inject) has no look before it: there it
    // moves if its look changes after it is in, or an animation starts.
    let restKey = JSON.stringify(rest);
    await inPage(page, () => { window.__copy.anims0 = new Set(document.getAnimations()); });
    const fresh = () => inPage(page, () => document.getAnimations().some((a) => !window.__copy.anims0.has(a)));
    let release = async () => {};
    try {
      release = await drive(page, c, d, { wait: false, run });
    } catch (e) {
      P.push(String(e.message));
    }
    if (inject) { await inPage(page, () => new Promise((ok) => requestAnimationFrame(ok))); restKey = JSON.stringify(await look(page, id)); }
    let changed = false;
    for (let t0 = Date.now(); !changed && Date.now() - t0 < 3000; await page.waitForTimeout(25)) changed = JSON.stringify(await look(page, id)) !== restKey || (await fresh());
    await release();
    // A press acts on letting go (a click): look again for 1.5 s after it.
    for (let t0 = Date.now(); !changed && d.how === 'press' && Date.now() - t0 < 1500; await page.waitForTimeout(25)) changed = JSON.stringify(await look(page, id)) !== restKey || (await fresh());
    const end = await settle(page, id);
    if (!changed) changed = JSON.stringify(end) !== restKey;
    // The first control may do nothing on its own (the first row's "move up"): a person tries the next ones.
    for (let nth = 1; !changed && RETRY.has(d.how) && nth <= 2; nth++) {
      let r2;
      try { r2 = await drive(page, c, { ...d, nth }, { wait: false, run }); } catch { break; }
      for (let t0 = Date.now(); !changed && Date.now() - t0 < 1500; await page.waitForTimeout(25)) changed = JSON.stringify(await look(page, id)) !== restKey || (await fresh());
      await r2();
      for (let t0 = Date.now(); !changed && d.how === 'press' && Date.now() - t0 < 1500; await page.waitForTimeout(25)) changed = JSON.stringify(await look(page, id)) !== restKey || (await fresh());
      if (!changed) changed = JSON.stringify(await settle(page, id)) !== restKey;
    }
    if (!changed) P.push('at normal motion, setting it off changed nothing in the copy: it does nothing');
    const boxes1 = await hostBoxes(page, id);
    const moved = [...boxes0.before.filter((b, i) => b !== boxes1.before[i]), ...(c.o.layout === 'stable' && !inject ? boxes0.after.filter((b, i) => b !== boxes1.after[i]) : [])];
    if (moved.length) P.push(`elements outside the copy moved: ${moved.slice(0, 3).join('; ')}`);
    if (c.o.layout === 'stable' && !inject) {
      const layout1 = await insideLayout(page, id);
      const shifted = layoutDiff(layout0, layout1);
      if (shifted) P.push(`layout: stable, yet the layout inside the copy changed:\n  ${shifted}`);
    }

    // A promised announcement lands in a live region that was there before the text changed.
    if (c.promises.length) {
      // Wait for the text to land in a live region that was there first, at most ANNOUNCE_MAX_MS.
      await page.waitForFunction(() => window.__copy.live.some((l) => l.text && l.inRegion && l.regionWasThere), null, { timeout: ANNOUNCE_MAX_MS, polling: 50 }).catch(() => {});
      const live = await inPage(page, () => { window.__copy.stopLive(); return window.__copy.live; });
      const said = live.filter((l) => l.text && l.inRegion && l.regionWasThere);
      if (!said.length) {
        const late = live.find((l) => l.text && l.inRegion);
        P.push(late ? `it promises an announcement, but the live region it wrote to was added at the same time (${late.region})` : `it promises an announcement ("${c.promises[0].slice(0, 70)}…"), but no text changed inside a live region when it was set off`);
      }
    }

    // Focus that comes back after it closes is the copy's own focus() call, never <body>.
    if (OPENS.has(c.o.kind) && !inject) P.push(...await focusReturn(page, c));
    if (c.o.kind === 'toasts-notices' && d.how === 'call') P.push(...await noticeFocus(page, c));

    if (errs.length) P.push(`page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally {
    await close();
  }
}

/** Open with the keyboard, close with Escape: where focus lands and who put it there. */
async function focusReturn(page, c) {
  const P = [];
  const id = c.o.id;
  await inPage(page, () => document.activeElement?.blur());
  await page.mouse.move(1, 1);
  await settle(page, id);
  const sel = await targetOf(page, c, null);
  if (!sel || !(await tabInto(page, id, sel))) return P;
  await page.keyboard.press('Enter');
  await settle(page, id);
  const opened = await inPage(page, () => {
    const a = document.activeElement;
    const opener = document.querySelector('[data-copy-target]');
    const open = document.querySelector('dialog[open], [aria-expanded="true"], :popover-open');
    return { moved: a !== opener && a !== document.body, open: !!open };
  });
  if (!opened.open) return P; // not an opener (a stepper, an in-place expand)
  if (!opened.moved) P.push('Enter on its opener opened it, but focus did not move into it');
  await inPage(page, () => { window.__copy.focusCalls = []; });
  await page.keyboard.press('Escape');
  await settle(page, id);
  await page.waitForTimeout(100);
  const r = await inPage(page, () => {
    const a = document.activeElement;
    const opener = document.querySelector('[data-copy-target]');
    return { body: a === document.body || a === null, back: a === opener, what: a?.outerHTML.slice(0, 80) ?? 'null', byCall: window.__copy.focusCalls.some((f) => f.el === a), stillOpen: !!document.querySelector('dialog[open], [aria-expanded="true"], :popover-open') };
  });
  if (r.stillOpen) P.push('Escape did not close it');
  else if (r.body) P.push('after Escape, focus landed on <body>');
  else if (!r.back) P.push(`after Escape, focus went to ${r.what}, not back to its opener`);
  else if (!r.byCall) P.push('focus came back to the opener without a focus() call from the copy (the browser\'s own <dialog> restore)');
  return P;
}

/**
 * A notice closed from the keyboard: focus goes back through the copy's own focus() call, to what sent it (or the
 * next notice), and never to <body>; also when focus sat on <body> when the notice came.
 */
async function noticeFocus(page, c) {
  const P = [];
  const id = c.o.id;
  const dismiss = [`[data-copy="${id}"]`, 'body > [class]'].map((w) => `${w} button:is([aria-label*="ismiss" i], [data-dismiss], [aria-label*="close" i])`).join(', ');
  for (const from of ['#before', 'body']) {
    await inPage(page, () => document.activeElement?.blur());
    await page.reload();
    await inPage(page, (n) => window.__copy.expandRepeats(n), 4);
    await inPage(page, (s) => window.__copy.run(s), scriptOf(c));
    if (from === '#before') await page.focus('#before');
    await inPage(page, () => { window.__copy.focusCalls = []; window.__copyDrive(); });
    await settle(page, id);
    let on = false;
    for (let k = 0; k < 10 && !on; k++) {
      await page.keyboard.press('Tab');
      on = await inPage(page, (s) => document.activeElement?.matches(s) && document.activeElement.offsetParent !== null, dismiss);
    }
    if (!on) continue; // nothing to dismiss from the keyboard
    await inPage(page, () => { window.__copy.focusCalls = []; document.activeElement.setAttribute('data-copy-pressed', ''); });
    await page.keyboard.press('Enter');
    await settle(page, id);
    await page.waitForTimeout(250);
    const r = await inPage(page, () => {
      const a = document.activeElement;
      const pressed = document.querySelector('[data-copy-pressed]');
      const stays = a === pressed && pressed.isConnected && pressed.offsetParent !== null && !pressed.closest('[inert]');
      return { stays, body: !a || a === document.body, what: a?.outerHTML.slice(0, 80), byCall: window.__copy.focusCalls.some((f) => f.el === a) };
    });
    if (r.stays) continue; // the button did not close anything (a status line that just changes its words)
    const when = from === 'body' ? ' (it was sent while focus sat on <body>)' : '';
    if (r.body) P.push(`after its dismiss button is pressed from the keyboard, focus landed on <body>${when}`);
    else if (!r.byCall && from === '#before') P.push(`after dismissing, focus is on ${r.what} without a focus() call from the copy`);
  }
  return P;
}

/** Reduced motion, one switch: 50 ms after its trigger it is at its end state with nothing running. */
async function reducedChecks(ctx, c, theme, which, P) {
  const d = driveOf(c);
  const id = c.o.id;
  const inject = d.how === 'inject';
  const { page, errs, run, close } = await openCopy(ctx, [c], { theme, dataMotion: which === 'data-motion', defer: inject, later: inject, spacer: d.how === 'scroll' ? 1200 : 0 });
  const tag = which === 'data-motion' ? 'under html[data-motion="reduce"]' : 'under prefers-reduced-motion';
  try {
    if (!inject) await settle(page, id);
    let release = async () => {};
    try { release = await drive(page, c, d, { wait: true, run }); } catch (e) { P.push(`${tag}: ${e.message}`); return; }
    // A page change shows nothing for a load under its delay (kit-navigation-line waits 120 ms), by design:
    // its end state is looked at after 300 ms; everything else after 50 ms.
    const first = d.how === 'navigate' ? 300 : 50;
    const phase = async (when) => {
      await page.waitForTimeout(first);
      const [now, busy] = [await look(page, id), await running(page)];
      await page.waitForTimeout(1000);
      const later = await look(page, id);
      if (busy) P.push(`${tag}: ${busy} animation(s) still running ${first} ms after ${when}`);
      if (JSON.stringify(now) !== JSON.stringify(later)) P.push(`${tag}: not at its end state ${first} ms after ${when}:\n  ${diff(now, later)}`);
    };
    if (d.how === 'press') {
      await phase('the press');
      await release();
    }
    await phase(d.how === 'press' ? 'letting go' : 'its trigger');
    if (errs.length) P.push(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally {
    await close();
  }
}

/**
 * A transition across documents (kit-title-morph): the copy is pasted on both pages, its script render-blocking in
 * <head> as the comment says; follow the link for real (the next page is a second host page with the same copy).
 * At normal motion a transition runs with ::view-transition animations; under either reduced switch none runs
 * (none is made, or it is skipped).
 */
async function crossDocChecks(ctx, c, theme, which, P) {
  const tag = which === 'normal' ? 'following its link' : which === 'data-motion' ? 'under html[data-motion="reduce"]' : 'under prefers-reduced-motion';
  const code = c.form === 'module' || c.form === 'classic' ? withGlue(c.js, c.glue) : '';
  const html = hostPage({ theme, dataMotion: which === 'data-motion', css: c.css, sections: [{ id: c.o.id, markup: c.markup }], supplies: suppliesOf(c.js), head: `<script type="module" blocking="render">\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>` });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message ?? e)));
  const path = `/host/${++pageN}.html`;
  PAGES.set(path, html);
  try {
    await page.goto(`http://copy.test${path}`);
    const named = await namedAtRest(page);
    if (named.length) P.push(`${tag}: elements carry a view-transition-name at rest: ${named.join(', ')}`);
    const href = await page.locator('#copy a[href]').first().getAttribute('href').catch(() => null);
    if (!href) { P.push(`${tag}: the copy has no link to follow`); return; }
    const to = new URL(href, page.url());
    await page.route(to.href, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })); // the next page: the copy again
    await inPage(page, () => { window.__copy.holdLinks = false; });
    await Promise.all([page.waitForURL(to.href, { timeout: 5000 }), page.click('#copy a[href]')]);
    await page.waitForFunction(() => window.__copy?.reveal, null, { timeout: 3000 }).catch(() => {});
    const r = await inPage(page, () => window.__copy?.reveal ?? { vt: 'no pagereveal', named: [] });
    if (which === 'normal' && r.vt !== 'ran') P.push(`${tag}: no transition ran on the next page (${r.vt})`);
    if (which === 'normal' && r.vt === 'ran' && !r.moving) P.push(`${tag}: the transition ran, but no ::view-transition animation plays (nothing moves)`);
    if (which !== 'normal' && r.vt === 'ran') P.push(`${tag}: a transition still ran on the next page (named ${r.named.join(', ') || 'nothing'})`);
    if (errs.length) P.push(`${tag}: page errors: ${errs.slice(0, 3).join(' | ')}`);
  } catch (e) {
    P.push(`${tag}: the check broke: ${e.message.split('\n')[0]}`);
  } finally {
    PAGES.delete(path);
    await page.close();
  }
}

/** Touch: a tap leaves no stuck hover, and a tap elsewhere is back at rest. */
async function touchChecks(c, theme, P) {
  const ctx = await context({ ...TOUCH, reducedMotion: 'no-preference' });
  try {
    const { page, errs } = await openCopy(ctx, [c], { theme });
    const id = c.o.id;
    const rest = await settle(page, id);
    const sel = await targetOf(page, c, c.glue.drive?.target);
    if (!sel) return void P.push('touch: nothing to tap');
    await page.tap(sel);
    await page.hover(sel); // a phone leaves :hover on what was tapped; emulation does not, so put it there
    const leftover = await settle(page, id);
    await page.mouse.move(1, 1);
    const noHover = await settle(page, id);
    if (JSON.stringify(leftover) !== JSON.stringify(noHover)) P.push(`touch: a tap leaves a hover look behind:\n  ${diff(noHover, leftover)}`);
    await page.touchscreen.tap(4, 4); // the page's own margin, outside every control
    await inPage(page, () => document.activeElement?.blur());
    const back = await settle(page, id);
    if (JSON.stringify(back) !== JSON.stringify(rest) && c.o.trigger.every((t) => t === 'hover' || t === 'focus')) P.push(`touch: not back at rest after a tap elsewhere:\n  ${diff(rest, back)}`);
    if (errs.length) P.push(`touch: page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally {
    await ctx.close();
  }
}

/** Dark host: form field text 4.5:1, borders and states 3:1, message text 4.5:1. */
const CONTRAST = String.raw`(() => {
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const parse = (s) => {
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) { probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = s; probe.fillRect(0, 0, 1, 1); const d = probe.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1];
  };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let bg = [255, 255, 255, 1]; for (const l of layers.reverse()) bg = over(l, bg); return bg; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const out = [];
  for (const el of document.querySelectorAll('#copy input:not([type=checkbox]):not([type=radio]), #copy textarea, #copy select')) {
    const s = getComputedStyle(el);
    const bg = bgOf(el);
    const text = ratio(over(parse(s.color), bg), bg);
    if (text < 4.5) out.push(el.tagName.toLowerCase() + ' text ' + text.toFixed(2) + ':1');
    const around = bgOf(el.parentElement);
    const edge = parseFloat(s.borderBottomWidth) > 0 ? ratio(over(parse(s.borderBottomColor), around), around) : 0;
    const fill = ratio(bg, around);
    if (Math.max(edge, fill) < 3) out.push(el.tagName.toLowerCase() + ' edge ' + Math.max(edge, fill).toFixed(2) + ':1 against the page');
  }
  for (const el of document.querySelectorAll('#copy p, #copy label, #copy li, #copy span')) {
    if (!el.textContent.trim() || el.childElementCount || window.__copy.visuallyHidden(el) || getComputedStyle(el).visibility === 'hidden' || +getComputedStyle(el).opacity < 0.5 || el.closest('[aria-hidden=true]')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const bg = bgOf(el);
    const t = ratio(over(parse(getComputedStyle(el).color), bg), bg);
    if (t < 4.5) out.push(el.tagName.toLowerCase() + '.' + (el.getAttribute('class') ?? '') + ' "' + el.textContent.trim().slice(0, 30) + '" ' + t.toFixed(2) + ':1');
  }
  return out;
})()`;

async function darkFieldChecks(ctx, c, P) {
  const { page, close } = await openCopy(ctx, [c], { theme: 'dark' });
  try {
    await settle(page, c.o.id);
    const atRest = await inPage(page, CONTRAST);
    const d = driveOf(c);
    if (d.how !== 'inject') { try { const r = await drive(page, c, d, { wait: true }); await r(); } catch {} }
    await settle(page, c.o.id);
    const after = await inPage(page, CONTRAST);
    for (const x of new Set([...atRest, ...after])) P.push(`dark host: ${x} (needs 4.5:1 for text, 3:1 for a field's edge)`);
  } finally {
    await close();
  }
}

async function floor(c, theme) {
  const P = [];
  const why = unpastable(c);
  if (why) return [why];
  const ctx = await context({ ...DESKTOP, reducedMotion: 'no-preference' });
  const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
  try {
    const timed = (name, p) => (TIMING ? p.finally(() => console.log(`time ${c.o.id} ${theme} ${name} ${Date.now() - t0} ms`)) : p);
    const t0 = Date.now();
    const parts = driveOf(c).how === 'crossdoc' ? [
      timed('normal', crossDocChecks(ctx, c, theme, 'normal', P)),
      timed('reduce-media', crossDocChecks(rctx, c, theme, 'media', P)),
      timed('reduce-data', crossDocChecks(ctx, c, theme, 'data-motion', P)),
    ] : [
      timed('normal', normalChecks(ctx, c, theme, P)),
      timed('reduce-media', reducedChecks(rctx, c, theme, 'media', P)),
      timed('reduce-data', reducedChecks(ctx, c, theme, 'data-motion', P)),
    ];
    if (c.o.trigger.includes('hover')) parts.push(timed('touch', touchChecks(c, theme, P)));
    if (theme === 'dark' && c.o.kind === 'form-feedback') parts.push(timed('dark-fields', darkFieldChecks(ctx, c, P)));
    const done = await Promise.allSettled(parts);
    for (const r of done) if (r.status === 'rejected') P.push(`the check broke: ${r.reason?.message ?? r.reason}`);
  } finally {
    await ctx.close();
    await rctx.close();
  }
  return P;
}

const report = (id, P) => (P.length ? `${id}:\n  - ${P.join('\n  - ')}` : '');

// ---------------------------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------------------------
describe('copy alone: every var() a block reads has a source', () => {
  for (const o of OPTIONS) {
    test(o.id, () => {
      const P = varProblems(COPIES.get(o.id));
      assert.deepEqual(P, [], report(o.id, P));
    });
  }
});

describe('copy alone: the floor on each option\'s copy', { concurrency: CONCURRENCY }, () => {
  for (const o of OPTIONS) {
    describe(`${o.id} (${o.kind})`, { concurrency: 1 }, () => {
      for (const theme of ['light', 'dark']) {
        test(`on a ${theme} host`, async () => {
          const P = await floor(COPIES.get(o.id), theme);
          assert.deepEqual(P, [], report(o.id, P));
        });
      }
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// Varied markup: four tabs, the second tab selected, a fifth link, three and nine menu items
// ---------------------------------------------------------------------------------------------------------------
const markupOf = (id) => COPIES.get(id)?.markup ?? '';
const TABS = OPTIONS.filter((o) => /role="tablist"/.test(markupOf(o.id)));
const MENUS = OPTIONS.filter((o) => /role="menu"/.test(markupOf(o.id)) && /aria-haspopup="menu"/.test(markupOf(o.id)));
const FOLLOW = OPTIONS.filter((o) => o.id === 'new-tn-follow-highlight');

// In the page, before the copy's script runs: grow the tab list to `n` tabs, or select tab `k` in the markup.
const MORE_TABS = (n) => {
  const list = document.querySelector('#copy [role="tablist"]');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  let lastTab = tabs.at(-1);
  let lastPanel = document.getElementById(lastTab.getAttribute('aria-controls'));
  const row = document.querySelector('#copy [aria-hidden="true"]:has(> span + span)'); // a label copy row (clip reveal)
  for (let k = tabs.length + 1; k <= n; k++) {
    const t = lastTab.cloneNode(true);
    const p = lastPanel.cloneNode(true);
    t.id = `copy-tab-${k}`;
    p.id = `copy-panel-${k}`;
    t.setAttribute('aria-controls', p.id);
    t.setAttribute('aria-selected', 'false');
    p.setAttribute('aria-labelledby', t.id);
    p.inert = true;
    t.textContent = ['Three', 'Four', 'Five', 'Six'][k - 3] ?? `Tab ${k}`;
    p.textContent = `Panel ${k}`;
    lastTab.after(t);
    lastPanel.after(p);
    if (row && row.children.length === k - 1) row.append(Object.assign(document.createElement('span'), { textContent: t.textContent }));
    lastTab = t;
    lastPanel = p;
  }
};
const SELECT_TAB = (k) => {
  const tabs = [...document.querySelectorAll('#copy [role="tab"]')];
  tabs.forEach((t, i) => {
    t.setAttribute('aria-selected', String(i === k));
    const p = document.getElementById(t.getAttribute('aria-controls'));
    if (p) p.inert = i !== k;
  });
};

const tabState = (page) => inPage(page, () => {
  const list = document.querySelector('#copy [role="tablist"]');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, c: r.left + r.width / 2, w: r.width }; };
  const wide = list.getBoundingClientRect().width;
  // The indicator: something drawn in the list (or its root) that is not a tab, narrower than the list.
  const marks = [...document.querySelectorAll('#copy [role="tablist"] [aria-hidden="true"], #copy [role="tablist"] ~ [aria-hidden="true"]')]
    .filter((e) => !e.closest('[role="tab"]')).map(box).filter((b) => b.w > 0 && b.w < wide * 0.6);
  return {
    selected: tabs.map((t) => t.getAttribute('aria-selected')),
    focused: tabs.indexOf(document.activeElement),
    open: tabs.map((t) => { const p = document.getElementById(t.getAttribute('aria-controls')); return p && !p.inert && !p.closest('[inert]'); }),
    tabs: tabs.map(box),
    marks,
  };
});

async function loadRunning(page) {
  await page.waitForTimeout(30);
  return running(page);
}

describe('copy alone: varied markup', { concurrency: CONCURRENCY }, () => {
  for (const o of TABS) {
    const c = COPIES.get(o.id);
    test(`${o.id} with four tabs`, async () => {
      const P = [];
      const ctx = await context();
      try {
        const { page, errs } = await openCopy(ctx, [c], { vary: `(${MORE_TABS})(4)` });
        if (await loadRunning(page)) P.push('something runs at load');
        let s = await tabState(page);
        if (s.selected.length !== 4) P.push(`it shows ${s.selected.length} tabs, not 4`);
        await page.click('#copy [role="tab"] >> nth=3');
        await settle(page, o.id);
        s = await tabState(page);
        if (s.selected[3] !== 'true' || s.selected.filter((x) => x === 'true').length !== 1) P.push(`after a click on tab 4, aria-selected is ${s.selected.join(', ')}`);
        if (!s.open[3] || s.open.filter(Boolean).length !== 1) P.push(`after a click on tab 4, the open panels are ${s.open.join(', ')}`);
        for (const m of s.marks) if (m.c < s.tabs[3].l - 1 || m.c > s.tabs[3].r + 1) P.push(`its indicator sits at ${Math.round(m.c)} px, not under tab 4 (${Math.round(s.tabs[3].l)}-${Math.round(s.tabs[3].r)} px)`);
        await page.keyboard.press('Home');
        await settle(page, o.id);
        s = await tabState(page);
        if (s.focused !== 0 || s.selected[0] !== 'true') P.push('Home does not select and focus the first tab');
        await page.keyboard.press('End');
        await settle(page, o.id);
        s = await tabState(page);
        if (s.focused !== 3 || s.selected[3] !== 'true') P.push('End does not select and focus the fourth tab');
        for (const m of s.marks) if (m.c < s.tabs[3].l - 1 || m.c > s.tabs[3].r + 1) P.push(`after End, its indicator is not under tab 4 (${Math.round(m.c)} px)`);
        if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
      } finally {
        await ctx.close();
      }
      assert.deepEqual([...new Set(P)], [], report(o.id, [...new Set(P)]));
    });

    test(`${o.id} with the second tab selected in the markup`, async () => {
      const P = [];
      const ctx = await context();
      try {
        const a = await openCopy(ctx, [c], { vary: `(${SELECT_TAB})(1)` });
        if (await loadRunning(a.page)) P.push('something runs at load when the markup selects the second tab');
        const s = await tabState(a.page);
        if (s.selected[1] !== 'true' || !s.open[1]) P.push(`it does not start on the tab the markup selects (aria-selected ${s.selected.join(', ')})`);
        await settle(a.page, o.id);
        const start = await look(a.page, o.id, { shown: true });
        const b = await openCopy(ctx, [c]);
        await b.page.click('#copy [role="tab"] >> nth=1');
        await inPage(b.page, () => document.activeElement?.blur());
        await b.page.mouse.move(1, 1);
        await settle(b.page, o.id);
        const clicked = await look(b.page, o.id, { shown: true });
        if (JSON.stringify(start) !== JSON.stringify(clicked)) P.push(`starting on tab 2 looks different from clicking tab 2:\n  ${diff(clicked, start)}`);
        for (const e of [...a.errs, ...b.errs]) P.push(`page error: ${e}`);
      } finally {
        await ctx.close();
      }
      assert.deepEqual(P, [], report(o.id, P));
    });
  }

  for (const o of FOLLOW) {
    test(`${o.id} with a fifth link`, async () => {
      const P = [];
      const ctx = await context();
      try {
        const { page, errs } = await openCopy(ctx, [COPIES.get(o.id)], { vary: `(() => { const nav = document.querySelector('#copy nav'); const links = nav.querySelectorAll(':scope > a'); for (let k = links.length + 1; k <= 5; k++) nav.append(Object.assign(document.createElement('a'), { href: '/link-' + k, textContent: 'Link ' + k })); })()` });
        if (await loadRunning(page)) P.push('something runs at load');
        await page.hover('#copy nav > a >> nth=4');
        await settle(page, o.id);
        const r = await inPage(page, () => {
          const a = document.querySelectorAll('#copy nav > a')[4].getBoundingClientRect();
          const hl = [...document.querySelectorAll('#copy nav > [aria-hidden="true"]')].map((e) => e.getBoundingClientRect()).find((b) => b.width > 0);
          return { l: a.left, r: a.right, c: hl ? hl.left + hl.width / 2 : null, n: document.querySelectorAll('#copy nav > a').length };
        });
        if (r.n !== 5) P.push(`there are ${r.n} links, not 5`);
        if (r.c === null) P.push('no highlight shows on the fifth link');
        else if (r.c < r.l - 1 || r.c > r.r + 1) P.push(`the highlight sits at ${Math.round(r.c)} px, not under the fifth link (${Math.round(r.l)}-${Math.round(r.r)} px)`);
        if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
      } finally {
        await ctx.close();
      }
      assert.deepEqual(P, [], report(o.id, P));
    });
  }

  for (const o of MENUS) {
    for (const n of [3, 9]) {
      test(`${o.id} with ${n} items: the keyboard, and what its use.js says (it opens below its button, does not flip)`, async () => {
        const P = await menuProblems(COPIES.get(o.id), n);
        assert.deepEqual(P, [], report(o.id, P));
      });
    }
  }
});

/**
 * A menu: the sketch's wrapper is kept; Enter opens it under its button with the first item focused; ArrowDown and
 * End move focus; Escape closes it and focus goes back to the button by the copy's own focus() call. It is held to
 * what its use.js says (it opens below its button and does not flip at the viewport edge): placed near the bottom
 * of the window it still opens below, and spilling past that edge is not a failure.
 */
async function menuProblems(c, n, { nearBottom = true } = {}) {
  const P = [];
  const ctx = await context();
  try {
    // A sketch that writes its items out gets n of them the way a person would make them: copies of the last item
    // (its --dm-i, the place in the stagger, set to its own place), or the extra ones taken out.
    const vary = `(() => {
      const b = document.querySelector('#copy [aria-haspopup="menu"]');
      const m = b && document.getElementById(b.getAttribute('aria-controls'));
      if (!m) return;
      const rows = () => [...m.querySelectorAll('[role="menuitem"]')].map((i) => (i.parentElement !== m && i.parentElement.getAttribute('role') === 'none' ? i.parentElement : i));
      while (rows().length > ${n}) rows().at(-1).remove();
      while (rows().length < ${n}) {
        const last = rows().at(-1);
        const copy = window.__copy.cloneWithIds(last, rows().length + 1);
        for (const e of [copy, ...copy.querySelectorAll('[style*="--dm-i"]')]) if (e.style?.getPropertyValue('--dm-i')) e.style.setProperty('--dm-i', String(rows().length));
        last.after(copy);
      }
    })()`;
    const { page, errs } = await openCopy(ctx, [c], { items: n, vary });
    const wrap = await inPage(page, (id) => {
      const sec = document.querySelector(`[data-copy="${id}"]`);
      const button = sec.querySelector('[aria-haspopup="menu"]');
      const menu = document.getElementById(button?.getAttribute('aria-controls'));
      return { button: !!button, menu: !!menu, inWrapper: !!menu && sec.firstElementChild !== menu && sec.firstElementChild.contains(menu) && sec.firstElementChild.contains(button) };
    }, c.o.id);
    if (!wrap.button || !wrap.menu) return [`no menu button and menu (aria-controls) in the pasted sketch`];
    if (!wrap.inWrapper) P.push('the menu and its button are not inside the wrapper the sketch starts with');
    if (nearBottom) await inPage(page, () => { document.getElementById('host-spacer').style.height = `${innerHeight - 160}px`; });
    await tabInto(page, c.o.id, '[aria-haspopup="menu"]');
    await page.keyboard.press('Enter');
    await settle(page, c.o.id);
    const s = await inPage(page, () => {
      const b = document.querySelector('#copy [aria-haspopup="menu"]');
      const m = document.getElementById(b.getAttribute('aria-controls'));
      const items = [...m.querySelectorAll('[role="menuitem"]')];
      const br = b.getBoundingClientRect();
      const mr = m.getBoundingClientRect();
      return { items: items.length, focus: items.indexOf(document.activeElement), expanded: b.getAttribute('aria-expanded'), below: mr.top >= br.bottom - 1, dy: Math.round(mr.top - br.bottom), overlap: mr.left < br.right && mr.right > br.left, shown: mr.height > 0 && getComputedStyle(m).visibility !== 'hidden' };
    });
    if (s.items !== n) P.push(`${s.items} items, not ${n}`);
    if (!s.shown || s.expanded !== 'true') P.push('Enter on the button does not open the menu');
    if (!s.below) P.push(`it does not open below its button (menu top ${s.dy} px from the button's bottom): its use.js says it opens below and does not flip`);
    if (s.below && (s.dy > 24 || !s.overlap)) P.push(`it is not under its button (${s.dy} px below, overlapping it: ${s.overlap})`);
    if (s.focus !== 0) P.push('opening from the keyboard does not focus the first item');
    await page.keyboard.press('ArrowDown');
    const down = await inPage(page, () => [...document.querySelectorAll('#copy [role="menuitem"]')].indexOf(document.activeElement));
    if (down !== 1) P.push(`ArrowDown moves focus to item ${down + 1}, not 2`);
    await page.keyboard.press('End');
    const end = await inPage(page, () => [...document.querySelectorAll('#copy [role="menuitem"]')].indexOf(document.activeElement));
    if (end !== n - 1) P.push(`End moves focus to item ${end + 1}, not ${n}`);
    await inPage(page, () => { window.__copy.focusCalls = []; });
    await page.keyboard.press('Escape');
    await settle(page, c.o.id);
    const back = await inPage(page, () => {
      const b = document.querySelector('#copy [aria-haspopup="menu"]');
      return { back: document.activeElement === b, body: document.activeElement === document.body, byCall: window.__copy.focusCalls.some((f) => f.el === b), expanded: b.getAttribute('aria-expanded') };
    });
    if (back.expanded !== 'false') P.push('Escape does not close it');
    if (back.body) P.push('after Escape, focus landed on <body>');
    else if (!back.back) P.push('after Escape, focus is not back on the button');
    else if (!back.byCall) P.push('focus came back to the button without a focus() call from the copy');
    if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
  } finally {
    await ctx.close();
  }
  return P;
}

// ---------------------------------------------------------------------------------------------------------------
// Three options and a logo on one page, as classic scripts and as modules
// ---------------------------------------------------------------------------------------------------------------
const GROUPS = [
  ['two theme switches and a dialog viewer', ['new-theme-crossfade', 'new-theme-stagger', 'h-viewer-settle']],
  ['two dialog viewers and a scroll reveal', ['h-viewer-settle', 'new-viewer-pop', 'h-reveal-fade']],
  ['two rows options and a search option', ['new-rows-swipe-off', 'new-rows-move-buttons', 'new-search-results-rise']],
  ['h-cards-tilt, h-cards-magnetic and h-thumbs-loupe', ['h-cards-tilt', 'h-cards-magnetic', 'h-thumbs-loupe']],
  ['two tabs options and a toggle', ['new-tn-indicator-slide', 'new-tn-pill-glide', 'new-toggles-glide']],
  ['a loading option above a rows option, and a menu', ['new-loading-breathing-status', 'new-rows-undo-strip', 'new-dm-menu-origin']],
  ['two menus and a dialog', ['new-dm-menu-origin', 'new-dm-menu-glide', 'new-dm-dialog-fade']],
];

/**
 * Two sketches on one page may use the same placeholder ids (id="t1", id="p1"): a person pasting two gives them
 * their own. An id is renamed in the second copy (with every reference to it in that markup) unless the copy's
 * script names it itself ('#menu-button', getElementById('menu')): then the clash is the option's.
 */
function ownIds(copies) {
  const seen = new Set();
  return copies.map((c, k) => {
    let m = c.markup;
    for (const [, id] of [...m.matchAll(/\bid="([^"]+)"/g)]) {
      if (seen.has(id) && !new RegExp(`['"\`]#?${id.replace(/[-]/g, '\\-')}['"\`]`).test(c.js ?? '')) {
        const to = `${id}-${k + 1}`;
        m = m.replace(new RegExp(`(\\b(?:id|for|aria-controls|aria-labelledby|aria-describedby)="[^"]*?)\\b${id}\\b`, 'g'), `$1${to}`).replace(new RegExp(`href="#${id}"`, 'g'), `href="#${to}"`);
      }
    }
    for (const [, id] of m.matchAll(/\bid="([^"]+)"/g)) seen.add(id);
    return m === c.markup ? c : { ...c, markup: m };
  });
}

/** Paste `copies` together with the logo; drive each in turn; only its own elements change; the logo navigates. */
async function groupProblems(copies, as) {
  const P = [];
  for (const c of copies) { const why = unpastable(c); if (why) P.push(`${c.o.id}: ${why}`); }
  const ok = ownIds(copies.filter((c) => !unpastable(c)));
  const ctx = await context();
  try {
    const { page, errs, run } = await openCopy(ctx, ok, { as, defer: true, gap: 120 }); // a screen and more apart: acting on one never scrolls another into view
    const names0 = await inPage(page, () => Object.getOwnPropertyNames(window));
    await run();
    const names1 = await inPage(page, () => Object.getOwnPropertyNames(window));
    const added = names1.filter((n) => !names0.includes(n) && !n.startsWith('__copy'));
    if (added.length) P.push(`new names left on window: ${added.join(', ')}`);
    if (errs.length) P.push(`page errors as the scripts load: ${[...new Set(errs)].join(' | ')}`);
    errs.length = 0;
    // A member owns the classes no other member uses (two viewers both set `is-open`: that class is nobody's).
    const owned = (c) => c.classes.filter((k) => !ok.some((x) => x !== c && x.classes.includes(k)));
    const looks = () => Promise.all(ok.map((c) => look(page, c.o.id, { owned: owned(c) })));
    for (const c of ok) {
      const d = driveOf(c);
      if (d.how === 'inject' || d.how === 'call') continue; // set off by your own code, not on a shared page
      await inPage(page, () => document.activeElement?.blur());
      await page.mouse.move(1, 1);
      for (const x of ok) await settle(page, x.o.id, { owned: owned(x), max: 2500 });
      const before = await looks();
      let after;
      for (let nth = 0; nth <= (RETRY.has(d.how) ? 2 : 0); nth++) {
        let release = async () => {};
        try { release = await drive(page, c, { ...d, nth }, { wait: true }); } catch (e) { if (!nth) P.push(`${c.o.id}: ${e.message}`); break; }
        await page.waitForTimeout(80);
        await release();
        for (const x of ok) await settle(page, x.o.id, { owned: owned(x), max: 2500 });
        after = await looks();
        if (JSON.stringify(after[ok.indexOf(c)]) !== JSON.stringify(before[ok.indexOf(c)])) break;
      }
      if (!after) continue;
      ok.forEach((x, k) => {
        if (x === c) { if (JSON.stringify(after[k]) === JSON.stringify(before[k])) P.push(`${c.o.id} did not respond with the others on the page`); }
        else if (JSON.stringify(after[k]) !== JSON.stringify(before[k])) P.push(`setting off ${c.o.id} changed ${x.o.id}:\n  ${diff(before[k], after[k])}`);
      });
      await page.keyboard.press('Escape');
      // A dialog may play its close before it closes (new-viewer-pop: 420 ms): wait up to 1.5 s for it.
      for (let t0 = Date.now(); Date.now() - t0 < 1500 && (await inPage(page, () => !!document.querySelector('dialog[open]'))); ) await page.waitForTimeout(50);
      const stuck = await inPage(page, () => [...document.querySelectorAll('dialog[open]')].map((d) => { d.close(); return d.className || d.id; }));
      if (stuck.length) P.push(`after setting off ${c.o.id} and pressing Escape, dialogs are still open: ${stuck.join(', ')}`);
    }
    if (errs.length) P.push(`page errors while driving: ${[...new Set(errs)].join(' | ')}`);
    errs.length = 0;
    await inPage(page, () => { window.__copy.holdLinks = false; });
    const nav = page.waitForURL('**/home', { timeout: 4000 }).then(() => true, () => false);
    await page.click('#logo', { timeout: 3000 }).catch((e) => P.push(`the logo link cannot be clicked: ${e.message.split('\n')[0]}`));
    if (!(await nav)) P.push('the logo link did not navigate to /home');
    const bad = errs.filter((e) => !ALLOWED_ON_LEAVE.test(e));
    if (bad.length) P.push(`page errors on following the logo: ${bad.join(' | ')}`);
  } catch (e) {
    P.push(`the check broke: ${e.message.split('\n')[0]}`);
  } finally {
    await ctx.close();
  }
  return P;
}

describe('copy alone: three options and a logo on one page', { concurrency: CONCURRENCY }, () => {
  for (const [name, ids] of GROUPS) {
    if (ONLY && !ids.some((id) => ONLY.has(id))) continue;
    for (const as of ['classic', 'module']) {
      test(`${name}, as ${as} scripts`, async () => {
        const P = await groupProblems(ids.map((id) => COPIES.get(id)).filter(Boolean), as);
        assert.deepEqual(P, [], report(`${name} (${as})`, P));
      });
    }
  }
});

// ---------------------------------------------------------------------------------------------------------------
// What a script really moves, measured per frame, against spec.travelPx (+1 px)
// ---------------------------------------------------------------------------------------------------------------
/** Sample the box of `sel` every frame while `act` runs; the largest edge travel from the first box. */
async function travel(page, sel, act) {
  await inPage(page, (sel) => {
    const el = document.querySelector(sel);
    const at = () => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, r.left + r.width / 2, r.top + r.height / 2]; };
    const C = window.__copy;
    C.boxes = [at()];
    C.sampling = true;
    const tick = () => { if (!C.sampling) return; C.boxes.push(at()); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, sel);
  await act();
  await page.waitForTimeout(400);
  return inPage(page, () => {
    const C = window.__copy;
    C.sampling = false;
    const [b0] = C.boxes;
    let edge = 0;
    let centre = 0;
    for (const b of C.boxes) {
      edge = Math.max(edge, ...[0, 1, 2, 3].map((i) => Math.abs(b[i] - b0[i])));
      centre = Math.max(centre, Math.hypot(b[4] - b0[4], b[5] - b0[5]));
    }
    return { edge: +edge.toFixed(2), centre: +centre.toFixed(2), frames: C.boxes.length };
  });
}

const MOVERS = {
  // The pointer moves from the middle to just inside a corner (the diagonal): the card's own offset.
  'h-cards-magnetic': { sel: '#copy [class*="magnet"]', measure: 'centre', how: 'corner', size: null },
  // A 360 x 200 card (the size the spec states), the pointer at a corner: the largest edge travel.
  'h-cards-tilt': { sel: '#copy [class*="tilt"]', measure: 'edge', how: 'corner', size: [360, 200] },
  // The lens from where it shows (the pointer in the middle) to the picture's edge.
  // The picture at the demo's thumbnail size (192 x 128).
  'h-thumbs-loupe': { sel: '#copy [class*="loupe-lens"]', measure: 'centre', how: 'edge', on: '#copy [class*="loupe"]:not([class*="lens"])', size: [192, 128] },
  // Four items, Home to End: the pill.
  'new-dm-menu-glide': { sel: '#copy [class*="pill"]', measure: 'edge', how: 'menu' },
};

async function measureMover(c, m) {
  const ctx = await context();
  try {
    const vary = m.size ? `(() => { const e = document.querySelector('${(m.on ?? m.sel).replace(/'/g, "\\'")}'); e.style.inlineSize = '${m.size[0]}px'; e.style.blockSize = '${m.size[1]}px'; e.style.display = 'block'; })()` : null;
    const { page, errs } = await openCopy(ctx, [c], { vary });
    const on = m.on ?? m.sel;
    const box = await page.locator(on).first().boundingBox();
    if (!box) return { problem: `nothing to measure: ${on} is not in the pasted sketch` };
    let t;
    if (m.how === 'menu') {
      await tabInto(page, c.o.id, '[aria-haspopup="menu"]');
      await page.keyboard.press('Enter');
      await settle(page, c.o.id);
      await page.keyboard.press('Home');
      await settle(page, c.o.id);
      t = await travel(page, m.sel, async () => { await page.keyboard.press('End'); await page.waitForTimeout(500); });
    } else {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(200);
      t = await travel(page, m.sel, async () => {
        const [x, y] = m.how === 'corner' ? [box.x + box.width - 1, box.y + box.height - 1] : [box.x + box.width - 1, box.y + box.height / 2];
        await page.mouse.move(x, y, { steps: 12 });
        await page.waitForTimeout(500);
      });
    }
    if (process.env.COPY_TIMING) console.log(`travel ${c.o.id} ${JSON.stringify(t)}`);
    return { travel: t[m.measure], errs };
  } finally {
    await ctx.close();
  }
}

describe('copy alone: what a script really moves', { concurrency: CONCURRENCY }, () => {
  for (const [id, m] of Object.entries(MOVERS)) {
    if (ONLY && !ONLY.has(id)) continue;
    test(`${id}: measured travel is at most spec.travelPx + 1 px`, async () => {
      const c = COPIES.get(id);
      const why = unpastable(c);
      assert.equal(why, '', `${id}: ${why}`);
      const r = await measureMover(c, m);
      assert.equal(r.problem, undefined, `${id}: ${r.problem}`);
      assert.ok(r.travel <= c.o.spec.travelPx + 1, `${id}: it moves ${r.travel} px, its spec says travelPx ${c.o.spec.travelPx}`);
      // A spec that promises travel must get some: a transform on an inline box (an <a> left inline) never shows.
      if (c.o.spec.travelPx > 0) assert.ok(r.travel > 0.5, `${id}: it does not move at all on the pasted page (spec travelPx ${c.o.spec.travelPx}); is the element left inline, where a transform does not apply?`);
      assert.deepEqual(r.errs, []);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// The loupe under reduced motion: the lens still follows the pointer, jumping there (accessibility is never a
// preference, so the lens keeps its function); nothing glides or eases.
// ---------------------------------------------------------------------------------------------------------------
const LOUPE = '#copy [class*="loupe"]:not([class*="lens"])';
const LENS = '#copy [class*="loupe-lens"]';
/**
 * Under one reduce switch ('media' or 'data-motion'), move the pointer onto the picture at a few points and,
 * right after each pointermove, read where the lens's centre is and whether anything runs. Returns problems.
 */
async function lensFollowsReduced(c, which) {
  const ctx = await context(which === 'media' ? { ...DESKTOP, reducedMotion: 'reduce' } : DESKTOP);
  const tag = which === 'media' ? 'under prefers-reduced-motion' : 'under html[data-motion="reduce"]';
  try {
    const vary = `(() => { const e = document.querySelector('${LOUPE.replace(/'/g, "\\'")}'); e.style.inlineSize = '192px'; e.style.blockSize = '128px'; e.style.display = 'block'; })()`;
    const { page, errs } = await openCopy(ctx, [c], { vary, dataMotion: which === 'data-motion' });
    const box = await page.locator(LOUPE).first().boundingBox();
    if (!box) return [`${c.o.id} ${tag}: no ${LOUPE} in the pasted sketch`];
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const P = [];
    for (const [fx, fy] of [[0.2, 0.25], [0.85, 0.8], [0.5, 0.15], [0.1, 0.9]]) {
      const x = box.x + box.width * fx;
      const y = box.y + box.height * fy;
      await page.mouse.move(x, y);
      const at = await inPage(page, (sel) => {
        const lens = document.querySelector(sel);
        const r = lens.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, opacity: getComputedStyle(lens).opacity, running: document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.transitionProperty ?? a.animationName ?? 'animation') };
      }, LENS);
      const off = Math.hypot(at.cx - x, at.cy - y);
      if (off > 2) P.push(`${c.o.id} ${tag}: right after a pointermove to (${Math.round(x - box.x)}, ${Math.round(y - box.y)}) the lens centre is ${off.toFixed(1)} px from the pointer (it must jump there, within 2 px)`);
      if (at.running.length) P.push(`${c.o.id} ${tag}: something is still running right after the pointermove (${at.running.join(', ')}); nothing may glide or ease`);
      if (at.opacity !== '1') P.push(`${c.o.id} ${tag}: the lens is not shown at once (opacity ${at.opacity})`);
    }
    if (errs.length) P.push(`${c.o.id} ${tag}: page errors ${errs.join('; ')}`);
    return P;
  } finally {
    await ctx.close();
  }
}

describe('copy alone: under reduced motion the loupe jumps to the pointer', { concurrency: CONCURRENCY }, () => {
  if (!ONLY || ONLY.has('h-thumbs-loupe')) {
    for (const which of ['media', 'data-motion']) {
      test(`h-thumbs-loupe ${which === 'media' ? 'under prefers-reduced-motion' : 'under html[data-motion="reduce"]'}: the lens centre is at the pointer within 2 px right after a pointermove, with nothing running`, async () => {
        const P = await lensFollowsReduced(COPIES.get('h-thumbs-loupe'), which);
        assert.deepEqual(P, [], P.join('\n'));
      });
    }
  }
  test('planted: a lens that holds still at the centre under reduced motion fails, and so does one that glides there', async () => {
    const c = COPIES.get('h-thumbs-loupe');
    const js = c.js.replace('      const r = link.getBoundingClientRect();\n      place(e.clientX - r.left, e.clientY - r.top);',
      '      if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce") return centre();\n      const r = link.getBoundingClientRect();\n      place(e.clientX - r.left, e.clientY - r.top);');
    assert.notEqual(js, c.js, 'the planted centre line went in');
    const held = copyOf({ ...c.o, id: 'planted-loupe-held', use: { ...c.o.use, js } });
    const glide = copyOf({ ...c.o, id: 'planted-loupe-glide', use: { ...c.o.use, css: `${c.css}\n.ht-loupe-lens { transition: opacity 0s, transform 200ms linear !important; }` } });
    for (const which of ['media', 'data-motion']) {
      assert.match((await lensFollowsReduced(held, which)).join('\n'), /px from the pointer/, `held ${which}`);
      const g = (await lensFollowsReduced(glide, which)).join('\n');
      assert.match(g, /px from the pointer|still running/, `glide ${which}`);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Planted faults: each check fails on a small option written to have the fault (and passes its sound twin)
// ---------------------------------------------------------------------------------------------------------------
/** A small option as a source would hold it: use.css and use.js (with its markup sketch). */
function planted(id, { css = '', js, kind = 'cards', trigger = ['press'], layout = 'stable', touch = 'Nothing changes for touch.', spec = {} }) {
  return copyOf({ id, kind, name: id, sees: 'A planted option.', trigger, layout, touch, reducedMotion: 'Shown at once.', spec: { durationMs: 140, easing: 'ease-out', travelPx: 4, scale: null, properties: ['transform'], ...spec }, use: { css, js } });
}
const lines = (...l) => l.join('\n');

const DIALOG = (closeFocus) => planted(`planted-dialog-${closeFocus ? 'sound' : 'native'}`, {
  kind: 'dialogs-menus',
  css: '.x-dlg { padding: 16px; }',
  js: lines(
    '// <button type="button" id="x-open" aria-haspopup="dialog" aria-controls="x-dlg">Open</button>',
    '// <dialog class="x-dlg" id="x-dlg"><button type="button" data-close>Close</button></dialog>',
    '{',
    "  const opener = document.querySelector('#x-open');",
    "  const dlg = document.getElementById('x-dlg');",
    "  opener.addEventListener('click', () => dlg.showModal());",
    closeFocus ? "  dlg.addEventListener('close', () => opener.focus());" : '  // focus back is left to the browser',
    '}'),
});

const MENU = (css) => planted('planted-menu', {
  kind: 'dialogs-menus',
  css: lines('.x-wrap { position: relative; display: inline-block; }', '.x-menu { position: absolute; left: 0; margin: 0; padding: 4px; list-style: none; background: #fff; }', '.x-menu[hidden] { display: none; }', css),
  js: lines(
    '// <div class="x-wrap">',
    '//   <button type="button" id="x-menu-button" aria-haspopup="menu" aria-expanded="false" aria-controls="x-menu">Actions</button>',
    '//   <ul class="x-menu" id="x-menu" role="menu" hidden><li role="none"><button type="button" role="menuitem" tabindex="-1">…</button></li>…</ul>',
    '// </div>',
    '// It opens below its button and does not flip at the viewport edge.',
    '{',
    "  const b = document.querySelector('#x-menu-button');",
    "  const m = document.getElementById(b.getAttribute('aria-controls'));",
    "  const items = () => [...m.querySelectorAll('[role=menuitem]')];",
    "  const set = (on) => { m.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) items()[0].focus(); else b.focus(); };",
    "  b.addEventListener('click', () => set(m.hidden));",
    "  m.addEventListener('keydown', (e) => {",
    "    const all = items(); const at = all.indexOf(document.activeElement);",
    "    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];",
    "    if (e.key === 'Escape') return set(false);",
    "    if (to !== undefined) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }",
    '  });',
    '}'),
});
const unwrapped = (c) => ({ ...c, markup: sketchMarkup(c.js.split('\n').filter((l) => !/x-wrap|^\/\/ <\/div>/.test(l)).join('\n')) });

const TOGGLE = (id, marker) => planted(id, {
  css: `.${id} { padding: 6px 10px; } .${id}[aria-pressed="true"] { background: #333; color: #fff; }`,
  js: lines(
    `// <button class="${id}" type="button" aria-pressed="false" ${marker}>Dark theme</button>`,
    '{',
    `  for (const t of document.querySelectorAll('[${marker}]')) t.addEventListener('click', () => t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')));`,
    '}'),
});

describe('copy alone: planted faults are caught', { concurrency: CONCURRENCY }, () => {
  test('a var() with no source fails and names it; a fallback, the block or the kit is a source; --cat-* never is', () => {
    const bad = planted('planted-var', { css: '.x-row { display: flex; gap: var(--x-gap); }', js: '// CSS only.\n// <div class="x-row">…</div>' });
    assert.match(varProblems(bad).join('\n'), /--x-gap/);
    for (const css of ['.x-row { gap: var(--x-gap, 8px); }', '.x-row { --x-gap: 8px; gap: var(--x-gap); }', '.x-row { transition: gap var(--mk-base); }']) {
      assert.deepEqual(varProblems(planted('planted-var-ok', { css, js: '// <div class="x-row">…</div>' })), [], css);
    }
    assert.deepEqual(varProblems(planted('planted-var-inline', { css: '.x-row { gap: var(--x-gap); }', js: '// <div class="x-row" style="--x-gap: 6px">…</div>' })), []);
    assert.deepEqual(varProblems(planted('planted-var-js', { css: '.x-row { gap: var(--x-gap); }', js: "// <div class=\"x-row\"></div>\n{ document.querySelector('.x-row').style.setProperty('--x-gap', '4px'); }" })), []);
    assert.match(varProblems(planted('planted-var-cat', { css: '.x-row { color: var(--cat-ink, #222); }', js: '// <div class="x-row"></div>' })).join('\n'), /--cat-ink is a catalogue page token/);
  });

  test('focus left to the browser\'s own <dialog> restore fails, even though Chromium put it back on the opener', async () => {
    const ctx = await context();
    try {
      for (const [c, want] of [[DIALOG(false), /without a focus\(\) call from the copy/], [DIALOG(true), null]]) {
        const { page } = await openCopy(ctx, [c]);
        const P = await focusReturn(page, c);
        if (want) assert.match(P.join('\n'), want, c.o.id);
        else assert.deepEqual(P, [], c.o.id);
      }
    } finally {
      await ctx.close();
    }
  });

  test('a notice whose dismiss sends focus to an opener that was <body> fails', async () => {
    const c = planted('planted-notice', {
      kind: 'toasts-notices',
      css: '.x-notes { list-style: none; }',
      js: lines(
        '// <ul class="x-notes" aria-live="polite"></ul>',
        "const list = document.querySelector('.x-notes');",
        'let opener = null;',
        'export function notify(text) {',
        '  opener = document.activeElement;',
        "  const li = document.createElement('li');",
        "  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' });",
        "  close.setAttribute('aria-label', 'Dismiss');",
        "  close.addEventListener('click', () => { li.remove(); opener?.focus(); });",
        '  li.append(text, close);',
        '  list.append(li);',
        '}',
        "window.__copyDrive = () => notify('Saved');"),
    });
    const ctx = await context();
    try {
      const { page } = await openCopy(ctx, [c]);
      assert.match((await noticeFocus(page, c)).join('\n'), /focus landed on <body> \(it was sent while focus sat on <body>\)/);
    } finally {
      await ctx.close();
    }
  });

  test('a magnetic card that caps each axis but not the diagonal moves past its spec, and the measure says how far', async () => {
    const c = planted('planted-magnet', {
      trigger: ['hover', 'focus'],
      css: '.x-mag { display: block; inline-size: 240px; block-size: 140px; border: 1px solid; }',
      js: lines(
        '// <a class="x-mag" href="/cases/harbour">A case study</a>',
        '{',
        "  for (const card of document.querySelectorAll('.x-mag')) card.addEventListener('pointermove', (e) => {",
        '    const r = card.getBoundingClientRect();',
        '    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));',
        '    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));',
        '    card.style.transform = `translate(${x * 4}px, ${y * 4}px)`;',
        '  });',
        '}'),
    });
    const r = await measureMover(c, { sel: '#copy .x-mag', measure: 'centre', how: 'corner' });
    assert.ok(r.travel > c.o.spec.travelPx + 1, `the planted card moved ${r.travel} px; the check needs it to be over ${c.o.spec.travelPx + 1}`);
    assert.ok(r.travel > 5 && r.travel < 6, `about 4 x sqrt(2) = 5.66 px at the corner, measured ${r.travel}`);
  });

  test('an element named at rest is caught, and <html>\'s own root name is not (artefact a)', async () => {
    const ctx = await context();
    try {
      const named = planted('planted-named', { kind: 'page-changes', css: '.x-page { view-transition-name: x-page; }', js: '// <main class="x-page">…</main>' });
      const scoped = planted('planted-scoped', { kind: 'page-changes', css: 'html:active-view-transition-type(x-swap) .x-page { view-transition-name: x-page; }', js: '// <main class="x-page">…</main>' });
      const a = await openCopy(ctx, [named]);
      assert.equal(await inPage(a.page, () => getComputedStyle(document.documentElement).viewTransitionName), 'root', 'the UA sheet names <html> root');
      assert.deepEqual(await namedAtRest(a.page), ['main.x-page (x-page)']);
      const b = await openCopy(ctx, [scoped]);
      assert.deepEqual(await namedAtRest(b.page), []);
    } finally {
      await ctx.close();
    }
  });

  test('a page change is followed to a second page: one that ignores reduced motion fails, the sound one passes', async () => {
    const css = (guard) => `${guard ? '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto; } }' : '@view-transition { navigation: auto; }'}\n::view-transition-old(root), ::view-transition-new(root) { animation-duration: 300ms; }`;
    const js = (guard) => lines('// <main class="x-page"><h1>…</h1><a href="next-x.html">Next</a></main>', guard
      ? "addEventListener('pagereveal', (e) => { if (e.viewTransition && document.documentElement.dataset.motion === 'reduce') e.viewTransition.skipTransition(); });"
      : '// nothing to run', 'export {};');
    const sound = planted('planted-pages-sound', { kind: 'page-changes', trigger: ['navigate'], css: css(true), js: js(true) });
    const careless = planted('planted-pages-careless', { kind: 'page-changes', trigger: ['navigate'], css: css(false), js: js(false) });
    const ctx = await context({ ...DESKTOP, reducedMotion: 'no-preference' });
    const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
    try {
      for (const c of [sound, careless]) assert.equal(driveOf(c).how, 'crossdoc');
      const run = async (c) => { const P = []; await crossDocChecks(ctx, c, 'light', 'normal', P); await crossDocChecks(rctx, c, 'light', 'media', P); await crossDocChecks(ctx, c, 'light', 'data-motion', P); return P; };
      assert.deepEqual(await run(sound), []);
      const P = await run(careless);
      assert.match(P.join('\n'), /under prefers-reduced-motion: a transition still ran/);
      assert.match(P.join('\n'), /under html\[data-motion="reduce"\]: a transition still ran/);
      assert.doesNotMatch(P.join('\n'), /following its link/, 'at normal motion it runs');
    } finally {
      await ctx.close();
      await rctx.close();
    }
  });

  test('a menu keeps the wrapper its sketch starts with (artefact b), and is held to "opens below, does not flip" (artefact c)', async () => {
    const sound = MENU('.x-menu { top: 100%; }');
    assert.deepEqual(await menuProblems(sound, 4), [], 'the sound menu passes, near the bottom of the window too');
    const noWrap = await menuProblems(unwrapped(sound), 4);
    assert.match(noWrap.join('\n'), /not inside the wrapper/);
    assert.match(noWrap.join('\n'), /not under its button|does not open below/);
    const flips = await menuProblems(MENU('.x-menu { bottom: 100%; }'), 4);
    assert.match(flips.join('\n'), /does not open below its button/);
  });

  test('screen-reader text that shows on screen fails; one its CSS hides passes', async () => {
    const ctx = await context();
    try {
      const sketch = '// <p>Rows</p><span class="visually-hidden" aria-live="polite">Row 2 moved</span>';
      const a = await openCopy(ctx, [planted('planted-sr', { js: sketch })]);
      assert.match((await visibleSrText(a.page, 'planted-sr')).join('\n'), /span\.visually-hidden shows as \d+x\d+ px/);
      const b = await openCopy(ctx, [planted('planted-sr-ok', { js: sketch, css: '.visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }' })]);
      assert.deepEqual(await visibleSrText(b.page, 'planted-sr-ok'), []);
    } finally {
      await ctx.close();
    }
  });

  test('a promised announcement with no live region on the page (or one added with the text) fails', async () => {
    const make = (id, body) => planted(id, {
      touch: 'A tap does the same, and the result is announced.',
      css: `.${id} { padding: 4px; } .${id}[data-done] { background: #ddd; }`,
      js: lines(`// <button class="${id}" type="button">Save</button>`, '{', `  const b = document.querySelector('.${id}');`, `  b.addEventListener('click', () => { b.toggleAttribute('data-done', true); ${body} });`, '}'),
    });
    const cases = [
      [make('x-no-region', "const p = document.createElement('p'); p.textContent = 'Saved'; b.after(p);"), /no text changed inside a live region/],
      [make('x-late-region', "const p = document.createElement('p'); p.setAttribute('role', 'status'); p.textContent = 'Saved'; b.after(p);"), /added at the same time/],
    ];
    const ctx = await context();
    try {
      for (const [c, want] of cases) {
        const P = [];
        await normalChecks(ctx, c, 'light', P);
        assert.match(P.join('\n'), want, c.o.id);
      }
    } finally {
      await ctx.close();
    }
  });

  test('a shared marker (two options answer one click) and a top-level name are caught on one page', async () => {
    const shared = await groupProblems([TOGGLE('x-a', 'data-x-toggle'), TOGGLE('x-b', 'data-x-toggle'), DIALOG(true)], 'classic');
    assert.match(shared.join('\n'), /x-a did not respond with the others on the page|setting off x-a changed x-b/);
    const own = await groupProblems([TOGGLE('x-c', 'data-x-toggle="c"'), TOGGLE('x-d', 'data-x-toggle="d"'), DIALOG(true)], 'classic');
    assert.deepEqual(own, [], 'option-specific markers pass');
    const lexical = (id) => planted(id, { css: `.${id} { padding: 4px; } .${id}[aria-pressed="true"] { background: #ccc; }`, js: lines(`// <button class="${id}" type="button" aria-pressed="false">Go</button>`, 'const fine = () => true;', `for (const b of document.querySelectorAll('.${id}')) b.addEventListener('click', () => b.setAttribute('aria-pressed', String(fine())));`) });
    const clash = await groupProblems([lexical('x-e'), lexical('x-f'), DIALOG(true)], 'classic');
    assert.match(clash.join('\n'), /Identifier 'fine' has already been declared/);
  });

  test('only the known View Transition abort is allowed, and only on leaving for the logo\'s /home', () => {
    assert.ok(ALLOWED_ON_LEAVE.test('Transition was aborted because of invalid state. ViewTransition opt-in disabled'));
    for (const e of ['ReferenceError: list is not defined', "SyntaxError: Identifier 'fine' has already been declared", 'TypeError: Cannot read properties of null']) assert.ok(!ALLOWED_ON_LEAVE.test(e), e);
  });
});
