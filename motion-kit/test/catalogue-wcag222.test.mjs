// WCAG 2.2.2 (Pause, Stop, Hide): motion that starts by itself stops within five seconds, or the person can
// pause or hide it. The demos' jobs end on fixed waits, so a demo proves nothing: here each loading option's own
// copy (its use.css, its use.js in its own form, the markup its use.js comment sketches) runs on a blank page
// with a job that does not finish for 8 s, and from 5 s after the trigger nothing in it may run or change.
// new-toasts-undo-timer drains for 6 s: it must pause while focus is inside it, and its dismiss button hides it.
// Story motion-catalogue-release; the behaviour is in catalogue/specs/motion-catalogue-release.feature
// ("Loaders stop or pause within five seconds").
// CATALOGUE_SOURCE=<dir> runs it on another source directory (default: catalogue/).
// The copy's host page, the watcher and the check live in test/wcag222.mjs, which test/catalogue-planted.test.mjs
// also runs on a planted loader that keeps going. lateMotion itself is tested below on made-up samples.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCE_DIR, loadSources } from '../catalogue/validate.mjs';
import { LIMIT_MS, inPage, lateMotion, loaderStops, startCopies, stopCopies } from './wcag222.mjs';

const { options, errors } = await loadSources(process.env.CATALOGUE_SOURCE || SOURCE_DIR);
const LOADERS = options.filter((o) => o.kind === 'loading-progress');
const UNDO = options.find((o) => o.id === 'new-toasts-undo-timer');

let base;
let browser;
before(async () => {
  ({ base, browser } = await startCopies(options));
});
after(stopCopies);

/** Made-up samples every 100 ms to `until`: `run(t)` lists what runs at t, `look(t)` is the look at t. */
const samples = (until, { run = () => [], look = () => 'rest' }) => Array.from({ length: until / 100 + 1 }, (_, i) => ({ t: i * 100, look: look(i * 100), run: run(i * 100) }));

describe('lateMotion, on made-up samples', () => {
  test('an animation that runs seven times 1100 ms (7.7 s) is still running and changing after 5 s', () => {
    const spin = samples(7800, { run: (t) => (t < 7700 ? ['x-spin x-turn'] : []), look: (t) => (t < 7700 ? `turn ${(t % 1100) / 1100}` : 'rest') });
    const m = lateMotion(spin, LIMIT_MS);
    assert.deepEqual(m.running, ['x-spin x-turn']);
    assert.ok(m.changed.length > 0 && m.changed[0] <= 5200, `changed at ${m.changed.slice(0, 3)}`);
    assert.equal(m.lastChange, 7700);
  });

  test('a look that keeps changing with nothing in getAnimations (a script) is caught too', () => {
    const m = lateMotion(samples(7800, { look: (t) => `width ${t}` }), LIMIT_MS);
    assert.deepEqual(m.running, []);
    assert.ok(m.changed.length > 20);
  });

  test('a run that stops by 5 s passes', () => {
    const m = lateMotion(samples(7800, { run: (t) => (t < 4800 ? ['x-spin x-turn'] : []), look: (t) => (t < 4800 ? `turn ${t}` : 'stopped') }), LIMIT_MS);
    assert.deepEqual([m.running, m.changed], [[], []]);
    assert.equal(m.lastChange, 4800);
  });

  test('one that pauses when focus moves in at 3 s (a paused animation is not running) passes', () => {
    const m = lateMotion(samples(7800, { run: (t) => (t < 3000 ? ['x-bar x-drain'] : []), look: (t) => `drain ${Math.min(t, 3000)}` }), LIMIT_MS);
    assert.deepEqual([m.running, m.changed], [[], []]);
  });
});


test('the sources load, and there are loading options to check', () => {
  assert.deepEqual(errors, []);
  assert.ok(LOADERS.length >= 10, `${LOADERS.length} loading options`);
});

describe('a loader whose job does not end stops within 5 s of its trigger', { concurrency: 4 }, () => {
  for (const o of LOADERS) test(o.id, () => loaderStops(o));
});

describe('something that runs longer than 5 s can be paused and hidden', () => {
  test('new-toasts-undo-timer pauses while focus is inside it, and its dismiss button hides it', { skip: !UNDO && 'no new-toasts-undo-timer in these sources' }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    try {
      await page.goto(`${base}host/${UNDO.id}.html`);
      // The copy is a module: import it and show a notice through its export.
      const shown = await inPage(page, async (url) => {
        const m = await import(url);
        const show = Object.values(m).find((f) => typeof f === 'function');
        show('Message archived.', () => {});
        return document.querySelectorAll('.nt-undo > li').length;
      }, `${base}copy/${UNDO.id}.mjs`);
      assert.equal(shown, 1, 'the notice shows');
      // It has come in, and it drains while nothing holds it.
      await page.waitForFunction(() => document.querySelector('.nt-undo > li').getAnimations().every((a) => a.playState !== 'running'));
      const b0 = await inPage(page, () => new DOMMatrix(getComputedStyle(document.querySelector('.nt-undo [data-bar]')).transform).a);
      await page.waitForFunction((b0) => new DOMMatrix(getComputedStyle(document.querySelector('.nt-undo [data-bar]')).transform).a < b0 - 0.02, b0);
      // Focus inside it: nothing in it changes for 1 s.
      await page.focus('.nt-undo > li button');
      await inPage(page, () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const held = await inPage(page, () => {
        const li = document.querySelector('.nt-undo > li');
        const look = () => [li, ...li.querySelectorAll('*')].map((e) => { const s = getComputedStyle(e); return [e.tagName, e.getAttribute('class'), s.opacity, s.transform, s.display].join(','); });
        const first = look();
        return new Promise((done) => setTimeout(() => {
          const now = look();
          done({ changed: now.filter((x, i) => x !== first[i]).map((x, i) => `${first[i]} -> ${x}`), running: li.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length, inert: li.inert, connected: li.isConnected });
        }, 1000));
      });
      assert.deepEqual(held, { changed: [], running: 0, inert: false, connected: true }, 'focus inside the notice holds it still for 1 s');
      // Dismiss hides it.
      await page.click('.nt-undo > li button[aria-label^="Dismiss"]');
      await page.waitForFunction(() => document.querySelectorAll('.nt-undo > li:not([inert])').length === 0);
      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });
});
