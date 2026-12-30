// The harness the copy-alone tests share (catalogue-copy.test.mjs, catalogue-copy-behaviour.test.mjs): the options'
// copies (use.css, use.js and the markup its comment sketches; never demoHtml), the glue table, the blank host page in
// Chromium, and how a person sets a copy off. copy-host.mjs reads the sketch and builds the host page.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { SOURCE_DIR, loadSources } from '../catalogue/validate.mjs';
import { PICTURE, classesIn, formOf, hostPage, sketchLines, sketchMarkup, suppliesOf, varReads, varSets, withGlue } from './copy-host.mjs';

export const SOURCE = process.env.CATALOGUE_SOURCE || SOURCE_DIR;
export const ONLY = process.env.COPY_ONLY ? new Set(process.env.COPY_ONLY.split(',')) : null;
export const { options: ALL, errors: loadErrors } = await loadSources(SOURCE);
assert.deepEqual(loadErrors, [], 'the sources load');
export const OPTIONS = ALL.filter((o) => !ONLY || ONLY.has(o.id));
export const BY_ID = new Map(ALL.map((o) => [o.id, o]));
export const KIT_JS = readFileSync(new URL('../motion-kit.js', import.meta.url), 'utf8');
export const KIT_CSS = readFileSync(new URL('../motion-kit.css', import.meta.url), 'utf8');
// Most of a check's time is waiting for the page to settle, so eight run at once.
export const CONCURRENCY = Number(process.env.COPY_CONCURRENCY) || 8;
export const TIMING = !!process.env.COPY_TIMING;
/** How long a promised announcement may take to land in its live region (a wait on that state, bounded). */
export const ANNOUNCE_MAX_MS = 2000;

// Kit tokens (motion-kit.css :root), the kit hooks a block may read with a fallback (README), and what the kit sets.
export const KIT_TOKENS = new Set([...KIT_CSS.slice(0, KIT_CSS.indexOf('}')).matchAll(/(--mk-[\w-]+)\s*:/g)].map((m) => m[1]));
export const KIT_HOOKS = new Set(['--mk-toast-bg', '--mk-toast-fg', '--mk-toast-border', '--mk-focus', '--mk-error']);
export const KIT_SETS = varSets(KIT_JS);

// ---------------------------------------------------------------------------------------------------------------
// Glue: only where a sketch is a fragment. Each entry says why. `pre` binds the free identifiers the snippet says
// "your code supplies" (left out when the snippet declares the name itself, or its comment says
// "Your code supplies name(...)": the host page stubs those); `post` is the call your code makes, registered as
// window.__copyDrive; `markup` adds what the sketch leaves to your page, left out when `has` matches the sketch;
// `supply` is a stub that does what the comment says your code does (calls back), where the plain stub is not
// enough; `drive` says how a person sets it off when the trigger alone does not say (default: from spec trigger);
// `unless` drops the whole entry when the snippet wires itself. Nothing here edits the copy.
// ---------------------------------------------------------------------------------------------------------------
export const NOTIFY = (call) => ({ drive: 'call', post: `window.__copyDrive = () => ${call};`, why: 'a notice is sent by your code: the call is the one the snippet exports' });
export const GLUE = [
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
export const glueOf = (id, js = '') => {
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
export const PROMISES = /\bannounc(?:e|es|ed|ing)\b|\breads? out\b|\bspoken\b|\bscreen readers? (?:hear|say)/i;
export function copyOf(o) {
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
export const COPIES = new Map(ALL.map((o) => [o.id, copyOf(o)]));

/** Why an option cannot be pasted at all (no browser needed), or ''. */
export function unpastable(c) {
  if (c.form === 'none') return 'it has no use.js, so there is no markup sketch to paste (a CSS-only option carries a comment-only use.js that sketches its markup)';
  if (c.form === 'html') return 'its use.js is an HTML <script> tag, not JavaScript in one of the three forms (block, module, comment)';
  if (!c.markup) return 'its use.js comment sketches no markup a person could paste (a `// <tag ...>` line)';
  return '';
}

export const scriptOf = (c, as = 'own') => {
  if (c.form !== 'classic' && c.form !== 'module') return [];
  return [{ key: c.o.id, code: withGlue(c.js, c.glue), module: c.form === 'module' || as === 'module' }];
};

/** Problems with the var() reads of a block (static): each needs a source. */
export function varProblems(c) {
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
/** Start and stop the one browser a test file shares (call from its before() and after()). */
export const startBrowser = async () => { browser = await chromium.launch(); };
export const stopBrowser = async () => { await browser?.close(); };

export const DESKTOP = { viewport: { width: 1000, height: 720 } };
export const TOUCH = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const PAGES = new Map();
let pageN = 0;
/** A fresh path for a host page on http://copy.test (PAGES maps it to its HTML). */
export const nextPath = () => `/host/${++pageN}.html`;
export const ALLOWED_ON_LEAVE = /ViewTransition opt-in disabled|Transition was aborted because of invalid state/;

/** A browser context on http://copy.test. `kit`: the motion-kit.js it serves (a planted fault may change the kit). */
export async function context(opts = DESKTOP, { kit = KIT_JS } = {}) {
  const ctx = await browser.newContext(opts);
  ctx.setDefaultTimeout(6000);
  await ctx.route('http://copy.test/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (PAGES.has(p)) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: PAGES.get(p) });
    if (p.endsWith('/motion-kit.js')) return route.fulfill({ contentType: 'text/javascript', body: kit });
    if (p.endsWith('/logo.svg')) return route.fulfill({ contentType: 'image/svg+xml', body: PICTURE(40, 40) });
    // Pictures: a thumbnail size, a big one for big.* and the viewer's picture, a tall page for a scroll peek; a
    // slow-* picture (planted faults only) arrives 400 ms late, as a picture on a slow line does.
    if (/\/slow-[^/]*$/.test(p)) await new Promise((ok) => setTimeout(ok, 400));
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
export async function openCopy(ctx, copies, { theme = 'light', dataMotion = false, as = 'own', items = 4, vary = null, defer = false, later = false, spacer = 0, gap = 0 } = {}) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e.message ?? e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const path = nextPath();
  PAGES.set(path, hostPage({ theme, dataMotion, spacer, gap, later, supply: Object.assign({}, ...copies.map((c) => c.glue.supply ?? {})), css: copies.map((c) => c.css).join('\n'), sections: copies.map((c) => ({ id: c.o.id, markup: c.markup })), supplies: copies.flatMap((c) => suppliesOf(c.js)) }));
  await page.goto(`http://copy.test${path}`);
  await inPage(page, (n) => window.__copy.expandRepeats(n), items);
  if (vary) await inPage(page, vary);
  const scripts = copies.flatMap((c) => scriptOf(c, as));
  const run = () => inPage(page, (s) => window.__copy.run(s), scripts);
  if (!defer) await run();
  return { page, errs, run, close: () => { PAGES.delete(path); return page.close(); } };
}
export const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);

/** The look of one option's own elements: its section, and what it added to the end of <body> (by its classes in a group). */
export const look = (page, id, { outline = false, owned = null, shown = false } = {}) => inPage(page, ({ id, outline, owned, shown }) => {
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

export const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);

export async function settle(page, id, { max = 5000, owned = null } = {}) {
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
export const hostBoxes = (page, id) => inPage(page, (id) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  const box = (el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.dataset.copy ? `[${el.dataset.copy}]` : ''} ${Math.round(r.x + scrollX)},${Math.round(r.y + scrollY)} ${Math.round(r.width)}x${Math.round(r.height)}`; };
  const host = [...document.querySelectorAll('#host-head, #host-head *, #host-spacer, #host-foot, #host-foot *, [data-copy]')].filter((e) => e !== sec);
  const pos = (e) => (sec.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING ? 'before' : 'after');
  return { before: host.filter((e) => pos(e) === 'before').map(box), after: host.filter((e) => pos(e) === 'after').map(box) };
}, id);

export const insideLayout = (page, id) => inPage(page, (id) => {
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
export const layoutDiff = (a, b) => Object.keys(a).filter((k) => k in b && a[k] !== b[k]).slice(0, 3).map((k) => `${k.replace(/#\d+$/, '')} at ${a[k]}\n    became ${b[k]}`).join('\n  ');

export const diff = (a, b) => [...a.map((x, i) => (x === b[i] ? null : `${x}\n    became ${b[i] ?? '(gone)'}`)), ...b.slice(a.length).map((x) => `(new) ${x}`)].filter(Boolean).slice(0, 3).join('\n  ');
export const RETRY = new Set(['press', 'click', 'change', 'hover', 'focus']);
export const FOCUSABLE = 'a[href], button:not([disabled]), input:not([type=hidden]), textarea, select, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The element a person acts on: the glue's target, else a choice not yet chosen (a person picks another tab,
 * option or radio; the chosen one does nothing), else the focusable elements of the copy that show, in order.
 * `nth` picks the next candidate when the first does nothing on its own (the first row's "move up").
 */
export const CHOICE = '[role="tab"][aria-selected="false"], [role="option"][aria-selected="false"], [role="radio"][aria-checked="false"], input[type="radio"]:not(:checked)';
export const targetOf = (page, c, sel, nth = 0) => inPage(page, ({ id, sel, FOCUSABLE, CHOICE, nth }) => {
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
export function driveOf(c) {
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

export const CONTROL = /<(?:a\s[^>]*href|button|input|select|textarea|summary)\b|\btabindex="0"|contenteditable/;

/** Tab from #before until focus is on `sel` (or anywhere inside the copy when sel is null). */
export async function tabInto(page, id, sel = null) {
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
export async function drive(page, c, d, { wait = true, run } = {}) {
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
export const namedAtRest = (page) => inPage(page, () => [...document.querySelectorAll('body, body *')]
  .filter((e) => getComputedStyle(e).viewTransitionName !== 'none')
  .map((e) => `${e.tagName.toLowerCase()}.${e.getAttribute('class') ?? ''} (${getComputedStyle(e).viewTransitionName})`));

/** Screen-reader-only text that shows on screen: an element whose class says visually hidden but is not. */
export const visibleSrText = (page, id) => inPage(page, (id) => [...document.querySelectorAll(`[data-copy="${id}"] [class*="visually-hidden"], [data-copy="${id}"] [class*="sr-only"]`)]
  .filter((e) => !window.__copy.visuallyHidden(e))
  .map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}.${e.getAttribute('class')} shows as ${Math.round(r.width)}x${Math.round(r.height)} px`; }), id);

/** A small option as a source would hold it: use.css and use.js (with its markup sketch). */
export function planted(id, { css = '', js, kind = 'cards', trigger = ['press'], layout = 'stable', touch = 'Nothing changes for touch.', spec = {} }) {
  return copyOf({ id, kind, name: id, sees: 'A planted option.', trigger, layout, touch, reducedMotion: 'Shown at once.', spec: { durationMs: 140, easing: 'ease-out', travelPx: 4, scale: null, properties: ['transform'], ...spec }, use: { css, js } });
}
export const lines = (...l) => l.join('\n');
