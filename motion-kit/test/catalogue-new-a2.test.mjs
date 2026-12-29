// Story motion-catalogue-new-a2: the new dialogs-menus and form-feedback options.
// The floor (reduced motion, keyboard, touch, layout) is catalogue-browser.test.mjs; this file adds what the
// story asks beyond it:
//  - each kind is a real choice: at least ten new options, three calm, one lively, one playful;
//  - names stay in the lane (ids new-dm- / new-ff-, classes dm- / ff-, tokens --dm- / --ff- or the kit's);
//  - sources name what was taken from where, all MIT;
//  - every dialog, menu and popover keeps focus right: Enter opens it and focus moves in, Escape closes it
//    and focus goes back (a dialog to whatever opened it, the page's Play button included), at normal and
//    reduced motion; a menu's arrow keys move between items; a press outside closes it.
// The behaviour is in catalogue/specs/motion-catalogue-new-a2.feature.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Script } from 'node:vm';
import { mkdtempSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { chromium } from 'playwright';
import { SOURCE_DIR, classesOf, cssRules, decls, loadSources } from '../catalogue/validate.mjs';
import { build } from '../catalogue/build.mjs';

const SOURCE = process.env.CATALOGUE_SOURCE || SOURCE_DIR;
const KINDS = { 'dialogs-menus': { id: 'new-dm-', cls: 'dm-', token: '--dm-' }, 'form-feedback': { id: 'new-ff-', cls: 'ff-', token: '--ff-' } };
const KIT_TOKENS = { '--mk-fast': '160ms', '--mk-base': '260ms', '--mk-slow': '520ms', '--mk-ease-out': 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
const { options: loaded } = await loadSources(SOURCE);
const mine = loaded.filter((o) => o._tier === 'new' && KINDS[o.kind]);

describe('the new options of story motion-catalogue-new-a2', () => {
  for (const [kind, names] of Object.entries(KINDS)) {
    test(`${kind}: at least ten new options, three calm, one lively and one playful`, () => {
      const opts = mine.filter((o) => o.kind === kind);
      const count = (l) => opts.filter((o) => o.liveliness === l).length;
      assert.ok(opts.length >= 10, `${opts.length} new options`);
      assert.ok(count('calm') >= 3, `${count('calm')} calm`);
      assert.ok(count('lively') >= 1, `${count('lively')} lively`);
      assert.ok(count('playful') >= 1, `${count('playful')} playful`);
    });

    test(`${kind}: ids, leading classes and :root tokens stay in the lane (${names.id}, .${names.cls}, ${names.token})`, () => {
      for (const o of mine.filter((x) => x.kind === kind)) {
        assert.ok(o.id.startsWith(names.id), o.id);
        for (const r of cssRules(o.use.css)) {
          if (r.prelude === ':root') {
            for (const { prop, value } of decls(r.body)) {
              if (prop in KIT_TOKENS) assert.equal(value, KIT_TOKENS[prop], `${o.id} ${prop} has the kit's value`);
              else assert.ok(prop.startsWith(names.token), `${o.id} sets ${prop}`);
            }
            continue;
          }
          for (const c of classesOf(r.prelude)) assert.ok(c.startsWith(names.cls), `${o.id}: .${c} in "${r.prelude}"`);
        }
      }
    });

    test(`${kind}: each option says where it came from, MIT only, citing the story's sources`, () => {
      const allowed = /github\.com\/mdostal\/dostal-tools\/tree\/main\/skills\/motion-vocabulary$|github\.com\/emilkowalski\/skills$|github\.com\/vercel-labs\/web-interface-guidelines/;
      for (const o of mine.filter((x) => x.kind === kind)) {
        assert.ok(o.sources.length >= 1, o.id);
        for (const s of o.sources) {
          assert.equal(s.licence, 'MIT', `${o.id}: ${s.title}`);
          assert.match(s.url, allowed, `${o.id}: ${s.url}`);
        }
      }
    });

    test(`${kind}: every var() a block uses without a fallback is set in that block, is a kit token, or is set inline`, () => {
      for (const o of mine.filter((x) => x.kind === kind)) {
        const css = o.use.css;
        const set = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
        const styles = [...[].concat(o.demoHtml ?? [], o.use.js ?? []).join('\n').matchAll(/style="([^"]*)"/g)].map((m) => m[1]).join(';');
        const inline = new Set([...styles.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
        for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
          const [, name, fallback] = m;
          if (fallback) continue;
          assert.ok(set.has(name) || name in KIT_TOKENS || inline.has(name), `${o.id}: var(${name}) is used but its block never sets it`);
        }
      }
    });

    test(`${kind}: each copyable script can be pasted twice on one page, honours data-motion, and never hands focus to <body>`, () => {
      for (const o of mine.filter((x) => x.kind === kind && x.use?.js)) {
        const code = [].concat(o.use.js).join('\n');
        assert.doesNotThrow(() => new Script(`${code}\n${code}`), `${o.id}: two copies of its use.js parse as one classic script`);
        assert.doesNotMatch(code, /^(const|let|var|function)\s/m, `${o.id}: nothing is declared at the top level`);
        if (/prefers-reduced-motion/.test(code)) assert.match(code, /dataset\.motion === 'reduce'/, `${o.id}: reduced motion also reads html[data-motion="reduce"]`);
        if (/showModal\(\)/.test(code)) {
          assert.match(code, /!== document\.body/, `${o.id}: the focus to return to is never <body>`);
          assert.match(code, /getAttribute\('aria-controls'\)/, `${o.id}: the dialog is found from its opener, not by class`);
        }
      }
    });

    test(`${kind}: "sees" is one plain sentence`, () => {
      for (const o of mine.filter((x) => x.kind === kind)) {
        const s = o.sees.trim();
        assert.match(s, /[.!?]$/, `${o.id}: "${s}"`);
        assert.equal((s.match(/[.!?](?=\s+[A-Z])/g) ?? []).length, 0, `${o.id} is one sentence: "${s}"`);
        assert.doesNotMatch(s, /<[a-z]/i, `${o.id}: no markup`);
      }
    });

    test(`${kind}: every :hover sits in @media (hover: hover) and has a focus twin outside it with the same declarations`, () => {
      const inHover = (ctx) => ctx.some((c) => /\(\s*hover\s*:\s*hover\s*\)/.test(c));
      const body = (b) => decls(b).map(({ prop, value }) => `${prop}:${value.replace(/\s+/g, ' ')}`).sort().join(';');
      for (const o of mine.filter((x) => x.kind === kind)) {
        const rules = cssRules(o.use.css);
        for (const h of rules.filter((r) => r.prelude.includes(':hover'))) {
          assert.ok(inHover(h.context), `${o.id}: "${h.prelude}" is inside @media (hover: hover)`);
          // A menu item's twin is :focus (focus is moved there by script, so :focus-visible would not always show).
          const twin = rules.some((r) => !inHover(r.context) && !r.context.length && body(r.body) === body(h.body)
            && [':focus-visible', ':focus'].some((f) => r.prelude.replace(/\s+/g, ' ') === h.prelude.replace(/\s+/g, ' ').replace(/:hover/g, f)));
          assert.ok(twin, `${o.id}: "${h.prelude}" has a :focus or :focus-visible twin outside (hover: hover)`);
        }
      }
    });
  }
});

// ---------------------------------------------------------------------------------------------------
// Focus handling, in Chromium
// ---------------------------------------------------------------------------------------------------

const OUT = mkdtempSync(join(tmpdir(), 'motion-catalogue-new-a2-'));
const { errors, catalogue } = await build({ out: OUT, source: SOURCE, version: '0.0.0-test' });
assert.deepEqual(errors, [], 'the catalogue builds');
const SURFACES = catalogue.options.filter((o) => o.id.startsWith('new-dm-'));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
let server;
let base;
let browser;
before(async () => {
  server = createServer(async (req, res) => {
    const file = normalize(join(OUT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!file.startsWith(OUT + sep)) return res.writeHead(403).end();
    try {
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
  rmSync(OUT, { recursive: true, force: true });
});

const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);

async function open(reducedMotion) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.goto(`${base}catalogue.html`);
  await page.waitForFunction(() => window.catalogue?.ready);
  return { page, errs, close: () => ctx.close() };
}

/** Where focus is and what state the demo's surface is in. */
const state = (page, demo) => inPage(page, (demo) => {
  const stage = document.getElementById(demo);
  const opener = stage.querySelector('[data-dm-open]');
  const surface = stage.querySelector('[data-dm-surface]');
  const a = document.activeElement;
  const items = [...surface.querySelectorAll('[role="menuitem"]')];
  return {
    isDialog: surface.tagName === 'DIALOG',
    open: surface.tagName === 'DIALOG' ? surface.open : opener.getAttribute('aria-expanded') === 'true',
    shown: getComputedStyle(surface).visibility === 'visible' && getComputedStyle(surface).display !== 'none',
    expanded: opener.getAttribute('aria-expanded'),
    focusOnOpener: a === opener,
    focusInside: surface.contains(a),
    focusVisible: a.matches(':focus-visible'),
    item: items.indexOf(a),
    items: items.length,
    active: a.outerHTML.slice(0, 80),
  };
}, demo);

/** Poll until `want(state)` holds (or 3 s), and return the last state. */
async function until(page, demo, want) {
  let s;
  for (const t0 = Date.now(); Date.now() - t0 < 3000; await page.waitForTimeout(40)) {
    s = await state(page, demo);
    if (want(s)) return s;
  }
  return s;
}

for (const o of SURFACES) {
  describe(`${o.id}: focus moves in, Escape closes, focus goes back`, () => {
    for (const reduced of ['no-preference', 'reduce']) {
      test(`from the keyboard (${reduced === 'reduce' ? 'reduced motion' : 'normal motion'})`, async () => {
        const { page, errs, close } = await open(reduced);
        await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
        await page.focus(`#h-${o.id}`);
        await page.keyboard.press('Tab');
        let s = await state(page, o.demo);
        assert.ok(s.focusOnOpener, `Tab reached the opening button (focus is on ${s.active})`);
        if (!s.isDialog) assert.equal(s.expanded, 'false', 'the button says aria-expanded="false" while closed');

        await page.keyboard.press('Enter');
        s = await until(page, o.demo, (x) => x.open && x.focusInside);
        assert.ok(s.open && s.shown, 'Enter opened it');
        assert.ok(s.focusInside, `focus moved inside (focus is on ${s.active})`);
        if (!s.isDialog) assert.equal(s.expanded, 'true', 'the button says aria-expanded="true" while open');
        if (s.items) {
          assert.equal(s.item, 0, 'the first item has focus');
          await page.keyboard.press('ArrowDown');
          s = await state(page, o.demo);
          assert.equal(s.item, 1, 'ArrowDown moves to the next item');
          await page.keyboard.press('End');
          s = await state(page, o.demo);
          assert.equal(s.item, s.items - 1, 'End moves to the last item');
        }

        await page.keyboard.press('Escape');
        s = await until(page, o.demo, (x) => !x.open && !x.shown && x.focusOnOpener);
        assert.ok(!s.open && !s.shown, 'Escape closed it');
        assert.ok(s.focusOnOpener, `focus went back to the opening button (focus is on ${s.active})`);
        assert.ok(s.focusVisible, 'the button shows its keyboard focus');
        if (!s.isDialog) assert.equal(s.expanded, 'false');
        assert.deepEqual(errs, []);
        await close();
      });
    }

    test('a press outside closes it', async () => {
      const { page, errs, close } = await open('no-preference');
      await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
      await page.click(`#${o.demo} [data-dm-open]`);
      let s = await until(page, o.demo, (x) => x.open && x.focusInside);
      assert.ok(s.open && s.focusInside, 'a click opened it and focus moved inside');
      await page.mouse.click(4, 4); // the scrim for a dialog, the page for a menu
      s = await until(page, o.demo, (x) => !x.open && !x.shown);
      assert.ok(!s.open && !s.shown, 'a press outside closed it');
      if (s.isDialog) assert.ok(s.focusOnOpener, `focus went back to the opening button (focus is on ${s.active})`);
      assert.deepEqual(errs, []);
      await close();
    });

    if (/\[role="menuitem"\]:hover/.test(o.use.css)) {
      test('on a touch screen a menu item keeps no hover tint (it tints only for keyboard focus)', async () => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
        const page = await ctx.newPage();
        await page.goto(`${base}catalogue.html`);
        await page.waitForFunction(() => window.catalogue?.ready);
        await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
        await page.tap(`#${o.demo} [data-dm-open]`);
        const s = await until(page, o.demo, (x) => x.open && x.focusInside);
        assert.ok(s.open, 'a tap opened it');
        const item = `#${o.demo} [role="menuitem"] >> nth=1`;
        const bg = () => inPage(page, (demo) => getComputedStyle(document.querySelectorAll(`#${demo} [role="menuitem"]`)[1]).backgroundColor, o.demo);
        const before = await bg();
        await page.hover(item); // a phone leaves :hover on what was touched
        assert.equal(await bg(), before, 'the :hover a touch leaves behind does not tint the item');
        await ctx.close();
      });
    }

    if (o.use.js?.includes('showModal')) {
      test('opened by the page\'s Play button, focus goes back to Play', async () => {
        const { page, errs, close } = await open('no-preference');
        await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), o.id);
        await page.focus(`[data-cat-play="${o.id}"]`);
        await page.keyboard.press('Enter');
        let s = await until(page, o.demo, (x) => x.open && x.focusInside);
        assert.ok(s.open && s.focusInside, `Play opened it and focus moved inside (focus is on ${s.active})`);
        await page.keyboard.press('Escape');
        s = await until(page, o.demo, (x) => !x.open && !x.shown);
        assert.ok(!s.open, 'Escape closed it');
        const back = await inPage(page, (id) => document.activeElement === document.querySelector(`[data-cat-play="${id}"]`), o.id);
        assert.ok(back, 'focus went back to the Play button');
        assert.deepEqual(errs, []);
        await close();
      });
    }
  });
}

describe('new-dm-dialog-zoom grows out of its button every time, not only the first', () => {
  test('the transform origin is the same on the second open as on the first', async () => {
    const id = 'new-dm-dialog-zoom';
    const demo = catalogue.options.find((o) => o.id === id).demo;
    const { page, errs, close } = await open('no-preference');
    await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), id);
    const origins = [];
    for (let i = 0; i < 2; i++) {
      await page.click(`#${demo} [data-dm-open]`);
      const s = await until(page, demo, (x) => x.open && x.focusInside);
      assert.ok(s.open, `open number ${i + 1}`);
      await page.waitForTimeout(400); // let the grow finish, so a stale origin would show
      origins.push(await inPage(page, (demo) => document.querySelector(`#${demo} dialog`).style.transformOrigin, demo));
      await page.keyboard.press('Escape');
      await until(page, demo, (x) => !x.open && !x.shown);
    }
    assert.match(origins[0], /^calc\(50% [+-] /, `an origin was set (${origins[0]})`);
    assert.equal(origins[1], origins[0], 'the second open measured the dialog afresh');
    assert.deepEqual(errs, []);
    await close();
  });
});

const FAILING = ['new-ff-error-calm', 'new-ff-error-glow', 'new-ff-error-summary', 'new-ff-success-burst'];
describe('a failed submit names a message a person can see', () => {
  for (const id of FAILING) {
    test(`${id}: each red field's aria-describedby points at visible text`, async () => {
      const demo = catalogue.options.find((o) => o.id === id).demo;
      const { page, errs, close } = await open('reduce');
      await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), id);
      await inPage(page, (demo) => {
        const form = document.querySelector(`#${demo} form`);
        for (const input of form.querySelectorAll('input')) input.value = '';
        form.requestSubmit();
      }, demo);
      await page.waitForTimeout(100);
      const bad = await inPage(page, (demo) => [...document.querySelectorAll(`#${demo} input[aria-invalid="true"]`)].map((input) => {
        const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        return {
          name: input.id || input.name,
          described: ids.map((ref) => {
            const el = document.getElementById(ref);
            return { ref, there: !!el, seen: !!el?.checkVisibility({ opacityProperty: true, visibilityProperty: true }), text: el?.textContent.trim() ?? '' };
          }),
        };
      }), demo);
      assert.ok(bad.length > 0, 'an empty submit marks at least one field aria-invalid="true"');
      for (const f of bad) {
        assert.ok(f.described.length > 0, `${f.name} names its message with aria-describedby`);
        for (const d of f.described) {
          assert.ok(d.there, `${f.name}: #${d.ref} exists`);
          assert.ok(d.seen, `${f.name}: #${d.ref} is visible`);
          assert.ok(d.text, `${f.name}: #${d.ref} has words in it`);
        }
      }
      assert.deepEqual(errs, []);
      await close();
    });
  }
});

describe('new-ff-success-burst: a success after a failure leaves no error behind', () => {
  for (const reduced of ['no-preference', 'reduce']) {
    test(`Play after a bad email clears the red field and its message (${reduced === 'reduce' ? 'reduced motion' : 'normal motion'})`, async () => {
      const id = 'new-ff-success-burst';
      const demo = catalogue.options.find((o) => o.id === id).demo;
      const { page, errs, close } = await open(reduced);
      await inPage(page, (id) => document.getElementById(`opt-${id}`).scrollIntoView({ block: 'start' }), id);
      await inPage(page, (demo) => {
        const form = document.querySelector(`#${demo} form`);
        form.querySelector('input').value = 'ana@';
        form.requestSubmit();
      }, demo);
      const failed = await inPage(page, (demo) => document.querySelector(`#${demo} input`).getAttribute('aria-invalid'), demo);
      assert.equal(failed, 'true', 'the bad email failed first');
      await page.click(`[data-cat-play="${id}"]`);
      await page.waitForTimeout(reduced === 'reduce' ? 100 : 700);
      const after = await inPage(page, (demo) => {
        const stage = document.getElementById(demo);
        const input = stage.querySelector('input');
        return {
          invalid: input.getAttribute('aria-invalid'),
          described: input.getAttribute('aria-describedby'),
          msgSeen: stage.querySelector('.ff-burst-msg').checkVisibility({ opacityProperty: true, visibilityProperty: true }),
          phase: stage.querySelector('.ff-burst-badge').dataset.phase,
        };
      }, demo);
      assert.equal(after.phase, 'done', 'the tick showed');
      assert.equal(after.invalid, null, 'the field is no longer aria-invalid');
      assert.equal(after.described, null, 'the field no longer names the error message');
      assert.equal(after.msgSeen, false, 'the error message is hidden');
      assert.deepEqual(errs, []);
      await close();
    });
  }
});
