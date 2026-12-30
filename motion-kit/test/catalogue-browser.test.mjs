// The built catalogue.html in Chromium: every demo is held to the floor, one option per page
// (catalogue.html?only=<id>), four options at a time, each option's own tests one after another.
//  - Reduced motion: 50 ms after its trigger the demo is at its end state and nothing is running, under
//    prefers-reduced-motion and again under html[data-motion="reduce"] with no reduced-motion preference.
//  - Keyboard (on a desktop and on a touch screen with a keyboard): Tab from the option's heading lands
//    inside its demo with :focus-visible; a hover option shows its twin (the demo looks different from
//    rest, outlines aside).
//  - It moves: at normal motion, the demo looks different from rest at some point after it is driven (a
//    navigation demo moves on the old page, or runs its own named View Transition on the next). A demo that
//    does nothing fails.
//  - Touch: a hover option looks the same with and without the :hover a tap leaves behind on a phone,
//    and is back at rest after a tap elsewhere.
//  - Layout: the boxes of every element outside the demo's container (the page header and footer included)
//    are the same before and after it plays; for a layout: stable option the layout boxes (transforms aside)
//    of every element inside it are too.
//  - Page to page: a typed page change's link to catalogue-next.html?option=<id> runs a cross-document View
//    Transition with the option's types at pageswap and at pagereveal, :active-view-transition-type matches
//    them when it is ready, the option's own named groups animate (never only root, never another option's
//    names), within spec.durationMs (root keeps the browser's 250 ms and is left out). Under either reduce
//    switch no transition runs and the next page is at its end state at once.
//  - Tabs: every demo with role="tablist" works from the keyboard (one tab in the Tab order, arrows, Home,
//    End, wrap, inert panels), under normal motion and under both reduce switches.
// Stories motion-option-catalogue and motion-catalogue-release; the behaviour is in
// catalogue/specs/motion-option-catalogue.feature and catalogue/specs/motion-catalogue-release.feature.
// CATALOGUE_SOURCE=<dir> runs it on another source directory (default: catalogue/).
// CATALOGUE_ONLY=<id,id> runs the per-option tests for those options only (planted-fault runs).
// CATALOGUE_CONCURRENCY=<n> options at a time (default 4). CPU_THROTTLE=<n> and ANIM_SLOW=<n> emulate a busy
// host (Chromium CPU throttling; every animation n times slower): the waits are on state, so they hold.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { chromium } from 'playwright';
import { SOURCE_DIR } from '../catalogue/validate.mjs';
import { build } from '../catalogue/build.mjs';

const OUT = mkdtempSync(join(tmpdir(), 'motion-catalogue-page-'));
const { errors, catalogue } = await build({ out: OUT, source: process.env.CATALOGUE_SOURCE || SOURCE_DIR, version: '0.0.0-test' });
assert.deepEqual(errors, [], 'the catalogue builds');
const OPTIONS = catalogue.options;
const PICKED = process.env.CATALOGUE_ONLY ? process.env.CATALOGUE_ONLY.split(',') : null;
const PAGE = readFileSync(join(OUT, 'catalogue.html'), 'utf8');
/** The built card of an option (its demo markup included). */
const cardOf = (o) => {
  const at = PAGE.indexOf(`id="opt-${o.id}"`);
  return PAGE.slice(at, PAGE.indexOf('</article>', at));
};

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server;
let base;
let browser;
before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(OUT, path));
    if (!file.startsWith(OUT + sep)) return res.writeHead(403).end();
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((ok) => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
  rmSync(OUT, { recursive: true, force: true });
});

const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);
const DESKTOP = { viewport: { width: 1280, height: 900 } };
const TOUCH = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const REDUCE = { ...DESKTOP, reducedMotion: 'reduce' };
const NO_PREF = { ...DESKTOP, reducedMotion: 'no-preference' };
const THROTTLE = Number(process.env.CPU_THROTTLE) || 0;
const SLOW = Number(process.env.ANIM_SLOW) || 0;

/** html[data-motion="reduce"] on every page of the context, from the start, as a site that remembers the setting. */
const MOTION_ATTR = () => {
  if (window !== window.top) return;
  const set = () => document.documentElement && (document.documentElement.dataset.motion = 'reduce');
  if (!set()) new MutationObserver((_, mo) => set() && mo.disconnect()).observe(document, { childList: true });
};

/**
 * What a cross-document View Transition did, kept in sessionStorage (it outlives the page):
 * cat-swap: the old page's transition types once every pageswap listener has run (read at pagehide), and the
 *   view-transition-names a script put on the option's own elements; cat-reveal: the new page's types, which
 *   of them match :active-view-transition-type when it is ready, and every ::view-transition animation then.
 */
const NAV_RECORDER = () => {
  if (window !== window.top || location.protocol !== 'http:') return; // the page itself, not a demo's frame
  const put = (k, v) => sessionStorage.setItem(k, JSON.stringify(v));
  let swap = null;
  addEventListener('pageswap', (e) => { swap = e.viewTransition; });
  addEventListener('pagehide', () => {
    const own = [...document.querySelectorAll('[data-cat-stage] *, footer ~ *, footer ~ * *')];
    put('cat-swap', { vt: !!swap, types: swap ? [...swap.types] : [], names: own.map((el) => el.style?.viewTransitionName).filter(Boolean) });
  });
  addEventListener('pagereveal', (e) => {
    const vt = e.viewTransition;
    if (!vt) return put('cat-reveal', { vt: false, types: [], active: [], anims: [] });
    const anims = () => document.getAnimations().filter((a) => a.effect?.pseudoElement?.startsWith('::view-transition'))
      .map((a) => ({ pe: a.effect.pseudoElement, ms: Number(a.effect.getComputedTiming().endTime) || 0 }));
    vt.ready.then(() => {
      const types = [...vt.types];
      const active = types.filter((t) => { try { return document.documentElement.matches(`:active-view-transition-type(${t})`); } catch { return false; } });
      put('cat-reveal', { vt: true, types, active, anims: anims() });
    }, () => put('cat-reveal', { vt: true, skipped: true, types: [...vt.types], active: [], anims: [] }));
  });
};

async function newPage(ctx) {
  const page = await ctx.newPage();
  if (THROTTLE > 1 || SLOW > 1) {
    const cdp = await ctx.newCDPSession(page);
    if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    if (SLOW > 1) await cdp.send('Animation.enable').then(() => cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW }));
  }
  return page;
}

/**
 * A fresh context on catalogue.html, or on catalogue.html?only=<only> (which must hold that one stage: an
 * unknown id fails here). `attr` sets html[data-motion="reduce"] on every page.
 */
async function open(ctxOptions, { only = null, attr = false, path = 'catalogue.html' } = {}) {
  const ctx = await browser.newContext(ctxOptions);
  if (attr) await ctx.addInitScript(MOTION_ATTR);
  await ctx.addInitScript(NAV_RECORDER);
  const page = await newPage(ctx);
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(`${base}${path}${only !== null ? `?only=${encodeURIComponent(only)}` : ''}`);
  if (path === 'catalogue.html') await page.waitForFunction(() => window.catalogue?.ready);
  if (only !== null) {
    const f = await inPage(page, () => ({ only: document.documentElement.dataset.catOnly, stages: [...document.querySelectorAll('[data-cat-stage]')].map((s) => s.dataset.catStage) }));
    if (f.only !== only || f.stages.length !== 1 || f.stages[0] !== only) {
      await ctx.close();
      throw new Error(`catalogue.html?only=${only} holds ${JSON.stringify(f.stages)} (data-cat-only=${f.only}): not this option's page`);
    }
  }
  return { page, errs, close: () => ctx.close() };
}

/** The demo's look: every element in its container (and anything the option adds to the end of <body>), its text included. */
function look(page, demo, { outline = false } = {}) {
  return inPage(page, ({ demo, outline }) => {
    const stage = document.getElementById(demo);
    const at = stage.getBoundingClientRect();
    const owned = [...document.querySelectorAll('footer ~ *')].filter((e) => e.tagName !== 'SCRIPT');
    const els = [stage, ...stage.querySelectorAll('*'), ...owned.flatMap((e) => [e, ...e.querySelectorAll('*')])];
    const props = ['transform', 'translate', 'scale', 'opacity', 'visibility', 'display', 'color', 'backgroundColor', 'backgroundSize', 'boxShadow', 'clipPath', 'objectPosition', 'filter', 'borderTopColor', ...(outline ? ['outlineStyle', 'outlineColor'] : [])];
    const pick = (s) => props.map((p) => s[p]).join('|');
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      const o = stage.contains(el) ? at : { x: 0, y: 0 };
      return [el.tagName, el.getAttribute('class') ?? '', Math.round(r.x - o.x), Math.round(r.y - o.y), Math.round(r.width), Math.round(r.height),
        pick(getComputedStyle(el)), pick(getComputedStyle(el, '::before')), pick(getComputedStyle(el, '::after')),
        Math.round(el.scrollLeft), Math.round(el.scrollTop), el.open ?? '', el.childElementCount ? '' : el.textContent.trim().slice(0, 60)].join(';');
    });
  }, { demo, outline });
}
const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);

/** Wait until the demo stops changing and nothing runs (or `max` ms), and return its look. */
async function settle(page, demo, max = 7000) {
  const t0 = Date.now();
  let prev = '';
  let last;
  while (Date.now() - t0 < max) {
    last = await look(page, demo);
    const key = JSON.stringify(last);
    if (key === prev && (await running(page)) === 0) return last;
    prev = key;
    await page.waitForTimeout(150);
  }
  return last;
}

/** Wait (up to `max` ms) until the demo's look is not `rest`; true if it changed. */
async function changesFrom(page, demo, rest, max = 3000) {
  const key = JSON.stringify(rest);
  for (const t0 = Date.now(); Date.now() - t0 < max; await page.waitForTimeout(30)) if (JSON.stringify(await look(page, demo)) !== key) return true;
  return false;
}

/**
 * Layout boxes (offsets and sizes, so transforms aside) of every element inside the demo's container,
 * relative to it. A layout: stable option may transform, fade and recolour, never reflow.
 */
const insideLayout = (page, demo) => inPage(page, (demo) => {
  const stage = document.getElementById(demo);
  const at = (el) => {
    let x = 0;
    let y = 0;
    let e = el;
    while (e && e !== stage) {
      x += e.offsetLeft;
      y += e.offsetTop;
      e = e.offsetParent;
      // offsetLeft/Top start inside the parent's border; a card that transforms on hover becomes its
      // children's offsetParent, so add that border or the children seem to move by it.
      if (e && e !== stage) { x += e.clientLeft; y += e.clientTop; }
    }
    return e === stage ? `${x},${y}` : 'fixed';
  };
  return [...stage.querySelectorAll('*')].filter((el) => el instanceof HTMLElement)
    .map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} at ${at(el)} ${el.offsetWidth}x${el.offsetHeight}`);
}, demo);

/** Boxes, in page coordinates, of every element outside the demo's container (and outside the end of <body>). */
const outsideBoxes = (page, demo) => inPage(page, (demo) => {
  const stage = document.getElementById(demo);
  const owned = [...document.querySelectorAll('footer ~ *')];
  return [...document.body.querySelectorAll('*')]
    .filter((el) => !stage.contains(el) && !owned.some((o) => o.contains(el)) && el.tagName !== 'SCRIPT')
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { el: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${el.getAttribute('class') ?? ''}`, x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height };
    });
}, demo);

const target = (o) => `#${o.demo} [data-cat-target]`;
const hasTarget = (page, o) => inPage(page, (sel) => !!document.querySelector(sel), target(o));
async function targetOf(page, o) {
  if (await hasTarget(page, o)) return target(o);
  return `#${o.demo} :is(a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]))`;
}

async function toView(page, o) {
  await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
}

const record = (page, key) => page.waitForFunction((k) => sessionStorage.getItem(k), key).then((h) => h.jsonValue()).then(JSON.parse);

/**
 * Follow a link (or go back) and return what the transition did: { swap, reveal }. Watches the old page first:
 * cat-old-changed is set when anything in the demo, or what the option added to the end of <body>, changes
 * before the page goes.
 */
async function follow(page, go, demo = null) {
  await inPage(page, async (demo) => {
    for (const k of ['cat-swap', 'cat-reveal', 'cat-old-changed']) sessionStorage.removeItem(k);
    // The old page has painted its last change (a scroll into view) before it is left.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (!demo) return;
    const mo = new MutationObserver(() => sessionStorage.setItem('cat-old-changed', 'true'));
    for (const el of [document.getElementById(demo), ...document.querySelectorAll('footer ~ *')]) mo.observe(el, { attributes: true, childList: true, subtree: true, characterData: true });
  }, demo);
  await go();
  const reveal = await record(page, 'cat-reveal');
  const swap = await record(page, 'cat-swap');
  return { swap, reveal, oldChanged: (await inPage(page, () => sessionStorage.getItem('cat-old-changed'))) === 'true' };
}

/** The view-transition-names an option's own CSS sets. */
const ownNames = (o) => [...new Set([...(o.use.css ?? '').matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1]))].filter((n) => n !== 'none');
/** Animations of the ::view-transition pseudo-elements for these names (root and other options' names left out). */
const ownAnims = (anims, names) => anims.filter((a) => names.some((n) => a.pe.endsWith(`(${n})`)));

/**
 * Bring the demo to its end state the way a person would. Returns a function that lets go (for a press); for a
 * navigation it returns what the navigation did.
 * With `wait: false` a Play is started and not waited for, so the motion can be watched as it runs.
 */
async function drive(page, o, { wait = true } = {}) {
  const sel = await targetOf(page, o);
  if (await inPage(page, (id) => window.catalogue.hasPlay(id), o.id)) {
    if (wait) await inPage(page, (id) => window.catalogue.play(id), o.id);
    else await inPage(page, (id) => void window.catalogue.play(id), o.id);
    return async () => {};
  }
  if (o.trigger.includes('navigate')) {
    const nav = await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html/), page.click(sel)]), o.demo);
    await page.goBack();
    await page.waitForFunction(() => window.catalogue?.ready);
    await toView(page, o);
    return Object.assign(async () => nav, { nav });
  }
  if (o.trigger.includes('hover')) {
    await page.hover(sel);
    return async () => {};
  }
  if (o.trigger.includes('press')) {
    await page.hover(sel);
    await page.mouse.down();
    return async () => page.mouse.up();
  }
  await page.focus(sel);
  return async () => {};
}

const diff = (a, b) => a.map((x, i) => (x === b[i] ? null : `${x}\n  became ${b[i]}`)).filter(Boolean).slice(0, 3).join('\n');

/** A page change that types its View Transition (its CSS is scoped by :active-view-transition-type). */
const typed = (o) => o.kind === 'page-changes' && o.trigger.includes('navigate') && /:active-view-transition-type\(/.test(o.use.css ?? '');
/** Its types going forward and going back: its own type, and <type>-forward|back when its CSS turns round on -back. */
function typesOf(o) {
  const all = [...new Set([...o.use.css.matchAll(/:active-view-transition-type\(([\w-]+)\)/g)].map((m) => m[1]))];
  const main = all.reduce((a, b) => (b.length < a.length ? b : a));
  const turns = all.includes(`${main}-back`);
  return { forward: [main, ...(turns ? [`${main}-forward`] : [])].sort(), back: [main, ...(turns ? [`${main}-back`] : [])].sort() };
}
const nextLink = (o) => `#${o.demo} a[href="catalogue-next.html?option=${o.id}"]`;

/** Every element of the next page's main is shown (not hidden, not see-through) and nothing runs. */
const nextAtEnd = (page) => inPage(page, () => {
  const main = document.querySelector('main');
  const off = [main, ...main.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el);
    return s.display === 'none' || s.visibility !== 'visible' || Number(s.opacity) < 1 || (s.clipPath !== 'none' && el === main);
  }).map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`);
  return { off, running: document.getAnimations().filter((a) => a.playState === 'running').length };
});

/** The tabs of a demo, and where focus is. */
const tabState = (page, demo) => inPage(page, (demo) => {
  const stage = document.getElementById(demo);
  const tabs = [...stage.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const a = document.activeElement;
  return {
    n: tabs.length,
    selected: tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'),
    selectedCount: tabs.filter((t) => t.getAttribute('aria-selected') === 'true').length,
    focused: tabs.indexOf(a),
    focusVisible: a.matches(':focus-visible'),
    inTabOrder: tabs.filter((t) => t.tabIndex >= 0).length,
    live: panels.map((p) => !!p && !p.inert && !p.closest('[inert]')),
    inPanel: panels.findIndex((p) => p?.contains(a)),
    active: a === document.body ? 'body' : `${a.tagName.toLowerCase()}#${a.id}${stage.contains(a) ? '' : ' (outside the demo)'}`,
  };
}, demo);

describe('catalogue.html', () => {
  test('loads with no errors, a demo per option, and no sideways overflow on a phone', async () => {
    for (const opts of [DESKTOP, TOUCH]) {
      const { page, errs, close } = await open(opts);
      const info = await inPage(page, () => ({
        stages: document.querySelectorAll('[data-cat-stage]').length,
        broken: [...document.querySelectorAll('[data-cat-error]')].map((s) => s.dataset.catStage),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
        unnamed: [...document.querySelectorAll('button, a[href]')]
          .filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || [...e.querySelectorAll('img[alt]')].some((i) => i.alt.trim())))
          .map((e) => e.outerHTML.slice(0, 80)),
      }));
      assert.equal(info.stages, OPTIONS.length);
      assert.deepEqual(info.broken, []);
      assert.equal(info.overflow, 0);
      assert.equal(new Set(info.ids).size, info.ids.length, 'ids are unique');
      assert.deepEqual(info.unnamed, [], 'every control has a name');
      assert.deepEqual(errs, []);
      await close();
    }
  });

  test('each card labels its budget fit with the rules it trips', () => {
    for (const o of OPTIONS) {
      const card = cardOf(o);
      if (o.budget.fits) assert.match(card, /Fits the budget\./, o.id);
      else for (const t of o.budget.trips) assert.ok(card.includes(`(rule ${t})`), `${o.id} names ${t}`);
    }
  });

  test('?only=<id> keeps that one card, and every demo\'s head() hook still ran', async () => {
    const id = OPTIONS.some((o) => o.id === 'kit-thread-edge') ? 'kit-thread-edge' : OPTIONS[0].id;
    // A head() hook that listens for page changes adds pageswap/pagereveal listeners: count them on both pages.
    const COUNT = () => {
      window.__listeners = 0;
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (type, ...rest) {
        if (this === window && (type === 'pageswap' || type === 'pagereveal')) window.__listeners += 1;
        return add.call(this, type, ...rest);
      };
    };
    const count = async (only) => {
      const ctx = await browser.newContext(DESKTOP);
      await ctx.addInitScript(COUNT);
      const page = await newPage(ctx);
      await page.goto(`${base}catalogue.html${only ? `?only=${only}` : ''}`);
      await page.waitForFunction(() => window.catalogue?.ready);
      const r = await inPage(page, () => ({ listeners: window.__listeners, stages: [...document.querySelectorAll('[data-cat-stage]')].map((s) => s.dataset.catStage), only: document.documentElement.dataset.catOnly, header: !!document.querySelector('header h1'), footer: !!document.querySelector('footer') }));
      await ctx.close();
      return r;
    };
    const [all, one] = [await count(null), await count(id)];
    assert.deepEqual(one.stages, [id], 'one demo stage, for that option');
    assert.equal(one.only, id);
    assert.ok(one.header && one.footer, 'the page header and footer stay (the layout check measures them)');
    assert.ok(all.listeners > 0, 'the head() hooks listen for page changes');
    assert.equal(one.listeners, all.listeners, 'every head() hook ran on the filtered page too');
  });

  test('?only=<unknown id> shows no card, marks itself missing, and the floor fails for it', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await newPage(ctx);
    await page.goto(`${base}catalogue.html?only=no-such-option`);
    await page.waitForFunction(() => window.catalogue?.ready);
    const r = await inPage(page, () => ({ stages: document.querySelectorAll('[data-cat-stage]').length, only: document.documentElement.dataset.catOnly }));
    await ctx.close();
    assert.deepEqual(r, { stages: 0, only: 'missing' });
    await assert.rejects(open(DESKTOP, { only: 'no-such-option' }), /no-such-option.*not this option's page/);
  });

  test('catalogue-next.html with no ?option, or an unknown one, is the plain page: no option class and no types', async () => {
    for (const q of ['', '?option=no-such-option', '?option=kit-thread-edge']) {
      const { page, errs, close } = await open(DESKTOP, { path: `catalogue-next.html${q}` });
      const r = await inPage(page, () => ({ option: document.documentElement.dataset.catOption ?? null, marked: [...document.querySelectorAll('[class*="pgc-"]')].map((e) => e.className) }));
      if (q !== '?option=kit-thread-edge') assert.equal(r.option, null, `${q}: no data-cat-option`);
      assert.deepEqual(r.marked, [], `${q || 'no ?option'}: no page-change class on the page`);
      assert.deepEqual(errs, []);
      await close();
    }
    // A navigation to the plain page adds no type.
    const { page, errs, close } = await open(DESKTOP, { only: OPTIONS[0].id });
    const { swap, reveal } = await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html$/), inPage(page, () => { location.href = 'catalogue-next.html'; })]));
    assert.deepEqual([swap.types, reveal.types], [[], []], 'no types on the way to the plain page');
    assert.deepEqual(errs, []);
    await close();
  });

  const crossfade = OPTIONS.find((o) => o.id === 'h-pages-crossfade');
  if (crossfade && typed(crossfade)) {
    test('on the whole page, another option\'s morph rides along, and only the option\'s own names count as its motion', async () => {
      const { page, errs, close } = await open(DESKTOP);
      await toView(page, crossfade);
      const { reveal } = await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html/), page.click(nextLink(crossfade))]));
      const names = [...new Set(reveal.anims.map((a) => a.pe.replace(/^.*\(/, '').replace(')', '')))];
      assert.ok(names.includes('mk-title'), `the title morph names the next page's heading too (cross-talk), names ${JSON.stringify(names)}`);
      const own = ownAnims(reveal.anims, ownNames(crossfade));
      assert.ok(own.length > 0 && own.every((a) => !/mk-title|root/.test(a.pe)), 'its own group animates, counted without mk-title or root');
      assert.deepEqual(errs, []);
      await close();
    });
  }
});

const PER_OPTION = PICKED ? OPTIONS.filter((o) => PICKED.includes(o.id)) : OPTIONS;
describe('options', { concurrency: Number(process.env.CATALOGUE_CONCURRENCY) || 4 }, () => {
  for (const o of PER_OPTION) {
    describe(`${o.id} (${o.kind})`, { concurrency: 1 }, () => {
      test('under reduced motion, and under html[data-motion="reduce"] with no preference, it shows its end state at once (50 ms), with nothing running', async () => {
        // The two switches run side by side, each in its own context: the 1000 ms watch overlaps.
        const one = async (how, ctxOptions, attr) => {
          const { page, errs, close } = await open(ctxOptions, { only: o.id, attr });
          try {
            await toView(page, o);
            await settle(page, o.demo);
            const release = await drive(page, o);
            await page.waitForTimeout(50);
            const [now, busy] = [await look(page, o.demo), await running(page)];
            await page.waitForTimeout(1000);
            const later = await look(page, o.demo);
            await release();
            assert.equal(busy, 0, `${how}: nothing is running 50 ms after the trigger`);
            if (release.nav) assert.deepEqual(release.nav.reveal.anims, [], `${how}: no View Transition runs on the next page`);
            assert.deepEqual(now, later, `${how}: it was already at its end state:\n${diff(now, later)}`);
            assert.deepEqual(errs, [], how);
          } finally {
            await close();
          }
        };
        const results = await Promise.allSettled([one('prefers-reduced-motion', REDUCE, false), one('html[data-motion="reduce"]', NO_PREF, true)]);
        const failed = results.filter((r) => r.status === 'rejected').map((r) => r.reason);
        if (failed.length) throw failed.length === 1 ? failed[0] : new assert.AssertionError({ message: failed.map((e) => e.message).join('\n---\n') });
      });

      for (const [setup, opts] of [['desktop', DESKTOP], ['touch screen', TOUCH]]) {
        test(`${setup}: Tab from its heading lands inside the demo with :focus-visible${o.trigger.includes('hover') ? ', and the focus twin shows' : ''}`, async () => {
          const { page, errs, close } = await open(opts, { only: o.id });
          await toView(page, o);
          const rest = await settle(page, o.demo);
          await page.focus(`#h-${o.id}`);
          await page.keyboard.press('Tab');
          const where = await inPage(page, (demo) => {
            const a = document.activeElement;
            return { inside: document.getElementById(demo).contains(a), visible: a.matches(':focus-visible'), what: a.outerHTML.slice(0, 80) };
          }, o.demo);
          assert.ok(where.inside, `focus went to ${where.what}`);
          assert.ok(where.visible, `${where.what} matches :focus-visible`);
          if (o.trigger.includes('hover')) {
            // The twin may start a frame or two after focus: wait for the look to leave rest, then for it to settle.
            await changesFrom(page, o.demo, rest);
            const twin = await settle(page, o.demo);
            assert.notDeepEqual(twin, rest, 'keyboard focus shows the hover\'s twin (outlines aside)');
          }
          assert.deepEqual(errs, []);
          await close();
        });
      }

      test('at normal motion, driving it changes the demo (a demo that does nothing fails)', async () => {
        const { page, errs, close } = await open(DESKTOP, { only: o.id });
        await toView(page, o);
        const rest = await settle(page, o.demo);
        const release = await drive(page, o, { wait: false });
        const { nav } = release;
        if (nav) {
          // A navigation moves on the old page (a loading line), or runs its own named groups on the next one;
          // root's crossfade and another option's names do not count.
          const own = ownAnims(nav.reveal.anims, [...ownNames(o), ...nav.swap.names]);
          assert.ok(nav.oldChanged || own.length > 0, `the navigation moves nothing of its own (next page ran ${JSON.stringify(nav.reveal.anims.map((a) => a.pe))})`);
        } else {
          // Sample while it plays and once it settles: one that ends where it began (a text that decodes
          // back to itself) still differs from rest on the way.
          let changed = await changesFrom(page, o.demo, rest);
          if (!changed) changed = JSON.stringify(await settle(page, o.demo)) !== JSON.stringify(rest);
          await release();
          assert.ok(changed, 'the demo looked the same as at rest all the way through: it does nothing');
        }
        assert.deepEqual(errs, []);
        await close();
      });

      if (o.trigger.includes('hover')) {
        test('under touch emulation, a tap leaves no stuck hover, and a tap elsewhere is back at rest', async () => {
          const { page, errs, close } = await open(TOUCH, { only: o.id });
          assert.equal(await inPage(page, () => matchMedia('(hover: hover)').matches), false, 'touch emulation has no hover');
          await toView(page, o);
          const rest = await settle(page, o.demo);
          const sel = await targetOf(page, o);
          await page.tap(sel);
          // A phone leaves :hover on what was tapped; emulation does not, so put it there with the mouse.
          await page.hover(sel);
          assert.ok(await inPage(page, (s) => document.querySelector(s).matches(':hover'), sel), 'the tapped element is in :hover');
          const leftover = await settle(page, o.demo);
          await page.mouse.move(1, 1);
          const noHover = await settle(page, o.demo);
          assert.deepEqual(leftover, noHover, `a tap leaves no hover look behind:\n${diff(noHover, leftover)}`);
          await page.tap(`#h-${o.id}`);
          const after = await settle(page, o.demo);
          assert.deepEqual(after, rest, `back at rest after a tap elsewhere:\n${diff(rest, after)}`);
          assert.deepEqual(errs, []);
          await close();
        });
      }

      test(`the boxes outside its container${o.layout === 'stable' ? ', and the layout inside it,' : ''} are the same before and after it plays`, async () => {
        const { page, errs, close } = await open(DESKTOP, { only: o.id });
        await toView(page, o);
        await settle(page, o.demo);
        const before = await outsideBoxes(page, o.demo);
        const inBefore = await insideLayout(page, o.demo);
        const release = await drive(page, o);
        await settle(page, o.demo);
        const after = await outsideBoxes(page, o.demo);
        const inAfter = await insideLayout(page, o.demo);
        await release();
        assert.equal(after.length, before.length, 'no element was added or removed outside the demo');
        const moved = before.filter((b, i) => ['x', 'y', 'w', 'h'].some((k) => Math.abs(b[k] - after[i][k]) > 0.5)).map((b) => `${b.el} ${JSON.stringify(b)} -> ${JSON.stringify(after[before.indexOf(b)])}`);
        assert.deepEqual(moved.slice(0, 5), [], 'nothing outside the demo moved');
        if (o.layout === 'stable') assert.deepEqual(inAfter, inBefore, `layout: stable, yet the layout inside the demo changed:\n${diff(inBefore, inAfter)}`);
        assert.deepEqual(errs, []);
        await close();
      });

      if (typed(o)) {
        test('page to page: its link to catalogue-next.html runs its typed View Transition there and back, its own groups within spec.durationMs', async () => {
          const { page, errs, close } = await open(DESKTOP, { only: o.id });
          await toView(page, o);
          assert.equal(await inPage(page, (s) => !!document.querySelector(s), nextLink(o)), true, `the demo links to catalogue-next.html?option=${o.id}`);
          const names = ownNames(o);
          assert.ok(names.length > 0, 'its CSS names its own groups');
          const want = typesOf(o);
          const check = ({ swap, reveal }, types, way) => {
            const lost = (got) => types.filter((t) => !got.includes(t));
            assert.ok(swap.vt && reveal.vt && !reveal.skipped, `${way}: a View Transition ran (pageswap ${JSON.stringify(swap)}, pagereveal ${JSON.stringify(reveal)})`);
            assert.deepEqual([...swap.types].sort(), types, `${way}: the types at pageswap; missing ${JSON.stringify(lost(swap.types))}`);
            assert.deepEqual([...reveal.types].sort(), types, `${way}: the types at pagereveal; missing ${JSON.stringify(lost(reveal.types))}`);
            assert.deepEqual([...reveal.active].sort(), types, `${way}: :active-view-transition-type matches each type when it is ready; not ${JSON.stringify(lost(reveal.active))}`);
            const own = ownAnims(reveal.anims, names);
            assert.ok(own.length > 0, `${way}: its own groups ${JSON.stringify(names)} animate, not only root (ran ${JSON.stringify([...new Set(reveal.anims.map((a) => a.pe))])})`);
            const longest = Math.max(...own.map((a) => a.ms));
            assert.ok(longest <= o.spec.durationMs + 1, `${way}: its longest own animation ${Math.round(longest)} ms is within spec.durationMs ${o.spec.durationMs} (root left out)`);
          };
          check(await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html\?option=/), page.click(nextLink(o))])), want.forward, 'there');
          check(await follow(page, () => page.goBack()), want.back, 'back');
          await page.waitForFunction(() => window.catalogue?.ready);
          assert.deepEqual(errs, []);
          await close();
        });

        for (const [how, ctxOptions, attr] of [['prefers-reduced-motion', REDUCE, false], ['html[data-motion="reduce"]', NO_PREF, true]]) {
          test(`page to page under ${how}: no View Transition runs and the next page is at its end state at once`, async () => {
            const { page, errs, close } = await open(ctxOptions, { only: o.id, attr });
            await toView(page, o);
            const { reveal } = await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html\?option=/, { waitUntil: 'load' }), page.click(nextLink(o))]));
            const end = await nextAtEnd(page);
            assert.ok(!reveal.vt || reveal.skipped, 'no View Transition runs');
            assert.deepEqual(reveal.anims, [], 'nothing animates on the next page');
            assert.equal(end.running, 0, 'nothing is running on the next page');
            assert.deepEqual(end.off, [], 'the next page is shown at once');
            assert.deepEqual(errs, []);
            await close();
          });
        }
      }

      if (/role="tablist"/.test(cardOf(o))) {
        for (const [how, ctxOptions, attr] of [['normal motion', NO_PREF, false], ['prefers-reduced-motion', REDUCE, false], ['html[data-motion="reduce"]', NO_PREF, true]]) {
          test(`tabs from the keyboard, ${how}: one tab in the Tab order, arrows, Home and End select and wrap, inert panels`, async () => {
            const { page, errs, close } = await open(ctxOptions, { only: o.id, attr });
            await toView(page, o);
            await settle(page, o.demo);
            await page.focus(`#h-${o.id}`);
            await page.keyboard.press('Tab');
            let s = await tabState(page, o.demo);
            const p = [];
            if (s.n < 2) p.push(`only ${s.n} tab`);
            if (s.selected < 0 || s.focused !== s.selected) p.push(`Tab from the heading went to ${s.active}, not the selected tab`);
            if (!s.focusVisible) p.push('the focused tab does not match :focus-visible');
            if (s.inTabOrder !== 1) p.push(`${s.inTabOrder} tabs are in the Tab order`);
            if (s.live.filter(Boolean).length !== 1 || !s.live[s.selected]) p.push(`at rest the panels not inert are ${JSON.stringify(s.live)}`);
            const n = s.n;
            const from = Math.max(0, s.selected);
            const steps = [['ArrowRight', (from + 1) % n], ['ArrowRight', (from + 2) % n], ['ArrowLeft', (from + 1) % n], ['End', n - 1], ['Home', 0], ['ArrowLeft', n - 1], ['ArrowRight', 0]];
            for (const [key, want] of steps) {
              await page.keyboard.press(key);
              await settle(page, o.demo);
              s = await tabState(page, o.demo);
              if (s.selected !== want || s.focused !== want || s.selectedCount !== 1) p.push(`${key}: selected ${s.selected}, focused ${s.focused}, want ${want}`);
              if (s.live.filter(Boolean).length !== 1 || !s.live[want]) p.push(`${key}: the panels not inert are ${JSON.stringify(s.live)}`);
              if (s.inTabOrder !== 1) p.push(`${key}: ${s.inTabOrder} tabs in the Tab order`);
            }
            await page.keyboard.press('Tab');
            s = await tabState(page, o.demo);
            if (s.inPanel !== s.selected) p.push(`Tab from the selected tab went to ${s.active}, not into its panel`);
            for (let i = 0; i < 4; i++) {
              await page.keyboard.press('Tab');
              s = await tabState(page, o.demo);
              if (s.inPanel >= 0 && s.inPanel !== s.selected) p.push(`Tab reached the panel of tab ${s.inPanel}, which should be inert`);
            }
            assert.deepEqual(p, [], `${o.id} (${how}):\n${p.join('\n')}`);
            assert.deepEqual(errs, []);
            await close();
          });
        }
      }
    });
  }
});
