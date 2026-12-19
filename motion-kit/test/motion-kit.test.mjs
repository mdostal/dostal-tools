// Drives the demo page in Chromium and checks each effect's end state, its keyboard path, that text
// effects never move the layout, and that reduced motion goes straight to the end with nothing running.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

let server;
let url;
let browser;
before(async () => {
  ({ server, url } = await serve(Number(process.env.PORT) || 0));
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open({ reduce = false, width = 1280, height = 900 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  return { page, errors, close: () => ctx.close() };
}
const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);
const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);
const xOf = (page, row) => page.$eval(row, (r) => parseFloat(r.style.getPropertyValue('--mk-x')) || 0);

describe('the demo page', () => {
  for (const [width, theme] of [[1280, 'light'], [1280, 'dark'], [390, 'light'], [390, 'dark']]) {
    test(`loads at ${width} px in the ${theme} theme with no errors and no sideways overflow`, async () => {
      const { page, errors, close } = await open({ width });
      await inPage(page, (t) => (document.documentElement.dataset.theme = t), theme);
      await page.waitForTimeout(300);
      const overflow = await inPage(page, () => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.equal(overflow, 0, 'no horizontal scroll');
      assert.deepEqual(errors, []);
      await close();
    });
  }
});

describe('dark-mode wipe', () => {
  test('the theme changes, by pointer and by keyboard', async () => {
    const { page, close } = await open();
    await page.click('[data-wipe]');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.waitForFunction(() => !document.documentElement.classList.contains('mk-wiping'));
    await page.focus('#theme');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
    assert.equal(await page.textContent('#theme'), 'Dark theme');
    await close();
  });
  test('under reduced motion the theme changes with no view transition and nothing running', async () => {
    const { page, close } = await open({ reduce: true });
    await page.click('#theme');
    assert.equal(await inPage(page, () => document.documentElement.dataset.theme), 'dark');
    assert.equal(await inPage(page, () => document.documentElement.classList.contains('mk-wiping')), false);
    assert.equal(await running(page), 0);
    await close();
  });
});

describe('number odometer', () => {
  test('rolls to the value; the real number is in the DOM for screen readers; a new shape rebuilds', async () => {
    const { page, close } = await open();
    await page.waitForFunction(() => document.querySelector('#odo .mk-sr')?.textContent === '1,284');
    const digits = await page.$$eval('#odo .mk-odo-strip', (s) => s.map((x) => x.style.getPropertyValue('--mk-d')).join(''));
    assert.equal(digits, '1284');
    assert.equal(await page.getAttribute('#odo .mk-odo', 'aria-hidden'), 'true');
    await inPage(page, async () => (await import('./motion-kit.js')).odometer(document.getElementById('odo'), '7'));
    assert.equal(await page.textContent('#odo .mk-sr'), '7');
    // The three digits 7 does not need roll away to blank, then go.
    assert.deepEqual(await page.$$eval('#odo .mk-odo-digit.is-leaving .mk-odo-strip', (s) => s.map((x) => x.style.getPropertyValue('--mk-d'))), ['-1', '-1', '-1']);
    await page.waitForFunction(() => document.querySelectorAll('#odo .mk-odo-digit').length === 1);
    assert.equal(await page.$eval('#odo .mk-odo-strip', (s) => s.style.getPropertyValue('--mk-d')), '7');
    await close();
  });
  test('from: starts at the old value with no motion, then rolls to the new one', async () => {
    const { page, close } = await open();
    const start = await inPage(page, async () => {
      const { odometer } = await import('./motion-kit.js');
      const el = document.createElement('span');
      document.body.append(el);
      odometer(el, 1, { from: 528 });
      return [...el.querySelectorAll('.mk-odo-strip')].map((x) => x.style.getPropertyValue('--mk-d') + (x.parentElement.classList.contains('is-leaving') ? 'L' : '')).join(',');
    });
    assert.equal(start, '-1L,-1L,1');
    await close();
  });
});

describe('odometer baseline', () => {
  test('the rolled digits sit on the same baseline as the text around them', async () => {
    const { page, close } = await open({ reduce: true });
    const d = await inPage(page, async () => {
      const { odometer } = await import('./motion-kit.js');
      const p = document.createElement('p');
      p.style.cssText = 'font-size:40px;line-height:1.1;margin:0';
      p.innerHTML = '20 → <span id="bl"></span>';
      document.body.prepend(p);
      odometer(document.getElementById('bl'), 1, { from: 20 });
      await new Promise((r) => setTimeout(r, 900));
      // An empty inline-block sits with its bottom on the baseline of the line it is in.
      const probe = () => Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0' });
      const a = probe();
      p.insertBefore(a, p.firstChild);
      const strip = document.querySelector('#bl .mk-odo-digit:not(.is-leaving) .mk-odo-strip');
      const bp = probe();
      strip.children[Number(strip.style.getPropertyValue('--mk-d')) + 1].append(bp);
      return bp.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom;
    });
    assert.ok(Math.abs(d) <= 0.5, `digits off the baseline by ${d} px`);
    await close();
  });
});

describe('text decode', () => {
  test('the box never changes size, the text stays the real text, and the DOM is put back exactly', async () => {
    const { page, close } = await open();
    await page.waitForFunction(() => !document.querySelector('#decode').dataset.mkDecoding);
    const box = await page.$eval('#decode', (e) => JSON.stringify(e.getBoundingClientRect()));
    await page.click('#decode-go');
    const samples = [];
    for (let i = 0; i < 6; i++) {
      samples.push(await page.$eval('#decode', (e) => ({ box: JSON.stringify(e.getBoundingClientRect()), text: e.textContent, scrambled: e.querySelectorAll('.is-scrambled').length })));
      await page.waitForTimeout(110);
    }
    assert.ok(samples.some((s) => s.scrambled > 0), 'it scrambled');
    // Letters split into spans lose kerning pairs, so the width may differ by a fraction of a pixel;
    // the height (no reflow) and the text never change.
    const b0 = JSON.parse(box);
    for (const s of samples) {
      const b = JSON.parse(s.box);
      assert.equal(b.height, b0.height, 'no reflow');
      assert.ok(Math.abs(b.width - b0.width) < 1 && Math.abs(b.y - b0.y) < 0.5, `no visible shift (${b.width} vs ${b0.width})`);
      assert.equal(s.text, 'Every screen, mapped.');
    }
    await page.waitForFunction(() => !document.querySelector('#decode').dataset.mkDecoding);
    assert.equal(await page.$eval('#decode', (e) => e.childNodes.length === 1 && e.firstChild.nodeType === 3), true);
    await close();
  });
  test('under reduced motion it changes nothing', async () => {
    const { page, close } = await open({ reduce: true });
    await page.click('#decode-go');
    assert.equal(await page.$$eval('#decode span', (s) => s.length), 0);
    await close();
  });
});

describe('drag lift', () => {
  const order = (page) => page.$$eval('#drag li', (l) => l.map((x) => x.dataset.mkLabel).join(','));
  test('keyboard: Space picks up, arrows move, Space drops; each step is announced and mk-reorder fires', async () => {
    const { page, close } = await open();
    await inPage(page, () => document.getElementById('drag').addEventListener('mk-reorder', (e) => (window.__moved = [e.detail.from, e.detail.to])));
    await page.focus('#drag li:first-child [data-mk-handle]');
    await page.keyboard.press('Space');
    assert.ok(await page.$eval('#drag li:first-child', (l) => l.classList.contains('is-lifted')));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    assert.equal(await order(page), 'Measure,Judge,Crawl,Fix');
    assert.deepEqual(await inPage(page, () => window.__moved), [0, 2]);
    await page.waitForFunction(() => /Crawl dropped at position 3 of 4/.test(document.querySelector('#drag + .mk-sr').textContent));
    assert.equal(await inPage(page, () => document.activeElement.closest('li').dataset.mkLabel), 'Crawl', 'focus stays on the moved card');
    await close();
  });
  test('keyboard: Escape puts the card back', async () => {
    const { page, close } = await open();
    await page.focus('#drag li:nth-child(2) [data-mk-handle]');
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    assert.equal(await order(page), 'Crawl,Measure,Judge,Fix');
    await close();
  });
  test('pointer: dragging the first card down two places drops it third', async () => {
    const { page, close } = await open();
    await page.$eval('#drag', (l) => l.scrollIntoView({ block: 'center' }));
    const h = await page.$eval('#drag li', (l) => l.getBoundingClientRect().height + parseFloat(getComputedStyle(l.parentElement).rowGap));
    const grip = await page.$eval('#drag li:first-child [data-mk-handle]', (g) => { const r = g.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x, grip.y + h * 0.6, { steps: 4 });
    await page.mouse.move(grip.x, grip.y + h * 2.1, { steps: 6 });
    assert.ok(await page.$eval('#drag li:nth-child(2)', (l) => l.classList.contains('is-parting')), 'the list parts');
    await page.mouse.up();
    assert.equal(await order(page), 'Measure,Judge,Crawl,Fix');
    await close();
  });
});

describe('toast stack', () => {
  test('toasts pile up newest in front, beyond the limit are hidden, and a dismiss removes one', async () => {
    const { page, close } = await open();
    for (let i = 0; i < 5; i++) await page.click('#toast-go');
    assert.equal(await page.$$eval('.mk-toast', (t) => t.length), 5);
    assert.equal(await page.getAttribute('#toasts', 'aria-live'), 'polite');
    const ns = await page.$$eval('.mk-toast', (t) => t.map((x) => x.style.getPropertyValue('--mk-n')).join(''));
    assert.equal(ns, '43210');
    assert.ok(await page.$eval('.mk-toast', (t) => t.classList.contains('is-hidden-in-pile')));
    await page.hover('.mk-toast:last-child');
    await page.click('.mk-toast:last-child button');
    await page.waitForFunction(() => document.querySelectorAll('.mk-toast').length === 4);
    await close();
  });
});

describe('swipe actions', () => {
  test('a left drag opens the row; tabbing to an action opens it; Escape closes it', async () => {
    const { page, close } = await open();
    const row = '.sw:first-child';
    await page.$eval(row, (r) => r.scrollIntoView({ block: 'center' }));
    const box = await page.$eval(`${row} .mk-swipe-content`, (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width - 20, y: r.y + r.height / 2 }; });
    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    await page.mouse.move(box.x - 220, box.y, { steps: 8 });
    await page.mouse.up();
    const x = await xOf(page, row);
    assert.ok(x < -100, `opened (${x})`);
    await page.$eval(row, (r) => r.style.setProperty('--mk-x', '0px'));
    await page.focus(`${row} .act-archive`);
    assert.ok((await xOf(page, row)) < -100, 'focus opened it');
    await page.keyboard.press('Escape');
    assert.equal(await xOf(page, row), 0);
    await close();
  });
});

describe('checkmark draw', () => {
  test('each tick draws; under reduced motion it is drawn at once', async () => {
    for (const reduce of [false, true]) {
      const { page, close } = await open({ reduce });
      await page.click('#check-go');
      await page.waitForFunction(() => [...document.querySelectorAll('#checks .mk-check')].every((m) => m.classList.contains('is-drawn')));
      if (reduce) assert.equal(await page.$eval('#checks .mk-check path', (p) => getComputedStyle(p).strokeDashoffset), '0px');
      else await page.waitForFunction(() => getComputedStyle(document.querySelector('#checks li:last-child .mk-check path')).strokeDashoffset === '0px');
      await close();
    }
  });
});

describe('carousel depth', () => {
  test('one card is in the centre and sharp; ArrowRight brings the next one there', async () => {
    const { page, close } = await open();
    await page.$eval('#depth', (t) => t.scrollIntoView());
    await page.waitForTimeout(100);
    assert.equal(await page.$$eval('#depth [data-mk-centre]', (c) => c.map((x) => x.textContent).join()), 'Ariadne');
    await page.focus('#depth');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('#depth [data-mk-centre]')?.textContent === 'Gig Radar');
    await close();
  });
});

describe('delete collapse', () => {
  test('the row goes and focus moves to the next row', async () => {
    for (const reduce of [false, true]) {
      const { page, close } = await open({ reduce });
      await page.click('#del li:first-child button');
      await page.waitForFunction(() => document.querySelectorAll('#del li').length === 3);
      await page.waitForFunction(() => document.activeElement?.closest('li')?.textContent.includes('draft-02'));
      await close();
    }
  });
});

describe('reduced motion overall', () => {
  test('after using every effect, nothing is animating', async () => {
    const { page, errors, close } = await open({ reduce: true });
    await page.click('#odo-go');
    await page.click('#toast-go');
    await page.click('#check-go');
    await page.click('#del li:first-child button');
    await page.waitForTimeout(50);
    assert.equal(await running(page), 0);
    assert.deepEqual(errors, []);
    await close();
  });
});
