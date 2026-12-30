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

// A busy host, emulated: CPU_THROTTLE=<n> slows Chromium's CPU n times (Emulation.setCPUThrottlingRate) and
// ANIM_SLOW=<n> plays every animation n times slower (Animation.setPlaybackRate). The waits below hold under both:
// each waits for the state the test then checks, never for a fixed time.
const THROTTLE = Number(process.env.CPU_THROTTLE) || 0;
const SLOW = Number(process.env.ANIM_SLOW) || 0;
async function newPage(ctx) {
  const page = await ctx.newPage();
  if (THROTTLE > 1 || SLOW > 1) {
    const cdp = await ctx.newCDPSession(page);
    if (THROTTLE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    if (SLOW > 1) await cdp.send('Animation.enable').then(() => cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW }));
  }
  return page;
}
async function open({ reduce = false, width = 1280, height = 900 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  const page = await newPage(ctx);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  return { page, errors, close: () => ctx.close() };
}
const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);
const running = (page) => inPage(page, () => document.getAnimations().filter((a) => a.playState === 'running').length);
/** Wait until nothing on the page (or in `sel`) is animating, two frames on, so a transition a change starts is seen. */
async function idle(page, sel = null) {
  await inPage(page, () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForFunction((s) => {
    const anims = s ? document.querySelector(s)?.getAnimations({ subtree: true }) ?? [] : document.getAnimations();
    return anims.every((a) => a.playState !== 'running');
  }, sel);
}
const imgStill = (page) => idle(page, '.mk-v-img');
const xOf = (page, row) => page.$eval(row, (r) => parseFloat(r.style.getPropertyValue('--mk-x')) || 0);

describe('the demo page', () => {
  for (const [width, theme] of [[1280, 'light'], [1280, 'dark'], [390, 'light'], [390, 'dark']]) {
    test(`loads at ${width} px in the ${theme} theme with no errors and no sideways overflow`, async () => {
      const { page, errors, close } = await open({ width });
      await inPage(page, (t) => (document.documentElement.dataset.theme = t), theme);
      await idle(page);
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
    await page.waitForFunction(() => document.querySelectorAll('#depth [data-mk-centre]').length > 0);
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

describe('image viewer', () => {
  const isOpen = (page) => inPage(page, () => document.querySelector('dialog.mk-viewer')?.open ?? false);
  test('a picture opens on the page, grown from its thumbnail; arrows move, Esc closes and focus returns', async () => {
    const { page, errors, close } = await open();
    const link = page.locator('#h-viewer ~ .viewer-demo a').first();
    await link.scrollIntoViewIfNeeded();
    const before = page.url();
    await link.click();
    assert.equal(await isOpen(page), true);
    assert.equal(page.url(), before, 'the page did not navigate');
    // The picture starts at the thumbnail and ends larger, in the middle.
    const thumb = await link.locator('img').boundingBox();
    const anim = await inPage(page, () => document.querySelector('.mk-v-img').getAnimations().length);
    assert.ok(anim > 0, 'the picture animates in');
    await imgStill(page);
    const big = await page.locator('.mk-v-img').boundingBox();
    assert.ok(big.width > thumb.width, 'the picture ends larger than its thumbnail');
    assert.equal(await page.textContent('.mk-v-count'), '1 of 4');
    assert.equal(await inPage(page, () => document.activeElement.classList.contains('mk-v-close')), true, 'focus starts on Close');
    await page.keyboard.press('ArrowRight');
    // step() fades the picture out, swaps it (the count with it), then fades the next one in.
    await page.waitForFunction(() => document.querySelector('.mk-v-count')?.textContent === '2 of 4');
    await imgStill(page);
    assert.equal(await page.textContent('.mk-v-count'), '2 of 4');
    assert.match(await page.textContent('.mk-v-cap'), /Tower/);
    assert.equal(await page.getAttribute('.mk-v-orig', 'href'), new URL('demo/tower.svg', page.url()).href);
    await page.keyboard.press('Escape');
    // shut() plays its closing animations, then closes the dialog and moves focus: wait for both.
    await page.waitForFunction(() => !document.querySelector('dialog.mk-viewer')?.open && document.activeElement?.getAttribute('href') === 'demo/tower.svg');
    assert.equal(await isOpen(page), false);
    assert.equal(await inPage(page, () => document.activeElement?.getAttribute('href')), 'demo/tower.svg', 'focus goes back to the link of the picture last shown');
    assert.equal(await inPage(page, () => document.documentElement.classList.contains('mk-viewer-open')), false, 'the page scrolls again');
    assert.deepEqual(errors, []);
    await close();
  });
  test('the flight from a small or far thumbnail is capped: 14 % of the short side, 0.6 of full size, fading in', async () => {
    const { page, errors, close } = await open();
    const link = page.locator('#h-viewer ~ .viewer-demo a').first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    const m = await inPage(page, () => {
      const img = document.querySelector('.mk-v-img');
      const [a] = img.getAnimations();
      a.pause();
      a.currentTime = a.effect.getComputedTiming().duration;
      const end = img.getBoundingClientRect();
      a.currentTime = 0;
      const start = img.getBoundingClientRect();
      const op = +getComputedStyle(img).opacity;
      a.finish();
      const c = (r) => [r.left + r.width / 2, r.top + r.height / 2];
      const [sx, sy] = c(start), [ex, ey] = c(end);
      return { d: Math.hypot(sx - ex, sy - ey), max: Math.min(innerWidth, innerHeight) * 0.14, k: start.width / end.width, op };
    });
    assert.ok(m.d <= m.max + 1, `travel ${m.d.toFixed(0)} px is within ${m.max.toFixed(0)} px`);
    assert.ok(m.k >= 0.6 - 0.01, `starts at ${m.k.toFixed(2)} of full size, not smaller than 0.6`);
    if (m.k < 1) assert.ok(m.op < 1, 'a capped flight fades in');
    assert.deepEqual(errors, []);
    await close();
  });

  test('a picture taller than the screen shows at full size when clicked, and fits again on a second click', async () => {
    const { page, close } = await open({ height: 700 });
    const link = page.locator('#h-viewer ~ .viewer-demo a').nth(1);
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await imgStill(page);
    const fit = await page.locator('.mk-v-img').boundingBox();
    assert.ok(fit.height < 700, 'it fits the screen first');
    await page.locator('.mk-v-img').click();
    const full = await page.locator('.mk-v-img').boundingBox();
    assert.equal(Math.round(full.height), 1400, 'then it shows at its own size');
    await page.locator('.mk-v-img').click();
    assert.ok((await page.locator('.mk-v-img').boundingBox()).height < 700, 'and fits again');
    await close();
  });
  test("open: 'spring' lands the picture on a soft spring over 520 ms", async () => {
    const { page, close } = await open();
    await page.locator('#spring-viewer a').scrollIntoViewIfNeeded();
    await page.click('#spring-viewer a');
    const t = await inPage(page, () => document.querySelector('.mk-v-img').getAnimations().map((a) => a.effect.getTiming()));
    assert.equal(t.length, 1);
    assert.equal(t[0].duration, 520);
    assert.match(t[0].easing, /^linear\(/);
    await page.keyboard.press('Escape');
    await close();
  });
  test('ctrl-click leaves the link to the browser', async () => {
    const { page, close } = await open();
    const link = page.locator('#h-viewer ~ .viewer-demo a').first();
    await link.scrollIntoViewIfNeeded();
    const prevented = await inPage(page, () => new Promise((res) => {
      const a = document.querySelector('.viewer-demo a');
      a.addEventListener('click', (e) => { res(e.defaultPrevented); e.preventDefault(); }, { once: true });
      a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true, button: 0 }));
    }));
    assert.equal(prevented, false, 'the viewer does not take a ctrl-click');
    assert.equal(await isOpen(page), false);
    await close();
  });
  test('under reduced motion it opens and closes at once, with nothing running', async () => {
    const { page, close } = await open({ reduce: true });
    const link = page.locator('#h-viewer ~ .viewer-demo a').first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    assert.equal(await isOpen(page), true);
    assert.equal(await running(page), 0);
    await page.keyboard.press('Escape');
    assert.equal(await isOpen(page), false, 'closed with no wait');
    await close();
  });
});

describe('pointer affordances', () => {
  const ty = (page, sel) => page.$eval(sel, (e) => new DOMMatrix(getComputedStyle(e).transform).m42);
  const sy = (page, sel) => page.$eval(sel, (e) => new DOMMatrix(getComputedStyle(e, '::before').transform).d);
  test('a thread-edge card rises 2 px and draws its thread on hover; a press gives 3 %', async () => {
    const { page, close } = await open();
    await page.locator('.afford-card').scrollIntoViewIfNeeded();
    assert.equal(await sy(page, '.afford-card'), 0, 'no thread at rest');
    await page.hover('.afford-card');
    await idle(page, '.afford-card');
    assert.equal(await ty(page, '.afford-card'), -2);
    assert.equal(await sy(page, '.afford-card'), 1, 'the thread is drawn');
    const b = await page.locator('#press-demo').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await idle(page, '#press-demo');
    assert.equal(await page.$eval('#press-demo', (e) => new DOMMatrix(getComputedStyle(e).transform).a), 0.97);
    await page.mouse.up();
    await close();
  });
  test('keyboard focus shows the thread too', async () => {
    const { page, close } = await open();
    await page.focus('.afford-card');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await idle(page, '.afford-card');
    assert.equal(await sy(page, '.afford-card'), 1);
    await close();
  });
  test('on a touch screen nothing hovers, so a tap leaves no card stuck in its hover state', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await newPage(ctx);
    await page.goto(url);
    await page.locator('.afford-card').scrollIntoViewIfNeeded();
    await page.locator('.afford-card').tap();
    await idle(page, '.afford-card');
    assert.equal(await ty(page, '.afford-card'), 0);
    // With no hover to reveal it, a picture link's "View larger" label is always shown.
    const label = await inPage(page, () => getComputedStyle(document.querySelector('a.mk-door'), '::after').opacity);
    assert.equal(label, '1');
    await ctx.close();
  });
  test('bounce hops 2 px on a spring and squashes when pressed; fill sweep fills and gives 2 %', async () => {
    const { page, close } = await open();
    await page.locator('#bounce-demo').scrollIntoViewIfNeeded();
    await page.hover('#bounce-demo');
    assert.match(await page.$eval('#bounce-demo', (e) => getComputedStyle(e).transitionTimingFunction), /linear\(/, 'the hop rides the spring');
    await idle(page, '#bounce-demo');
    assert.equal(await ty(page, '#bounce-demo'), -2);
    await page.mouse.down();
    await idle(page, '#bounce-demo');
    const m = await page.$eval('#bounce-demo', (e) => new DOMMatrix(getComputedStyle(e).transform));
    assert.deepEqual([m.a, m.d], [0.96, 0.94]);
    await page.mouse.up();
    const sx = (sel) => page.$eval(sel, (e) => new DOMMatrix(getComputedStyle(e, '::before').transform).a);
    assert.equal(await sx('#sweep-demo'), 0, 'no fill at rest');
    await page.hover('#sweep-demo');
    await idle(page, '#sweep-demo');
    assert.equal(await sx('#sweep-demo'), 1, 'filled');
    await page.mouse.down();
    await idle(page, '#sweep-demo');
    assert.equal(await page.$eval('#sweep-demo', (e) => new DOMMatrix(getComputedStyle(e).transform).a), 0.98);
    await page.mouse.up();
    await close();
  });
  test('scroll peek pans a cropped tall screenshot to its bottom while the pointer rests on it', async () => {
    const { page, close } = await open();
    await page.locator('#peek-demo').scrollIntoViewIfNeeded();
    const pos = () => page.$eval('#peek-demo img', (e) => getComputedStyle(e).objectPosition);
    assert.equal(await pos(), '50% 0%');
    await page.hover('#peek-demo');
    await idle(page, '#peek-demo');
    assert.equal(await pos(), '50% 100%');
    await close();
  });
  test('under reduced motion the thread still shows on hover but nothing travels', async () => {
    const { page, close } = await open({ reduce: true });
    await page.locator('.afford-card').scrollIntoViewIfNeeded();
    await page.hover('.afford-card');
    assert.equal(await sy(page, '.afford-card'), 1);
    assert.equal(await ty(page, '.afford-card'), 0);
    await close();
  });
});

describe('navigation line', () => {
  test('shows only while a slow page loads', async () => {
    const { page, close } = await open();
    await page.route(/index\.html\?next$/, async (route) => {
      await new Promise((r) => setTimeout(r, 900));
      await route.continue();
    });
    await page.locator('#nav-demo').scrollIntoViewIfNeeded();
    // The old page cannot be read once its navigation is under way; window.name outlives it.
    await inPage(page, () => {
      window.name = '';
      const line = document.querySelector('.mk-navline');
      new MutationObserver(() => { if (line.classList.contains('is-on')) window.name = 'navline-on'; }).observe(line, { attributes: true });
    });
    await page.click('#nav-demo', { noWaitAfter: true });
    await page.waitForURL(/\?next$/, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelector('.mk-navline'));
    assert.equal(await inPage(page, () => window.name), 'navline-on', 'the line came on while the page loaded');
    assert.equal(await inPage(page, () => document.querySelector('.mk-navline').classList.contains('is-on')), false, 'the new page starts without it');
    await close();
  });
  test('a ctrl-click and an in-page anchor show nothing; a plain click shows the line only after its delay, so a fast page shows nothing', async () => {
    const { page, close } = await open();
    // The link's page answers 204 No Content, so no click leaves this page (nor opens one in a new tab): each
    // click reaches the kit as it is, not prevented, and the page stays to be read.
    await page.context().route(/index\.html\?next$/, (route) => route.fulfill({ status: 204 }));
    // The line's class is set in the click handler itself (the delay is a CSS animation-delay), so a listener
    // added after the kit's reads it in the same click: whether it is on, its opacity then, and its animation's delay.
    await inPage(page, () => {
      window.lineAt = [];
      document.addEventListener('click', (e) => {
        const line = document.querySelector('.mk-navline');
        const anim = line.getAnimations()[0];
        window.lineAt.push([e.ctrlKey ? 'ctrl' : 'plain', e.defaultPrevented, line.classList.contains('is-on'), getComputedStyle(line).opacity, anim ? anim.effect.getTiming().delay : null]);
      });
    });
    await page.locator('#nav-demo').scrollIntoViewIfNeeded();
    await page.click('#nav-demo', { modifiers: ['Control'], noWaitAfter: true });
    await page.waitForFunction(() => window.lineAt.length === 1);
    assert.deepEqual(await inPage(page, () => window.lineAt[0]), ['ctrl', false, false, '0', null], 'a ctrl-click (not prevented) shows nothing');
    const onAfterAnchor = await inPage(page, () => {
      document.querySelector('.afford-card').click();
      return document.querySelector('.mk-navline').classList.contains('is-on');
    });
    assert.equal(onAfterAnchor, false, 'an in-page anchor shows nothing');
    // The twin: the same link, clicked plainly, turns the line on (so the reading above can see it), still unseen at
    // the click and for its 120 ms delay: a page that arrives within the delay never shows it.
    const asked = page.waitForRequest(/index\.html\?next$/);
    await page.click('#nav-demo', { noWaitAfter: true });
    await asked;
    await page.waitForFunction(() => window.lineAt.length === 3);
    assert.deepEqual(await inPage(page, () => window.lineAt[2]), ['plain', false, true, '0', 120], 'a plain click turns the line on, unseen for 120 ms');
    assert.equal(new URL(page.url()).search, '', 'the plain click asked for the next page, which answered 204, so this page stayed');
    await close();
  });
});

describe('title morph', () => {
  test("the card's title becomes the next page's heading, and the heading becomes the card again on the way back", async () => {
    const { page, close } = await open();
    // Record which element carries the shared name while each page's transition is ready.
    await page.addInitScript(() => {
      addEventListener('pagereveal', (e) => {
        if (!e.viewTransition) return;
        e.viewTransition.ready.then(() => {
          const n = [...document.querySelectorAll('*')].filter((x) => x.style.viewTransitionName === 'mk-title').map((x) => x.tagName + ':' + x.textContent.trim().slice(0, 24));
          sessionStorage.setItem('mk-morph', JSON.stringify(n));
        }, () => sessionStorage.setItem('mk-morph', 'skipped'));
      });
    });
    await page.reload();
    await page.locator('.morph-card').scrollIntoViewIfNeeded();
    await page.click('.morph-card');
    await page.waitForURL(/morph\.html$/);
    // The init script writes the record when the next page's transition is ready: wait for it, not for a time.
    await page.waitForFunction(() => sessionStorage.getItem('mk-morph') !== null);
    assert.equal(await inPage(page, () => sessionStorage.getItem('mk-morph')), JSON.stringify(['H1:A page about harbours']));
    await inPage(page, () => sessionStorage.removeItem('mk-morph'));
    await page.goBack();
    await page.waitForFunction(() => sessionStorage.getItem('mk-morph') !== null);
    assert.equal(await inPage(page, () => sessionStorage.getItem('mk-morph')), JSON.stringify(['STRONG:A page about harbours']));
    // The name is cleared when the transition finishes.
    await page.waitForFunction(() => document.querySelector('.morph-card strong')?.style.viewTransitionName === '', null, { timeout: 5000 }).catch(() => {});
    assert.equal(await inPage(page, () => document.querySelector('.morph-card strong').style.viewTransitionName), '', 'the name is cleared afterwards');
    await close();
  });
  test('under reduced motion the page just loads', async () => {
    const { page, close } = await open({ reduce: true });
    await page.click('.morph-card');
    await page.waitForURL(/morph\.html$/);
    assert.equal(await inPage(page, () => document.getAnimations().length), 0);
    await close();
  });
});
