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
// The harness, the helpers and four of the checks live in test/floor.mjs, which test/catalogue-planted.test.mjs
// also runs on planted faults (test/fixtures/planted-source/) to prove each check can fail.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCE_DIR } from '../catalogue/validate.mjs';
import {
  DESKTOP, REDUCE_SWITCHES, TAB_SWITCHES, TOUCH, buildFloor, changesFrom, diff, drive, follow, inPage, insideLayout, look,
  newPage, nextLink, open, outsideBoxes, ownAnims, ownNames, reducedEndState, settle, startFloor, stopFloor, tabsFromKeyboard,
  targetOf, toView, typed, typedReduced, typedThereAndBack,
} from './floor.mjs';

const { out: OUT, options: OPTIONS, cardOf } = await buildFloor(process.env.CATALOGUE_SOURCE || SOURCE_DIR);
const PICKED = process.env.CATALOGUE_ONLY ? process.env.CATALOGUE_ONLY.split(',') : null;

let base;
let browser;
before(async () => {
  ({ base, browser } = await startFloor(OUT));
});
after(stopFloor);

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
      test('under reduced motion, and under html[data-motion="reduce"] with no preference, it shows its end state at once (50 ms), with nothing running', () => reducedEndState(o));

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
        test('page to page: its link to catalogue-next.html runs its typed View Transition there and back, its own groups within spec.durationMs', () => typedThereAndBack(o));

        for (const [how, ctxOptions, attr] of REDUCE_SWITCHES) {
          test(`page to page under ${how}: no View Transition runs and the next page is at its end state at once`, () => typedReduced(o, how, ctxOptions, attr));
        }
      }

      if (/role="tablist"/.test(cardOf(o))) {
        for (const [how, ctxOptions, attr] of TAB_SWITCHES) {
          test(`tabs from the keyboard, ${how}: one tab in the Tab order, arrows, Home and End select and wrap, inert panels`, () => tabsFromKeyboard(o, how, ctxOptions, attr));
        }
      }
    });
  }
});
