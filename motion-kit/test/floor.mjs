// The browser floor's harness and checks, shared by test/catalogue-browser.test.mjs (every option of the catalogue)
// and test/catalogue-planted.test.mjs (the planted sources under test/fixtures/, which each check must fail).
// buildFloor(source) builds a source directory into a scratch folder; startFloor(out) serves it and opens Chromium;
// the helpers below drive one option on catalogue.html?only=<id>. The checks (reducedEndState, typedThereAndBack,
// typedReduced, tabsFromKeyboard) throw an AssertionError that names the option when it fails them.
// Stories motion-option-catalogue and motion-catalogue-release; the behaviour is in
// catalogue/specs/motion-option-catalogue.feature and catalogue/specs/motion-catalogue-release.feature.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { chromium } from 'playwright';
import { build } from '../catalogue/build.mjs';

/**
 * Build `source` into a new scratch folder. Returns { out, catalogue, options, page (catalogue.html's text), cardOf }.
 * The build must have no errors.
 *
 * The folder is made in os.tmpdir(): $TMPDIR when it is set, else /tmp. It holds a whole catalogue build (a few MB,
 * one per test file that builds) and stopFloor() removes it; a run that is killed leaves it behind. Set TMPDIR to
 * a scratch folder of your own (TMPDIR=<scratch dir> npm test) on a host where /tmp is small, shared with other
 * jobs, or must stay clean, so the builds and anything left over land there. The other catalogue tests that build
 * (catalogue.test.mjs, catalogue-new-a2.test.mjs) use os.tmpdir() the same way.
 */
export async function buildFloor(source) {
  const out = mkdtempSync(join(tmpdir(), 'motion-catalogue-page-'));
  const { errors, catalogue } = await build({ out, source, version: '0.0.0-test' });
  assert.deepEqual(errors, [], 'the catalogue builds');
  const page = readFileSync(join(out, 'catalogue.html'), 'utf8');
  /** The built card of an option (its demo markup included). */
  const cardOf = (o) => {
    const at = page.indexOf(`id="opt-${o.id}"`);
    return page.slice(at, page.indexOf('</article>', at));
  };
  return { out, catalogue, options: catalogue.options, page, cardOf };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server;
let base;
let browser;
let served;

/** Serve the built folder `out` (on PORT, or any free port) and open Chromium. Returns { base, browser }. */
export async function startFloor(out) {
  served = out;
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(out, path));
    if (!file.startsWith(out + sep)) return res.writeHead(403).end();
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((ok) => server.listen(Number(process.env.PORT) || 0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  return { base, browser };
}

/** Close Chromium and the server, and remove the built folder. */
export async function stopFloor() {
  await browser?.close();
  server?.close();
  if (served) rmSync(served, { recursive: true, force: true });
}

/** Run `check`; a failure's message starts with the option's id. */
async function named(o, check) {
  try {
    await check();
  } catch (e) {
    if (e && typeof e.message === 'string' && !e.message.startsWith(`${o.id}`)) e.message = `${o.id}: ${e.message}`;
    throw e;
  }
}

export const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);
export const DESKTOP = { viewport: { width: 1280, height: 900 } };
export const TOUCH = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
export const REDUCE = { ...DESKTOP, reducedMotion: 'reduce' };
export const NO_PREF = { ...DESKTOP, reducedMotion: 'no-preference' };
export const THROTTLE = Number(process.env.CPU_THROTTLE) || 0;
export const SLOW = Number(process.env.ANIM_SLOW) || 0;

/** html[data-motion="reduce"] on every page of the context, from the start, as a site that remembers the setting. */
export const MOTION_ATTR = () => {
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
export const NAV_RECORDER = () => {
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

export async function newPage(ctx) {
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
export async function open(ctxOptions, { only = null, attr = false, path = 'catalogue.html' } = {}) {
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
export function look(page, demo, { outline = false } = {}) {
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
export const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);

/** Wait until the demo stops changing and nothing runs (or `max` ms), and return its look. */
export async function settle(page, demo, max = 7000) {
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
export async function changesFrom(page, demo, rest, max = 3000) {
  const key = JSON.stringify(rest);
  for (const t0 = Date.now(); Date.now() - t0 < max; await page.waitForTimeout(30)) if (JSON.stringify(await look(page, demo)) !== key) return true;
  return false;
}

/**
 * Layout boxes (offsets and sizes, so transforms aside) of every element inside the demo's container,
 * relative to it. A layout: stable option may transform, fade and recolour, never reflow.
 */
export const insideLayout = (page, demo) => inPage(page, (demo) => {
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
export const outsideBoxes = (page, demo) => inPage(page, (demo) => {
  const stage = document.getElementById(demo);
  const owned = [...document.querySelectorAll('footer ~ *')];
  return [...document.body.querySelectorAll('*')]
    .filter((el) => !stage.contains(el) && !owned.some((o) => o.contains(el)) && el.tagName !== 'SCRIPT')
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { el: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${el.getAttribute('class') ?? ''}`, x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height };
    });
}, demo);

export const target = (o) => `#${o.demo} [data-cat-target]`;
export const hasTarget = (page, o) => inPage(page, (sel) => !!document.querySelector(sel), target(o));
export async function targetOf(page, o) {
  if (await hasTarget(page, o)) return target(o);
  return `#${o.demo} :is(a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]))`;
}

export async function toView(page, o) {
  await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
}

export const record = (page, key) => page.waitForFunction((k) => sessionStorage.getItem(k), key).then((h) => h.jsonValue()).then(JSON.parse);

/**
 * Follow a link (or go back) and return what the transition did: { swap, reveal }. Watches the old page first:
 * cat-old-changed is set when anything in the demo, or what the option added to the end of <body>, changes
 * before the page goes.
 */
export async function follow(page, go, demo = null) {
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
export const ownNames = (o) => [...new Set([...(o.use.css ?? '').matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1]))].filter((n) => n !== 'none');
/** Animations of the ::view-transition pseudo-elements for these names (root and other options' names left out). */
export const ownAnims = (anims, names) => anims.filter((a) => names.some((n) => a.pe.endsWith(`(${n})`)));

/**
 * Bring the demo to its end state the way a person would. Returns a function that lets go (for a press); for a
 * navigation it returns what the navigation did.
 * With `wait: false` a Play is started and not waited for, so the motion can be watched as it runs.
 */
export async function drive(page, o, { wait = true } = {}) {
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

export const diff = (a, b) => a.map((x, i) => (x === b[i] ? null : `${x}\n  became ${b[i]}`)).filter(Boolean).slice(0, 3).join('\n');

/** A page change that types its View Transition (its CSS is scoped by :active-view-transition-type). */
export const typed = (o) => o.kind === 'page-changes' && o.trigger.includes('navigate') && /:active-view-transition-type\(/.test(o.use.css ?? '');
/** Its types going forward and going back: its own type, and <type>-forward|back when its CSS turns round on -back. */
export function typesOf(o) {
  const all = [...new Set([...o.use.css.matchAll(/:active-view-transition-type\(([\w-]+)\)/g)].map((m) => m[1]))];
  const main = all.reduce((a, b) => (b.length < a.length ? b : a));
  const turns = all.includes(`${main}-back`);
  return { forward: [main, ...(turns ? [`${main}-forward`] : [])].sort(), back: [main, ...(turns ? [`${main}-back`] : [])].sort() };
}
export const nextLink = (o) => `#${o.demo} a[href="catalogue-next.html?option=${o.id}"]`;

/** Every element of the next page's main is shown (not hidden, not see-through) and nothing runs. */
export const nextAtEnd = (page) => inPage(page, () => {
  const main = document.querySelector('main');
  const off = [main, ...main.querySelectorAll('*')].filter((el) => {
    const s = getComputedStyle(el);
    return s.display === 'none' || s.visibility !== 'visible' || Number(s.opacity) < 1 || (s.clipPath !== 'none' && el === main);
  }).map((el) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''}`);
  return { off, running: document.getAnimations().filter((a) => a.playState === 'running').length };
});

/** The tabs of a demo, and where focus is. */
export const tabState = (page, demo) => inPage(page, (demo) => {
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
/** The two reduce switches: [how, context options, html[data-motion="reduce"]]. */
export const REDUCE_SWITCHES = [['prefers-reduced-motion', REDUCE, false], ['html[data-motion="reduce"]', NO_PREF, true]];
/** Normal motion and the two reduce switches, for the tabs. */
export const TAB_SWITCHES = [['normal motion', NO_PREF, false], ...REDUCE_SWITCHES];

/**
 * Under reduced motion, and under html[data-motion="reduce"] with no preference, the demo shows its end state at
 * once: 50 ms after its trigger nothing is running, and 1000 ms later it looks the same.
 */
export const reducedEndState = (o) => named(o, async () => {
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
  const results = await Promise.allSettled(REDUCE_SWITCHES.map(([how, ctxOptions, attr]) => one(how, ctxOptions, attr)));
  const failed = results.filter((r) => r.status === 'rejected').map((r) => r.reason);
  if (failed.length) throw failed.length === 1 ? failed[0] : new assert.AssertionError({ message: failed.map((e) => e.message).join('\n---\n') });
});

/**
 * A typed page change: its link to catalogue-next.html runs its typed View Transition there and back (its types at
 * pageswap and pagereveal, :active-view-transition-type matching them), its own groups within spec.durationMs.
 */
export const typedThereAndBack = (o) => named(o, async () => {
  const { page, errs, close } = await open(DESKTOP, { only: o.id });
  try {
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
  } finally {
    await close();
  }
});

/** A typed page change under a reduce switch: no View Transition runs and the next page is at its end state at once. */
export const typedReduced = (o, how, ctxOptions, attr) => named(o, async () => {
  const { page, errs, close } = await open(ctxOptions, { only: o.id, attr });
  try {
    await toView(page, o);
    const { reveal } = await follow(page, () => Promise.all([page.waitForURL(/catalogue-next\.html\?option=/, { waitUntil: 'load' }), page.click(nextLink(o))]));
    const end = await nextAtEnd(page);
    assert.ok(!reveal.vt || reveal.skipped, `${how}: no View Transition runs`);
    assert.deepEqual(reveal.anims, [], `${how}: nothing animates on the next page`);
    assert.equal(end.running, 0, `${how}: nothing is running on the next page`);
    assert.deepEqual(end.off, [], `${how}: the next page is shown at once`);
    assert.deepEqual(errs, []);
  } finally {
    await close();
  }
});

/**
 * Tabs from the keyboard under a switch: one tab in the Tab order, arrows, Home and End select and wrap, only the
 * selected panel is not inert, and Tab from the tab reaches its panel and never an inert one.
 */
export const tabsFromKeyboard = (o, how, ctxOptions, attr) => named(o, async () => {
  const { page, errs, close } = await open(ctxOptions, { only: o.id, attr });
  try {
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
  } finally {
    await close();
  }
});
