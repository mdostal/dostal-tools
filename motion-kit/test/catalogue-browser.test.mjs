// The built catalogue.html in Chromium: every demo is held to the floor.
//  - Reduced motion: 50 ms after its trigger the demo is at its end state and nothing is running.
//  - Keyboard: Tab from the option's heading lands inside its demo with :focus-visible; a hover option
//    shows its twin (the demo looks different from rest, outlines aside).
//  - Touch: a hover option looks the same with and without the :hover a tap leaves behind on a phone,
//    and is back at rest after a tap elsewhere.
//  - Layout: the boxes of every element outside the demo's container are the same before and after it plays.
// Story motion-option-catalogue; the behaviour is in catalogue/specs/motion-option-catalogue.feature.
// CATALOGUE_SOURCE=<dir> runs it on another source directory (default: catalogue/).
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

async function open(ctxOptions) {
  const ctx = await browser.newContext(ctxOptions);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(`${base}catalogue.html`);
  await page.waitForFunction(() => window.catalogue?.ready);
  return { page, errs, close: () => ctx.close() };
}

/** The demo's look: every element in its container (and anything the option adds to the end of <body>). */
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
        Math.round(el.scrollLeft), Math.round(el.scrollTop), el.open ?? ''].join(';');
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

/** Bring the demo to its end state the way a person would. Returns a function that lets go (for a press). */
async function drive(page, o) {
  const sel = await targetOf(page, o);
  if (await inPage(page, (id) => window.catalogue.hasPlay(id), o.id)) {
    await inPage(page, (id) => window.catalogue.play(id), o.id);
    return async () => {};
  }
  if (o.trigger.includes('navigate')) {
    await Promise.all([page.waitForURL(/catalogue-next\.html/), page.click(sel)]);
    await page.waitForLoadState('load');
    await page.waitForTimeout(200);
    const onNext = await running(page);
    await page.goBack();
    await page.waitForFunction(() => window.catalogue?.ready);
    await toView(page, o);
    return async () => onNext;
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

  test('each card labels its budget fit with the rules it trips', async () => {
    const html = readFileSync(join(OUT, 'catalogue.html'), 'utf8');
    for (const o of OPTIONS) {
      const card = html.slice(html.indexOf(`id="opt-${o.id}"`), html.indexOf('</article>', html.indexOf(`id="opt-${o.id}"`)));
      if (o.budget.fits) assert.match(card, /Fits the budget\./, o.id);
      else for (const t of o.budget.trips) assert.ok(card.includes(`(rule ${t})`), `${o.id} names ${t}`);
    }
  });
});

for (const o of OPTIONS) {
  describe(`${o.id} (${o.kind})`, () => {
    test('under reduced motion it shows its end state at once (50 ms), with nothing running', async () => {
      const { page, errs, close } = await open({ ...DESKTOP, reducedMotion: 'reduce' });
      await toView(page, o);
      await settle(page, o.demo);
      const release = await drive(page, o);
      await page.waitForTimeout(50);
      const [now, busy] = [await look(page, o.demo), await running(page)];
      await page.waitForTimeout(1000);
      const later = await look(page, o.demo);
      const onNext = await release();
      assert.equal(busy, 0, 'nothing is running 50 ms after the trigger');
      if (typeof onNext === 'number') assert.equal(onNext, 0, 'nothing is running on the next page');
      assert.deepEqual(now, later, `it was already at its end state:\n${diff(now, later)}`);
      assert.deepEqual(errs, []);
      await close();
    });

    test(`Tab from its heading lands inside the demo with :focus-visible${o.trigger.includes('hover') ? ', and the focus twin shows' : ''}`, async () => {
      const { page, errs, close } = await open(DESKTOP);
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
        const twin = await settle(page, o.demo);
        assert.notDeepEqual(twin, rest, 'keyboard focus shows the hover\'s twin (outlines aside)');
      }
      assert.deepEqual(errs, []);
      await close();
    });

    if (o.trigger.includes('hover')) {
      test('under touch emulation, a tap leaves no stuck hover, and a tap elsewhere is back at rest', async () => {
        const { page, errs, close } = await open(TOUCH);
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

    test('the boxes outside its container are the same before and after it plays', async () => {
      const { page, errs, close } = await open(DESKTOP);
      await toView(page, o);
      await settle(page, o.demo);
      const before = await outsideBoxes(page, o.demo);
      const release = await drive(page, o);
      await settle(page, o.demo);
      const after = await outsideBoxes(page, o.demo);
      await release();
      assert.equal(after.length, before.length, 'no element was added or removed outside the demo');
      const moved = before.filter((b, i) => ['x', 'y', 'w', 'h'].some((k) => Math.abs(b[k] - after[i][k]) > 0.5)).map((b, i) => `${b.el} ${JSON.stringify(b)} -> ${JSON.stringify(after[before.indexOf(b)])}`);
      assert.deepEqual(moved.slice(0, 5), [], 'nothing outside the demo moved');
      assert.deepEqual(errs, []);
      await close();
    });
  });
}
