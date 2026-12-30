// Each option's copyable code, alone and next to others, on a blank page in Chromium (story motion-catalogue-release,
// AC2; catalogue/specs/motion-catalogue-release.feature, rule "Each option's copyable code works alone and next to
// others"). What is pasted is what a person copies: the option's use.css block, its use.js in its own form (a classic
// block, or a <script type="module">), and the markup its use.js comment sketches (copy-host.mjs says how a sketch is
// read). demoHtml is never used. The host page has a logo link <a href="/home"><img alt="Home"></a>, a control before
// and after, and a plain image link; it comes light and dark.
//  - The floor on the copy: under prefers-reduced-motion and under html[data-motion="reduce"] it is at its end state
//    50 ms after its trigger with nothing running; a hover has its keyboard twin and a tap leaves no stuck hover; the
//    boxes outside it hold still (after it too for a layout: stable option); at normal motion it moves; no page errors.
//    A dialog, menu, popover or viewer is closed and hidden 50 ms after Escape there too, focus back on its opener.
//    (The 50 ms start once the copy's pictures have loaded or have a box: a picture on its way is not motion.)
//  - Promised announcements land in a live region that was there first; screen-reader text is visually hidden.
//  - Focus that comes back after a dialog, menu, popover, viewer or notice closes comes from the copy's own focus()
//    call (not the browser's <dialog> restore), and never lands on <body>: after Escape, after its Close button when
//    a mouse press opened it with focus left on <body>, and after a press on a modal dialog's backdrop. An option of
//    these kinds must open a panel, seen in the page (so a dialog from the kit it imports counts), except the two in
//    EXEMPT, each with why. A press on the backdrop is asked for only where one shows (the panel leaves some of the
//    window uncovered); 50 ms after Escape under reduced motion the panel is not seen and nothing runs in it.
//  - Every var() a block reads has a source. Form fields are readable on the light and dark host (their ring 3:1:
//    the border, outline or box-shadow ring that is drawn).
//  - Varied markup (four tabs, a second tab selected, a fifth link, three and nine menu items); three options and the
//    logo on one page, as classic scripts and as modules; what a script really moves against spec.travelPx, sampled
//    until nothing moves. A menu wraps, Home and End, Tab out, a press outside and a pick close it, and its whole
//    opening fits spec.durationMs with nine items. What options promise to do is catalogue-copy-behaviour.test.mjs.
//  - Planted faults (fixtures at the end) prove the checks fail.
// Free of three artefacts of the earlier copy checks: <html>'s own `root` view-transition name is not "named at rest";
// the sketch's wrapper line is kept; a menu is held to what its use.js says (opens below its button, no flip), not to
// the viewport edge.
// CATALOGUE_SOURCE=<dir> runs it on another source directory; COPY_ONLY=<id,id> on some options only.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL, ALLOWED_ON_LEAVE, ANNOUNCE_MAX_MS, CONCURRENCY, COPIES, DESKTOP, FOCUSABLE, KIT_CSS, KIT_HOOKS, KIT_JS, KIT_SETS, KIT_TOKENS, ONLY, OPTIONS, PAGES, RETRY, TIMING, TOUCH, context, copyOf, diff, drive, driveOf, glueOf, hostBoxes, inPage, insideLayout, layoutDiff, lines, look, namedAtRest, openCopy, planted, running, scriptOf, settle, startBrowser, stopBrowser, tabInto, targetOf, unpastable, varProblems, visibleSrText, nextPath } from './copy-harness.mjs';
import { hostPage, sketchMarkup, suppliesOf, withGlue } from './copy-host.mjs';

before(startBrowser);
after(stopBrowser);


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

    // Focus that comes back after it closes is the copy's own focus() call, never <body>. Where focus goes does not
    // depend on the host's colours: checked on the light host only.
    if (OPENS.has(c.o.kind) && !inject && theme === 'light') P.push(...await focusReturn(page, c));
    if (c.o.kind === 'toasts-notices' && d.how === 'call') P.push(...await noticeFocus(page, c));

    if (errs.length) P.push(`page errors: ${errs.slice(0, 3).join(' | ')}`);
  } finally {
    await close();
  }
}

/**
 * The options of the opening kinds that get no close checks, each with why. Whether an option opens something is
 * decided in the page (it is set off, then what opened is looked at), so a copy whose dialog comes from the kit it
 * imports (kit-image-viewer) is checked like the rest. An option here that opens a dialog, or one not here that opens
 * nothing (or opens in place), fails.
 */
const EXEMPT = new Map([
  ['new-viewer-step', { opens: 'nothing', why: 'opens nothing: Next and Previous change the picture in place' }],
  ['new-viewer-expand', { opens: 'in place', why: 'opens in place: the figure grows around its own link, so focus stays on it and there is nothing to close' }],
]);

/** How it opened (s from openNow), against EXEMPT: problems, and whether the close checks apply. */
function opening(c, s, how) {
  const ex = EXEMPT.get(c.o.id);
  const P = s.dangling.map((d) => `${how}: ${d} has aria-expanded="true" but names no panel (aria-controls missing, or pointing at no element)`);
  if (!s.open && ex?.opens !== 'nothing') P.push(`${how} did not open it`);
  else if (s.open && s.inPlace && ex?.opens !== 'in place') P.push(`${how} opened it only in place (its panel holds its opener); only ${[...EXEMPT].filter(([, e]) => e.opens === 'in place').map(([k]) => k).join(', ')} may do that`);
  else if (s.open && !s.inPlace && ex) P.push(`${how} opened a panel, yet EXEMPT says it ${ex.why}: take it out of EXEMPT`);
  return { P, closes: s.open && !s.inPlace && !s.dangling.length };
}

/**
 * What is open now, in the page: each open dialog, popover, and the panel an expanded control names, with whether
 * it is a modal dialog and whether it opened in place (the panel holds its own opener, as an expanding figure does).
 */
const openNow = (page) => inPage(page, () => {
  const opener = document.querySelector('[data-copy-target]');
  const out = [];
  for (const d of document.querySelectorAll('dialog[open]')) out.push({ el: d, modal: d.matches(':modal') });
  for (const p of document.querySelectorAll(':popover-open')) out.push({ el: p, modal: false });
  const dangling = [];
  for (const b of document.querySelectorAll('[aria-expanded="true"]')) {
    const p = document.getElementById(b.getAttribute('aria-controls') ?? '');
    if (!p) { dangling.push(b.outerHTML.slice(0, 80)); continue; }
    out.push({ el: p, modal: false, inPlace: p.contains(b) });
  }
  document.querySelectorAll('[data-copy-panel]').forEach((e) => e.removeAttribute('data-copy-panel'));
  out.forEach((o) => o.el.setAttribute('data-copy-panel', ''));
  // A backdrop shows only around a modal dialog that leaves some of the window uncovered (a full-screen viewer has none).
  const backdrop = out.some((o) => { if (!o.modal) return false; const r = o.el.getBoundingClientRect(); return r.left > 0 || r.top > 0 || r.right < innerWidth || r.bottom < innerHeight; });
  return { open: out.length > 0 || dangling.length > 0, modal: out.some((o) => o.modal), backdrop, dangling, inPlace: out.length > 0 && out.every((o) => o.inPlace), focusIn: out.some((o) => o.el.contains(document.activeElement) && document.activeElement !== opener) };
});

/** After it was closed: is anything still open or showing, and where is focus (and did the copy's own focus() put it there)? */
function afterCloseNow() {
  const a = document.activeElement;
  const opener = document.querySelector('[data-copy-target]');
  const panels = [...document.querySelectorAll('[data-copy-panel]')];
  // Seen, not just open: a closed <dialog> can still paint while display and overlay play out (allow-discrete).
  const shows = panels.filter((p) => p.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  const copy = document.getElementById('copy');
  const inside = (t) => !!t && (copy.contains(t) || panels.some((p) => p.contains(t)));
  const running = document.getAnimations().filter((x) => x.playState === 'running' && inside(x.effect?.target));
  return {
    stillOpen: !!document.querySelector('dialog[open], [aria-expanded="true"], :popover-open'),
    shows: shows.map((p) => `${p.tagName.toLowerCase()}.${p.getAttribute('class') ?? ''}`),
    running: running.map((x) => `${x.effect.target.tagName.toLowerCase()}${x.effect.pseudoElement ?? ''} ${x.transitionProperty ?? x.animationName ?? 'animation'}`),
    body: a === document.body || a === null, back: a === opener, what: a?.outerHTML.slice(0, 80) ?? 'null',
    byCall: window.__copy.focusCalls.some((f) => f.el === a),
  };
}
const afterClose = (page) => inPage(page, afterCloseNow);
/**
 * Press Escape and read afterCloseNow() 50 ms later by the page's own clock (from the keydown), not the test's. A
 * <dialog> that its code closed within the 50 ms gets its close event (the browser queues it, and may run a timer
 * first): focus is read once that event has run, right after the copy's own close handlers.
 */
async function escapeThen50(page) {
  await inPage(page, (src) => {
    const snap = (0, eval)(`(${src})`);
    const C = window.__copy;
    C.focusCalls = [];
    const dialogs = [...document.querySelectorAll('dialog[data-copy-panel]')];
    const fired = new Set();
    // Registered after the copy's own listeners, so it runs after them.
    for (const d of dialogs) d.addEventListener('close', () => fired.add(d), { once: true });
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      C.at50 = new Promise((ok) => setTimeout(() => {
        const s = snap();
        const waiting = dialogs.filter((d) => !d.open && !fired.has(d));
        if (s.stillOpen || !waiting.length) return ok(s);
        const t0 = performance.now();
        const poll = () => (waiting.every((d) => fired.has(d)) || performance.now() - t0 > 1000 ? ok(snap()) : setTimeout(poll, 0));
        poll();
      }, 50));
    }, { capture: true, once: true });
  }, String(afterCloseNow));
  await page.keyboard.press('Escape');
  return inPage(page, () => window.__copy.at50);
}

const focusProblems = (r, how) => {
  if (r.stillOpen) return [`${how} did not close it`];
  if (r.body) return [`after ${how}, focus landed on <body>`];
  if (!r.back) return [`after ${how}, focus went to ${r.what}, not back to its opener`];
  if (!r.byCall) return [`after ${how}, focus came back to the opener without a focus() call from the copy (the browser's own <dialog> restore)`];
  return [];
};

/** In the page: the control that closes what is open (its Close button, else, in a menu, an item), marked; or null. */
const markCloser = (page) => inPage(page, () => {
  document.querySelectorAll('[data-copy-closer]').forEach((e) => e.removeAttribute('data-copy-closer'));
  const panels = [...document.querySelectorAll('[data-copy-panel]')];
  const shows = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[inert]'); };
  const named = (e) => /\b(close|dismiss|cancel|done)\b|^[×✕✖]$/i.test(`${e.getAttribute('aria-label') ?? ''} ${e.textContent.trim()}`.trim());
  const all = panels.flatMap((p) => [...p.querySelectorAll('button, [role="button"], [role="menuitem"]')]).filter(shows);
  const el = all.find((e) => e.matches('[data-close]')) ?? all.find(named) ?? all.find((e) => e.matches('[role="menuitem"]'));
  if (!el) return null;
  el.setAttribute('data-copy-closer', '');
  return '[data-copy-closer]';
});

/**
 * A point on the open modal dialog's backdrop: where a press lands on the dialog itself (its ::backdrop, or its own
 * padding) or on a bare layer inside it (a scrim, the viewer's stage), not on its content.
 */
const backdropPoint = (page) => inPage(page, () => {
  const dlg = document.querySelector('dialog[open]:modal');
  if (!dlg) return null;
  const bare = (h) => h === dlg || (dlg.contains(h) && /^(DIV|SECTION|SPAN)$/.test(h.tagName) && !h.closest('button, a, [role="button"], input, label') && ![...h.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !h.querySelector('img, button, a, p, h1, h2, h3, input'));
  const W = innerWidth; const H = innerHeight;
  const pts = [[4, 4], [W - 4, 4], [4, H - 4], [W - 4, H - 4], [W / 2, 4], [W / 2, H - 4], [4, H / 2], [W - 4, H / 2]];
  for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) pts.push([(W * i) / 6, (H * j) / 6]);
  const ok = pts.filter(([x, y]) => bare(document.elementFromPoint(x, y)));
  return ok.find(([x, y]) => document.elementFromPoint(x, y) === dlg) ?? ok[0] ?? null;
});

/**
 * Focus that comes back after it closes, three ways. (1) Opened from the keyboard, closed with Escape. (2) Opened with
 * a mouse press that leaves focus on <body> (its mousedown is prevented, as Safari leaves a clicked button unfocused),
 * closed with its Close button (a menu: an item). (3) For a modal dialog, opened that way again and closed with a press
 * on its backdrop. Each time focus must be on the opener, put there by the copy's own focus() call.
 */
async function focusReturn(page, c) {
  const P = [];
  const id = c.o.id;
  // From a fresh page: the floor's own trigger may have left it open.
  await page.reload();
  await inPage(page, (n) => window.__copy.expandRepeats(n), 4);
  await inPage(page, (s) => window.__copy.run(s), scriptOf(c));
  const reset = async () => {
    await inPage(page, () => document.activeElement?.blur());
    await page.mouse.move(1, 1);
    await settle(page, id);
  };
  await reset();
  const sel = await targetOf(page, c, null);
  if (!sel) return ['its opener: the copy has no control that shows'];
  if (!(await tabInto(page, id, sel))) return ['its opener is not reached by Tab from the control before the copy'];
  await page.keyboard.press('Enter');
  await settle(page, id);
  const kb = await openNow(page);
  const first = opening(c, kb, 'Enter on its opener');
  P.push(...first.P);
  if (!first.closes || first.P.length) return P; // exempt (EXEMPT says why), or a problem
  if (TIMING) console.log(`close checks ${id}: Escape, Close${kb.backdrop ? ', backdrop' : ''}`);
  if (!kb.focusIn) P.push('Enter on its opener opened it, but focus did not move into it');
  await inPage(page, () => { window.__copy.focusCalls = []; });
  await page.keyboard.press('Escape');
  await settle(page, id);
  await page.waitForTimeout(100);
  P.push(...focusProblems(await afterClose(page), 'Escape'));

  // A mouse open that leaves focus on <body>.
  await reset();
  await inPage(page, () => {
    const opener = document.querySelector('[data-copy-target]');
    if (!opener.__copyNoFocus) opener.addEventListener('mousedown', (opener.__copyNoFocus = (e) => e.preventDefault()), true);
  });
  const mouseOpen = async () => {
    await reset();
    await page.click(sel);
    await settle(page, id);
    const s = await openNow(page);
    if (!s.open) P.push('a mouse press on its opener (focus left on <body>) did not open it');
    return s;
  };
  let s = await mouseOpen();
  if (!s.open) return P;
  const closer = await markCloser(page);
  if (!closer) P.push('opened with the mouse, it has no Close button (nor a menu item) to close it with');
  else {
    await inPage(page, () => { window.__copy.focusCalls = []; });
    await page.click(closer);
    await settle(page, id);
    await page.waitForTimeout(100);
    P.push(...focusProblems(await afterClose(page), 'its Close button (opened with the mouse, focus on <body>)'));
  }
  // A press on the backdrop, where one shows (a full-screen viewer covers the window: Close and Escape close it).
  if (!s.backdrop) return P;
  s = await mouseOpen();
  if (!s.open) return P;
  const at = await backdropPoint(page);
  if (!at) return [...P, 'opened with the mouse, the modal dialog shows no backdrop to press'];
  await inPage(page, () => { window.__copy.focusCalls = []; });
  await page.mouse.click(at[0], at[1]);
  await settle(page, id);
  await page.waitForTimeout(100);
  P.push(...focusProblems(await afterClose(page), `a press on its backdrop at (${Math.round(at[0])}, ${Math.round(at[1])}) (opened with the mouse, focus on <body>)`));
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
    if (!on) {
      // Nothing to dismiss is fine; a dismiss button that shows but Tab never reaches is not.
      const shown = await inPage(page, (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert]')).map((e) => e.outerHTML.slice(0, 80)), dismiss);
      if (shown.length) P.push(`its dismiss button shows (${shown[0]}) but Tab${from === 'body' ? ' from <body>' : ' from the control before it'} never reaches it`);
      continue;
    }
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

/**
 * Wait (at most `max` ms) until each picture of the copy (in its section, or in what it added to <body>) has loaded
 * and decoded (complete, with a natural width): a picture the trigger just pointed at a new file is loading, not
 * moving. A lazy picture outside the window is not waited for. Returns '' or what did not load in time.
 * `box` (planted faults only): the old rule, a box is enough.
 */
const imagesReady = (page, id, { max = 2000, box = false } = {}) => page.waitForFunction(({ id, box }) => {
  const imgs = [...document.querySelectorAll(`[data-copy="${id}"] img`)];
  for (let e = document.getElementById('host-foot').nextElementSibling; e; e = e.nextElementSibling) imgs.push(...(e.tagName === 'IMG' ? [e] : e.querySelectorAll('img')));
  const away = (i) => { const r = i.getBoundingClientRect(); return i.loading === 'lazy' && (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth); };
  const sized = (i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return imgs.every((i) => !i.getAttribute('src') || away(i) || (i.complete && i.naturalWidth > 0) || (box && sized(i)));
}, { id, box }, { timeout: max, polling: 'raf' }).then(() => '', () => inPage(page, (id) => {
  const imgs = [...document.querySelectorAll(`[data-copy="${id}"] img`)];
  for (let e = document.getElementById('host-foot').nextElementSibling; e; e = e.nextElementSibling) imgs.push(...(e.tagName === 'IMG' ? [e] : e.querySelectorAll('img')));
  return imgs.filter((i) => i.getAttribute('src') && !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute('src')).join(', ');
}, id).then((bad) => `its pictures did not load within ${max} ms (${bad})`));

/**
 * Reduced motion, one switch: 50 ms after its trigger it is at its end state with nothing running; a dialog, menu,
 * popover or viewer is closed and hidden 50 ms after Escape, focus back on its opener by the copy's focus().
 */
async function reducedChecks(ctx, c, theme, which, P, { waitImages = true } = {}) {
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
      // A picture still loading is not motion: the 50 ms start once its pictures are in.
      if (waitImages) { const late = await imagesReady(page, id, { box: waitImages === 'box' }); if (late) P.push(`${tag}: ${late}`); }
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
    // Closing is at once too: 50 ms after Escape it is closed and hidden, and focus is back on its opener through
    // the copy's own focus() call.
    if (OPENS.has(c.o.kind)) {
      const o = opening(c, await openNow(page), 'its trigger');
      P.push(...o.P.map((x) => `${tag}: ${x}`));
      if (o.closes) {
        const r = await escapeThen50(page);
        if (r.shows.length && !r.stillOpen) P.push(`${tag}: 50 ms after Escape it still shows (${r.shows.join(', ')})`);
        if (r.running.length) P.push(`${tag}: 50 ms after Escape, ${r.running.length} animation(s) still run in it (${[...new Set(r.running)].slice(0, 3).join(', ')})`);
        for (const x of focusProblems(r, 'Escape')) P.push(`${tag}: ${x.replace(/^Escape did not close it$/, 'Escape did not close it within 50 ms').replace(/^after Escape,/, '50 ms after Escape,')}`);
      }
    }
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
  const path = nextPath();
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
    // A phone leaves :hover on what was tapped; emulation does not, so put it there. A tap that removed what it hit
    // (a notice's dismiss button) leaves nothing to hover.
    await page.hover(sel).catch(async (e) => { if (await page.locator(sel).count()) throw e; });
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

/** Light and dark host: form field text 4.5:1, the field's own border 3:1 against what is around it, message text 4.5:1. */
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
    // The field's ring (WCAG 1.4.11), whichever is drawn: its border, its outline, or a box-shadow ring; the best of
    // those that are drawn counts. A fill that differs from the page does not stand in for it.
    const rings = [];
    if (parseFloat(s.borderBottomWidth) > 0 && s.borderBottomStyle !== 'none') rings.push(['border', s.borderBottomColor]);
    if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) rings.push(['outline', s.outlineColor]);
    for (const sh of s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/)) {
      const colour = sh.match(/(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\([^)]*\)|#[0-9a-f]{3,8}\b/i)?.[0];
      const len = (sh.replace(colour ?? '', '').match(/-?[\d.]+px/g) ?? []).map(parseFloat);
      if (colour && len.some((v) => v !== 0)) rings.push(['box-shadow', colour]);
    }
    const best = rings.map(([k, col]) => [k, ratio(over(parse(col), around), around)]).sort((x, y) => y[1] - x[1])[0];
    if (!best) out.push(el.tagName.toLowerCase() + ' has no border, outline or box-shadow ring');
    else if (best[1] < 3) out.push(el.tagName.toLowerCase() + ' ' + best[0] + ' ' + best[1].toFixed(2) + ':1 against what is around it');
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

async function fieldChecks(ctx, c, theme, P) {
  const { page, close } = await openCopy(ctx, [c], { theme });
  try {
    await settle(page, c.o.id);
    const atRest = await inPage(page, CONTRAST);
    const d = driveOf(c);
    if (d.how !== 'inject') { try { const r = await drive(page, c, d, { wait: true }); await r(); } catch (e) { P.push(`${theme} host: contrast after setting it off: ${e.message}`); } }
    await settle(page, c.o.id);
    const after = await inPage(page, CONTRAST);
    for (const x of new Set([...atRest, ...after])) P.push(`${theme} host: ${x} (needs 4.5:1 for text, 3:1 for a field's border)`);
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
    if (c.o.kind === 'form-feedback') parts.push(timed('fields', fieldChecks(ctx, c, theme, P)));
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
    // Every animation that plays inside the copy from the keydown on, and when it ends on the page's clock, counted
    // from the start of the first: an item whose script starts it later (a stagger made with timers) ends later too.
    // (From the first start, not the keydown's time stamp: the browser starts an animation a frame or two after the
    // keydown, more on a busy host, and that is not the menu's.)
    await inPage(page, (id) => {
      const sec = document.querySelector(`[data-copy="${id}"]`);
      const C = window.__copy;
      C.openAnims = new Set();
      C.watching = true;
      const look = () => { if (!C.watching) return; for (const a of document.getAnimations()) if (sec.contains(a.effect?.target)) C.openAnims.add(a); requestAnimationFrame(look); };
      addEventListener('keydown', look, { capture: true, once: true });
    }, c.o.id);
    await page.keyboard.press('Enter');
    await settle(page, c.o.id);
    const opening = await inPage(page, () => {
      const C = window.__copy;
      C.watching = false;
      const all = [...C.openAnims].map((a) => ({ start: a.startTime ?? document.timeline.currentTime, len: a.effect.getComputedTiming().endTime / Math.abs(a.playbackRate || 1) }));
      const t0 = Math.min(...all.map((a) => a.start));
      return { n: all.length, end: all.length ? Math.max(...all.map((a) => a.start + a.len - t0)) : 0 };
    });
    if (TIMING) console.log(`opening ${c.o.id} ${n} items: ${opening.n} animations, the last ends at ${Math.round(opening.end)} ms`);
    // The whole opening (the last item's delay and its own run) fits the spec's duration, however many items.
    if (c.o.spec.durationMs > 0 && !opening.n) P.push(`its spec gives its opening ${c.o.spec.durationMs} ms, yet nothing plays when it opens`);
    if (opening.end > c.o.spec.durationMs + 1) P.push(`with ${n} items its opening lasts ${Math.round(opening.end)} ms (its last animation ends then), past its spec.durationMs ${c.o.spec.durationMs}`);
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
    const at = () => inPage(page, () => [...document.querySelectorAll('#copy [role="menuitem"]')].indexOf(document.activeElement));
    await page.keyboard.press('ArrowDown');
    const wrapDown = await at();
    if (wrapDown !== 0) P.push(`ArrowDown on the last item moves focus to item ${wrapDown + 1}, not back to the first (it does not wrap)`);
    await page.keyboard.press('ArrowUp');
    const wrapUp = await at();
    if (wrapUp !== n - 1) P.push(`ArrowUp on the first item moves focus to item ${wrapUp + 1}, not to the last, ${n} (it does not wrap)`);
    await page.keyboard.press('Home');
    const home = await at();
    if (home !== 0) P.push(`Home moves focus to item ${home + 1}, not 1`);
    // After it closes: closed, the menu hidden, and focus (where it must come back) on the button by the copy's focus().
    const closed = (how, { focusBack = true } = {}) => inPage(page, () => {
      const b = document.querySelector('#copy [aria-haspopup="menu"]');
      const m = document.getElementById(b.getAttribute('aria-controls'));
      const a = document.activeElement;
      return { back: a === b, body: a === document.body || !a, inMenu: m.contains(a), what: a?.outerHTML.slice(0, 60), byCall: window.__copy.focusCalls.some((f) => f.el === b), expanded: b.getAttribute('aria-expanded'), shows: m.checkVisibility({ opacityProperty: true, visibilityProperty: true }) };
    }).then((r) => {
      const out = [];
      if (r.expanded !== 'false') out.push(`${how} does not close it (aria-expanded ${r.expanded})`);
      else if (r.shows) out.push(`after ${how} the menu still shows`);
      if (focusBack) {
        if (r.body) out.push(`after ${how}, focus landed on <body>`);
        else if (!r.back) out.push(`after ${how}, focus is not back on the button (it is on ${r.what})`);
        else if (!r.byCall) out.push(`after ${how}, focus came back to the button without a focus() call from the copy`);
      } else if (r.body || r.inMenu) out.push(`after ${how}, focus is ${r.body ? 'on <body>' : 'still inside the closed menu'}`);
      return out;
    });
    await inPage(page, () => { window.__copy.focusCalls = []; });
    await page.keyboard.press('Escape');
    await settle(page, c.o.id);
    P.push(...await closed('Escape'));
    // Open it again (from the keyboard, or with a click), first closing what a fault left open.
    const expanded = () => inPage(page, () => document.querySelector('#copy [aria-haspopup="menu"]').getAttribute('aria-expanded'));
    const reopen = async (how) => {
      if ((await expanded()) === 'true') { await page.focus('#copy [aria-haspopup="menu"]'); await page.click('#copy [aria-haspopup="menu"]'); await settle(page, c.o.id); }
      if ((await expanded()) === 'true') return false;
      if (how === 'key') { await page.focus('#copy [aria-haspopup="menu"]'); await page.keyboard.press('Enter'); } else await page.click('#copy [aria-haspopup="menu"]');
      await settle(page, c.o.id);
      return (await expanded()) === 'true';
    };
    // Tab out of the open menu: it closes and focus moves on to the next control.
    if (!(await reopen('key'))) return [...P, 'Enter on the button does not open it again'];
    await page.keyboard.press('Tab');
    await settle(page, c.o.id);
    P.push(...await closed('Tab from an item', { focusBack: false }));
    // A press outside it closes it (focus goes where the person pressed: not back to the button).
    if (!(await reopen('click'))) return [...P, 'a click on the button does not open it'];
    const outside = await inPage(page, () => { const r = document.getElementById('host-head').getBoundingClientRect(); return [Math.round(r.right - 4), Math.round(r.top + r.height / 2)]; });
    await page.mouse.click(outside[0], outside[1]);
    await settle(page, c.o.id);
    P.push(...await closed('a press outside it', { focusBack: false }).then((x) => x.filter((m) => !/focus is on <body>/.test(m))));
    // Picking an item with the mouse closes it, and focus goes back to the button.
    if (!(await reopen('click'))) return [...P, 'a click on the button does not open it'];
    await inPage(page, () => { window.__copy.focusCalls = []; });
    await page.click('#copy [role="menuitem"] >> nth=1');
    await settle(page, c.o.id);
    P.push(...await closed('picking an item'));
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

/** The ids a group names that are not options of the catalogue (a renamed or dropped option), as `group: id`. */
const missingGroupIds = (groups) => groups.flatMap(([name, ids]) => ids.filter((id) => !COPIES.has(id)).map((id) => `${name}: ${id}`));

describe('copy alone: three options and a logo on one page', { concurrency: CONCURRENCY }, () => {
  test('every option a group names is in the catalogue (a missing one fails; it is not dropped from the group)', () => {
    assert.deepEqual(missingGroupIds(GROUPS), []);
    assert.deepEqual(missingGroupIds([['planted', ['h-viewer-settle', 'planted-no-such-option']]]), ['planted: planted-no-such-option'], 'planted: a group naming an option that does not exist is caught');
  });
  for (const [name, ids] of GROUPS) {
    if (ONLY && !ids.some((id) => ONLY.has(id))) continue;
    for (const as of ['classic', 'module']) {
      test(`${name}, as ${as} scripts`, async () => {
        assert.deepEqual(missingGroupIds([[name, ids]]), [], 'the group names options that exist');
        const P = await groupProblems(ids.map((id) => COPIES.get(id)), as);
        assert.deepEqual(P, [], report(`${name} (${as})`, P));
      });
    }
  }
});

// ---------------------------------------------------------------------------------------------------------------
// What a script really moves, measured per frame, against spec.travelPx (+1 px)
// ---------------------------------------------------------------------------------------------------------------
/**
 * In the page: resolve once nothing animates and the box of `sel` has held still for 6 frames in a row, or after `max`
 * ms (then `timedOut`). How long a move lasts is the option's: a fixed wait would cut a long or late one short.
 */
const quiet = (page, sel, max = 4000) => inPage(page, ({ sel, max }) => new Promise((ok) => {
  const el = document.querySelector(sel);
  const copy = document.getElementById('copy'); // only what moves in the copy counts, not the host page
  const t0 = performance.now();
  let still = 0;
  let last = '';
  const frame = () => {
    const r = el.getBoundingClientRect();
    const key = [r.left, r.top, r.right, r.bottom].map((v) => v.toFixed(2)).join();
    const busy = document.getAnimations().some((a) => a.playState === 'running' && copy.contains(a.effect?.target));
    still = !busy && key === last ? still + 1 : 0;
    last = key;
    if (still >= 6) return ok({ timedOut: false, ms: Math.round(performance.now() - t0) });
    if (performance.now() - t0 > max) return ok({ timedOut: true, ms: Math.round(performance.now() - t0) });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}), { sel, max });

/**
 * Sample the box of `sel` every frame while `act` runs and after it, until nothing animates (at most `max` ms); the
 * largest edge travel from the first box.
 */
async function travel(page, sel, act, { max = 4000 } = {}) {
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
  const q = await quiet(page, sel, max);
  return inPage(page, (q) => {
    const C = window.__copy;
    C.sampling = false;
    const [b0] = C.boxes;
    let edge = 0;
    let centre = 0;
    for (const b of C.boxes) {
      edge = Math.max(edge, ...[0, 1, 2, 3].map((i) => Math.abs(b[i] - b0[i])));
      centre = Math.max(centre, Math.hypot(b[4] - b0[4], b[5] - b0[5]));
    }
    return { edge: +edge.toFixed(2), centre: +centre.toFixed(2), frames: C.boxes.length, settled: !q.timedOut, ms: q.ms };
  }, q);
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
      t = await travel(page, m.sel, () => page.keyboard.press('End'));
    } else {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await quiet(page, m.sel);
      t = await travel(page, m.sel, async () => {
        const [x, y] = m.how === 'corner' ? [box.x + box.width - 1, box.y + box.height - 1] : [box.x + box.width - 1, box.y + box.height / 2];
        await page.mouse.move(x, y, { steps: 12 });
      });
    }
    if (process.env.COPY_TIMING) console.log(`travel ${c.o.id} ${JSON.stringify(t)}`);
    return { travel: t[m.measure], settled: t.settled, ms: t.ms, errs };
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
      assert.ok(r.settled, `${id}: still moving ${r.ms} ms after the pointer (or key) stopped`);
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

/**
 * A small modal dialog. `back`: how focus goes back when it closes: 'call' (the copy calls focus() on what had focus,
 * or the opener when that was <body>), 'native' (left to the browser's own restore) or 'active' (whatever had focus,
 * <body> after a mouse press that left it there). `closeMs`: how long its close waits, a number, or 'motion' (150 ms,
 * none under reduced motion). `backdrop`: a press on the backdrop closes it. `tabbable`, `opens`: its opener is in the
 * tab order, and opens it.
 */
const DLG = (id, { back = 'call', closeMs = 'motion', backdrop = true, tabbable = true, opens = true, closeButton = true, fullScreen = false, exitFade = false } = {}) => planted(id, {
  kind: 'dialogs-menus',
  css: lines('.x-dlg { padding: 16px; } .x-dlg::backdrop { background: rgb(0 0 0 / 0.3); }',
    // fullScreen: the dialog covers the window, as a picture viewer does (no backdrop shows).
    fullScreen ? '.x-dlg { inset: 0; inline-size: 100vw; block-size: 100vh; max-inline-size: none; max-block-size: none; margin: 0; box-sizing: border-box; border: 0; }' : '',
    // exitFade: closed at once, yet it still paints for 100 ms while display and overlay play out (reduced motion too).
    exitFade ? '.x-dlg:not([open]), .x-dlg:not([open])::backdrop { opacity: 0; transition: opacity 100ms linear, display 100ms allow-discrete, overlay 100ms allow-discrete; }' : ''),
  js: lines(
    `// <button type="button" id="x-open" aria-haspopup="dialog" aria-controls="x-dlg"${tabbable ? '' : ' tabindex="-1"'}>Open</button>`,
    '// <dialog class="x-dlg" id="x-dlg"><p>Sample text</p><button type="button" data-close>Close</button></dialog>',
    '{',
    "  const opener = document.querySelector('#x-open');",
    "  const dlg = document.getElementById('x-dlg');",
    "  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';",
    '  let from = opener;',
    opens ? "  opener.addEventListener('click', () => { const a = document.activeElement; from = back === 'active' ? a : a && a !== document.body ? a : opener; dlg.showModal(); });".replace("back === 'active'", String(back === 'active')) : '  // the opener opens nothing',
    `  const close = () => setTimeout(() => dlg.close(), ${closeMs === 'motion' ? 'reduce() ? 0 : 150' : closeMs});`,
    "  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });",
    closeButton ? "  dlg.querySelector('[data-close]').addEventListener('click', close);" : '  // its Close button does nothing',
    backdrop ? "  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });" : '  // a press on the backdrop does nothing',
    back === 'native' ? '  // focus back is left to the browser' : "  dlg.addEventListener('close', () => from.focus());",
    '}'),
});
const DIALOG = (closeFocus) => DLG(`planted-dialog-${closeFocus ? 'sound' : 'native'}`, { back: closeFocus ? 'call' : 'native' });

/** A popover under its button; `hideMs`: how long it still shows after closing, a number, or 'motion' (none under reduced motion). */
const POPOVER = (id, hideMs = 'motion') => planted(id, {
  kind: 'dialogs-menus',
  css: '.x-pop-panel { display: none; padding: 8px; border: 1px solid; } .x-pop-panel[data-shown] { display: block; }',
  js: lines(
    '// <div class="x-pop"><button type="button" id="x-pop-b" aria-haspopup="dialog" aria-expanded="false" aria-controls="x-pop-p">Info</button>',
    '// <div class="x-pop-panel" id="x-pop-p" role="dialog" aria-label="Info"><p>Sample text</p><button type="button" data-close>Close</button></div></div>',
    '{',
    "  const b = document.querySelector('#x-pop-b');",
    "  const p = document.getElementById(b.getAttribute('aria-controls'));",
    "  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';",
    '  let hide;',
    "  const open = () => { clearTimeout(hide); b.setAttribute('aria-expanded', 'true'); p.toggleAttribute('data-shown', true); p.querySelector('button').focus(); };",
    `  const close = () => { b.setAttribute('aria-expanded', 'false'); b.focus(); hide = setTimeout(() => p.removeAttribute('data-shown'), ${hideMs === 'motion' ? 'reduce() ? 0 : 150' : hideMs}); };`,
    "  b.addEventListener('click', () => (b.getAttribute('aria-expanded') === 'true' ? close() : open()));",
    "  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });",
    "  p.querySelector('[data-close]').addEventListener('click', close);",
    '}'),
});

/** A viewer whose picture comes from a slow line (400 ms); `fade`: once it arrives it fades in over 400 ms, under reduced motion too. */
/**
 * `sized`: the viewer's picture has its size before it loads (a box at once) and shows once loaded, at once.
 * `href`: what the link opens (a file that is no picture never loads).
 */
const SLOW_VIEWER = (id, fade, { sized = false, href = 'slow-big.svg' } = {}) => planted(id, {
  kind: 'images-viewer',
  css: lines('.x-imv img { display: block; }', fade ? '.x-imv img { opacity: 0; transition: opacity 400ms; } .x-imv img.is-in { opacity: 1; }' : '',
    sized ? '.x-imv img { inline-size: 320px; block-size: 214px; } .x-imv img:not(.is-in) { visibility: hidden; }' : ''),
  js: lines(
    `// <a href="${href}" data-x-imv><img src="small.webp" width="120" height="80" alt="A picture"></a>`,
    '{',
    "  const dlg = Object.assign(document.createElement('dialog'), { className: 'x-imv' });",
    "  const img = Object.assign(document.createElement('img'), { alt: '' });",
    "  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Close' });",
    '  dlg.append(img, close);',
    '  document.body.append(dlg);',
    '  let from;',
    fade || sized ? "  img.addEventListener('load', () => img.classList.add('is-in'));" : '',
    "  for (const a of document.querySelectorAll('a[data-x-imv]')) a.addEventListener('click', (e) => { e.preventDefault(); from = a; img.src = a.href; dlg.showModal(); close.focus(); });",
    "  close.addEventListener('click', () => dlg.close());",
    "  dlg.addEventListener('cancel', (e) => { e.preventDefault(); dlg.close(); });",
    "  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });",
    "  dlg.addEventListener('close', () => from?.focus());",
    '}'),
});

/**
 * A disclosure: a button with aria-expanded that shows a panel. `controls`: 'panel' (aria-controls names the panel
 * beside it), 'none' (no aria-controls), 'nowhere' (it names no element), 'around' (it names the box it sits in:
 * opens in place).
 */
const EXPANDER = (id, controls) => planted(id, {
  kind: 'dialogs-menus',
  css: `.${id}-panel[hidden] { display: none; }`,
  js: lines(
    `// <div class="${id}" id="${id}-box"><button type="button" aria-expanded="false"${{ panel: ` aria-controls="${id}-p"`, none: '', nowhere: ' aria-controls="nope"', around: ` aria-controls="${id}-box"` }[controls]}>More</button><div class="${id}-panel" id="${id}-p" hidden><p>Sample text</p><button type="button" data-close>Close</button></div></div>`,
    '{',
    `  const b = document.querySelector('.${id} > button');`,
    `  const p = document.getElementById('${id}-p');`,
    "  const set = (on) => { p.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) p.querySelector('button').focus(); else b.focus(); };",
    "  b.addEventListener('click', () => set(p.hidden));",
    "  p.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });",
    "  p.querySelector('[data-close]').addEventListener('click', () => set(false));",
    '}'),
});

/** A form field whose input has `css` (its border, fill and text colour). */
const FIELD = (id, css) => planted(id, {
  kind: 'form-feedback', trigger: ['focus'],
  css: `.${id} input { padding: 4px 6px; ${css} }`,
  js: `// <label class="${id}">Email <input type="email"></label>`,
});

/**
 * A menu under its button. Faults: `noWrap` (ArrowDown and ArrowUp stop at the ends), `noTab` (Tab leaves it open),
 * `noOutside` (a press outside leaves it open), `noPick` (an item does nothing), `pickNoFocus` (an item closes it,
 * focus left where it falls), `items` (a CSS animation on each item, delayed by its --dm-i).
 */
const MENU = (css, { noWrap = false, noTab = false, noOutside = false, noPick = false, pickNoFocus = false, items = '@keyframes x-open { from { opacity: 0; } } .x-menu:not([hidden]) { animation: x-open 100ms both; }', scriptStagger = 0 } = {}) => planted('planted-menu', {
  kind: 'dialogs-menus',
  css: lines('.x-wrap { position: relative; display: inline-block; }', '.x-menu { position: absolute; left: 0; margin: 0; padding: 4px; list-style: none; background: #fff; }', '.x-menu[hidden] { display: none; }', items,
    scriptStagger ? '.x-menu [role="menuitem"] { opacity: 0; } .x-menu [role="menuitem"].is-in { opacity: 1; transition: opacity 80ms; }' : '', css),
  js: lines(
    '// <div class="x-wrap">',
    '//   <button type="button" id="x-menu-button" aria-haspopup="menu" aria-expanded="false" aria-controls="x-menu">Actions</button>',
    '//   <ul class="x-menu" id="x-menu" role="menu" hidden><li role="none"><button type="button" role="menuitem" tabindex="-1" style="--dm-i: 0">…</button></li>…</ul>',
    '// </div>',
    '// It opens below its button and does not flip at the viewport edge.',
    '{',
    "  const b = document.querySelector('#x-menu-button');",
    "  const m = document.getElementById(b.getAttribute('aria-controls'));",
    "  const items = () => [...m.querySelectorAll('[role=menuitem]')];",
    "  const set = (on, refocus = true) => { m.hidden = !on; b.setAttribute('aria-expanded', String(on)); if (on) items()[0].focus(); else if (refocus) b.focus(); };",
    // scriptStagger: each item is shown by a timer, `scriptStagger` ms after the one before (a stagger made in script).
    scriptStagger ? `  b.addEventListener('click', () => setTimeout(() => { if (!m.hidden) items().forEach((it, k) => { it.classList.remove('is-in'); setTimeout(() => it.classList.add('is-in'), 20 + k * ${scriptStagger}); }); }));` : '',
    "  b.addEventListener('click', () => set(m.hidden));",
    "  m.addEventListener('keydown', (e) => {",
    "    const all = items(); const at = all.indexOf(document.activeElement);",
    "    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key];",
    "    if (e.key === 'Escape') return set(false);",
    noTab ? '' : "    if (e.key === 'Tab') return setTimeout(() => set(false, false));",
    `    if (to !== undefined) { e.preventDefault(); all[${noWrap ? 'Math.max(0, Math.min(all.length - 1, to))' : '(to + all.length) % all.length'}].focus(); }`,
    '  });',
    noOutside ? '' : "  document.addEventListener('pointerdown', (e) => { if (!m.hidden && !m.contains(e.target) && !b.contains(e.target)) set(false, false); });",
    noPick ? '' : `  m.addEventListener('click', (e) => { if (e.target.closest('[role=menuitem]')) set(false${pickNoFocus ? ', false' : ''}); });`,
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

  test('focus back after a mouse open from <body>, its Close button and its backdrop: each fault fails, the sound dialog passes', async () => {
    const ctx = await context();
    try {
      const cases = [
        [DLG('x-dlg-sound'), null],
        [DLG('x-dlg-active', { back: 'active' }), /after its Close button \(opened with the mouse, focus on <body>\), focus landed on <body>/],
        [DLG('x-dlg-nobackdrop', { backdrop: false }), /a press on its backdrop at \(\d+, \d+\) \(opened with the mouse, focus on <body>\) did not close it/],
        [DLG('x-dlg-untabbable', { tabbable: false }), /its opener is not reached by Tab/],
        [DLG('x-dlg-opensnothing', { opens: false }), /Enter on its opener did not open it/],
      ];
      for (const [c, want] of cases) {
        const { page, close } = await openCopy(ctx, [c]);
        const P = await focusReturn(page, c);
        if (want) assert.match(P.join('\n'), want, c.o.id);
        else assert.deepEqual(P, [], c.o.id);
        await close();
      }
    } finally {
      await ctx.close();
    }
  });

  test('under reduced motion, closing late, focus left to the browser, or a panel that still shows 50 ms after Escape fails; the sound twins pass', async () => {
    const ctx = await context({ ...DESKTOP, reducedMotion: 'no-preference' });
    const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
    try {
      const both = async (c) => { const P = []; await reducedChecks(rctx, c, 'light', 'media', P); await reducedChecks(ctx, c, 'light', 'data-motion', P); return P; };
      assert.deepEqual(await both(DLG('x-rdlg-sound')), []);
      assert.deepEqual(await both(POPOVER('x-rpop-sound')), []);
      const late = (await both(DLG('x-rdlg-late', { closeMs: 300 }))).join('\n');
      assert.match(late, /under prefers-reduced-motion: Escape did not close it within 50 ms/);
      assert.match(late, /under html\[data-motion="reduce"\]: Escape did not close it within 50 ms/);
      assert.match((await both(DLG('x-rdlg-native', { back: 'native' }))).join('\n'), /50 ms after Escape, focus came back to the opener without a focus\(\) call from the copy/);
      assert.match((await both(POPOVER('x-rpop-lingers', 300))).join('\n'), /50 ms after Escape it still shows \(div\.x-pop-panel\)/);
    } finally {
      await ctx.close();
      await rctx.close();
    }
  });

  test('a picture on a slow line is waited for before the 50 ms (S1); a fade that still runs once it arrives fails', async () => {
    const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
    try {
      const run = async (c, opts) => { const P = []; await reducedChecks(rctx, c, 'light', 'media', P, opts); return P; };
      assert.deepEqual(await run(SLOW_VIEWER('x-slow-sound', false)), [], 'it is at its end state once its picture is in');
      assert.match((await run(SLOW_VIEWER('x-slow-sound-nowait', false), { waitImages: false })).join('\n'), /not at its end state 50 ms after letting go/, 'without the wait, the same sound viewer would fail: the wait is what S1 adds');
      assert.match((await run(SLOW_VIEWER('x-slow-fade', true))).join('\n'), /still running 50 ms after|not at its end state 50 ms after/);
    } finally {
      await rctx.close();
    }
  });

  test('a field border under 3:1 fails on the host where it is faint, a fill is no border, and the sound field passes on both hosts', async () => {
    const ctx = await context();
    try {
      const run = async (c) => { const P = []; for (const theme of ['light', 'dark']) await fieldChecks(ctx, c, theme, P); return P; };
      assert.deepEqual(await run(FIELD('x-field-sound', 'border: 1px solid #8a8f98; background: transparent; color: inherit;')), []);
      const faint = await run(FIELD('x-field-faint-light', 'border: 1px solid #cccccc; background: transparent; color: inherit;'));
      assert.match(faint.join('\n'), /light host: input border 1\.\d+:1/);
      assert.doesNotMatch(faint.join('\n'), /dark host/, 'on the dark host the same border is clear');
      const dark = await run(FIELD('x-field-faint-dark', 'border: 1px solid #444444; background: transparent; color: inherit;'));
      assert.match(dark.join('\n'), /dark host: input border 1\.\d+:1/);
      assert.doesNotMatch(dark.join('\n'), /light host/);
      assert.match((await run(FIELD('x-field-fill', 'border: 0; background: #555; color: #fff;'))).join('\n'), /light host: input has no border, outline or box-shadow ring/, 'a dark fill on the light page no longer stands in for the border');
    } finally {
      await ctx.close();
    }
  });

  test('a menu that does not wrap, stays open on Tab, a press outside or a pick, or loses focus on a pick fails; a long stagger fails at nine items', async () => {
    const sound = MENU('.x-menu { top: 100%; }');
    assert.deepEqual(await menuProblems(sound, 9), [], 'the sound menu passes with nine items');
    const cases = [
      [{ noWrap: true }, /ArrowDown on the last item moves focus to item 4, not back to the first \(it does not wrap\)[\s\S]*ArrowUp on the first item/],
      [{ noTab: true }, /Tab from an item does not close it/],
      [{ noOutside: true }, /a press outside it does not close it/],
      [{ noPick: true }, /picking an item does not close it/],
      [{ pickNoFocus: true }, /after picking an item, focus (landed on <body>|is not back on the button)/],
    ];
    const got = await Promise.all(cases.map(([f]) => menuProblems(MENU('.x-menu { top: 100%; }', f), 4)));
    cases.forEach(([f, want], k) => assert.match(got[k].join('\n'), want, JSON.stringify(f)));
    // Each item 80 ms, item k delayed 30 ms a step: uncapped the ninth ends at 320 ms; capped at the third, at 140 ms.
    const stagger = (cap) => MENU('.x-menu { top: 100%; }', { items: `@keyframes x-in { from { opacity: 0; } } .x-menu:not([hidden]) [role="menuitem"] { animation: x-in 80ms both; }\n${Array.from({ length: 8 }, (_, k) => `.x-menu li:nth-child(${k + 2}) [role="menuitem"] { animation-delay: ${Math.min(k + 1, cap) * 30}ms; }`).join('\n')}` });
    assert.match((await menuProblems(stagger(8), 9)).join('\n'), /with 9 items its opening lasts 320 ms .* past its spec\.durationMs 140/);
    assert.deepEqual(await menuProblems(stagger(2), 9), [], 'a stagger capped at the third item fits 140 ms');
  });

  test('the options exempt from the close checks are exactly new-viewer-step and new-viewer-expand, each with why', () => {
    assert.deepEqual([...EXEMPT.keys()].sort(), ['new-viewer-expand', 'new-viewer-step']);
    assert.equal(EXEMPT.get('new-viewer-step').opens, 'nothing');
    assert.equal(EXEMPT.get('new-viewer-expand').opens, 'in place');
    for (const [id, e] of EXEMPT) {
      assert.ok(OPENS.has(COPIES.get(id)?.o.kind), `${id} is an option of an opening kind`);
      assert.match(e.why, /^opens (nothing|in place): .{20,}/, `${id} says why`);
    }
  });

  test('whether it opens is seen in the page: one that opens only in place, a dangling aria-expanded, or an exempt id that opens a panel fails', async () => {
    const ctx = await context();
    try {
      const cases = [
        [EXPANDER('x-exp-sound', 'panel'), null],
        [EXPANDER('x-exp-around', 'around'), /opened it only in place \(its panel holds its opener\); only new-viewer-expand may do that/],
        [EXPANDER('x-exp-none', 'none'), /has aria-expanded="true" but names no panel/],
        [EXPANDER('x-exp-nowhere', 'nowhere'), /has aria-expanded="true" but names no panel/],
        [DLG('new-viewer-step'), /opened a panel, yet EXEMPT says it opens nothing: .*take it out of EXEMPT/],
      ];
      for (const [c, want] of cases) {
        const { page, close } = await openCopy(ctx, [c]);
        const P = await focusReturn(page, c);
        if (want) assert.match(P.join('\n'), want, c.o.id);
        else assert.deepEqual(P, [], c.o.id);
        await close();
      }
    } finally {
      await ctx.close();
    }
  });

  test('a full-screen dialog has no backdrop to press, so it closes by Close and Escape; one whose Close does nothing fails', async () => {
    const ctx = await context();
    try {
      const run = async (c) => { const { page, close } = await openCopy(ctx, [c]); const P = await focusReturn(page, c); await close(); return P; };
      assert.deepEqual(await run(DLG('x-full-sound', { fullScreen: true, backdrop: false })), [], 'no backdrop shows, so no backdrop press is asked for');
      assert.match((await run(DLG('x-full-noclose', { fullScreen: true, backdrop: false, closeButton: false }))).join('\n'), /its Close button \(opened with the mouse, focus on <body>\) did not close it/);
      assert.match((await run(DLG('x-small-nobackdrop', { backdrop: false }))).join('\n'), /a press on its backdrop at .* did not close it/, 'a dialog that leaves the window uncovered shows a backdrop, and must close on it');
    } finally {
      await ctx.close();
    }
  });

  test('kit-image-viewer (its dialog comes from motion-kit.js) gets the close checks: the kit with its focus() taken out fails, the kit passes', async () => {
    const c = COPIES.get('kit-image-viewer');
    const line = '    a.focus({ preventScroll: true });\n';
    assert.ok(KIT_JS.includes(line), 'the kit viewer gives focus back with a.focus()');
    for (const [kit, want] of [[KIT_JS, null], [KIT_JS.replace(line, '    // focus back left to the browser\n'), /after Escape, focus came back to the opener without a focus\(\) call|focus landed on <body>/]]) {
      const ctx = await context(DESKTOP, { kit });
      try {
        const { page } = await openCopy(ctx, [c]);
        const P = await focusReturn(page, c);
        if (want) assert.match(P.join('\n'), want);
        else assert.deepEqual(P, []);
      } finally {
        await ctx.close();
      }
    }
  });

  test('under reduced motion a dialog that closes at once but still paints for 100 ms (display/overlay allow-discrete) fails, on the planted dialog and on new-dm-dialog-fade', async () => {
    const ctx = await context({ ...DESKTOP, reducedMotion: 'no-preference' });
    const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
    try {
      const both = async (c) => { const P = []; await reducedChecks(rctx, c, 'light', 'media', P); await reducedChecks(ctx, c, 'light', 'data-motion', P); return P.join('\n'); };
      const lingers = await both(DLG('x-rdlg-lingers', { exitFade: true }));
      assert.match(lingers, /under prefers-reduced-motion: 50 ms after Escape it still shows \(dialog\.x-dlg\)/);
      assert.match(lingers, /under html\[data-motion="reduce"\]: 50 ms after Escape, \d+ animation\(s\) still run in it/);
      // The reviewer's plant on the real option: the same exit, added to its CSS under both reduce switches.
      const real = COPIES.get('new-dm-dialog-fade');
      const T = 'transition: opacity 100ms linear, display 100ms allow-discrete, overlay 100ms allow-discrete;';
      const plantCss = `${real.css}\n@media (prefers-reduced-motion: reduce) { .dm-fade:not([data-open]), .dm-fade:not([data-open])::backdrop { ${T} } }\nhtml[data-motion="reduce"] .dm-fade:not([data-open]), html[data-motion="reduce"] .dm-fade:not([data-open])::backdrop { ${T} }`;
      assert.equal(await both(real), '', 'new-dm-dialog-fade as it is passes');
      assert.match(await both({ ...real, css: plantCss }), /50 ms after Escape (it still shows|\d+ animation\(s\) still run in it)/);
    } finally {
      await ctx.close();
      await rctx.close();
    }
  });

  test('a sized picture is waited for until it has loaded, not just until it has a box; one that never loads is reported', async () => {
    const rctx = await context({ ...DESKTOP, reducedMotion: 'reduce' });
    try {
      const run = async (c, opts) => { const P = []; await reducedChecks(rctx, c, 'light', 'media', P, opts); return P.join('\n'); };
      assert.equal(await run(SLOW_VIEWER('x-sized-sound', false, { sized: true })), '', 'a sized picture that shows once loaded is at its end state then');
      assert.match(await run(SLOW_VIEWER('x-sized-box', false, { sized: true }), { waitImages: 'box' }), /not at its end state 50 ms after letting go/, 'waiting for a box only, the same sound viewer would fail');
      assert.match(await run(SLOW_VIEWER('x-never', false, { href: 'notes.txt' })), /its pictures did not load within 2000 ms \(.*notes\.txt\)/);
    } finally {
      await rctx.close();
    }
  });

  test('a menu whose stagger is made with timers is timed from the keydown; a menu with a duration that plays nothing fails', async () => {
    const P = (await menuProblems(MENU('.x-menu { top: 100%; }', { scriptStagger: 60 }), 9)).join('\n');
    assert.match(P, /with 9 items its opening lasts (5\d\d|6\d\d) ms .* past its spec\.durationMs 140/, 'the ninth item starts 500 ms in and runs 80 ms');
    assert.match((await menuProblems(MENU('.x-menu { top: 100%; }', { items: '' }), 4)).join('\n'), /its spec gives its opening 140 ms, yet nothing plays when it opens/);
  });

  test('a notice whose dismiss button shows but is out of the Tab order fails', async () => {
    const c = planted('planted-notice-untabbable', {
      kind: 'toasts-notices',
      css: '.x-notes2 { list-style: none; }',
      js: lines(
        '// <ul class="x-notes2" aria-live="polite"></ul>',
        "const list = document.querySelector('.x-notes2');",
        'export function notify(text) {',
        "  const li = document.createElement('li');",
        "  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '×', tabIndex: -1 });",
        "  close.setAttribute('aria-label', 'Dismiss');",
        "  close.addEventListener('click', () => li.remove());",
        '  li.append(text, close);',
        '  list.append(li);',
        '}',
        "window.__copyDrive = () => notify('Saved');"),
    });
    const ctx = await context();
    try {
      const { page } = await openCopy(ctx, [c]);
      assert.match((await noticeFocus(page, c)).join('\n'), /its dismiss button shows \(.*\) but Tab from the control before it never reaches it/);
    } finally {
      await ctx.close();
    }
  });

  test('a field ring drawn as a box-shadow or an outline counts; a faint one fails', async () => {
    const ctx = await context();
    try {
      const run = async (c) => { const P = []; for (const theme of ['light', 'dark']) await fieldChecks(ctx, c, theme, P); return P.join('\n'); };
      assert.equal(await run(FIELD('x-ring-shadow', 'border: 0; box-shadow: 0 0 0 1px #8a8f98; background: transparent; color: inherit;')), '');
      assert.equal(await run(FIELD('x-ring-outline', 'border: 0; outline: 1px solid #8a8f98; background: transparent; color: inherit;')), '');
      assert.match(await run(FIELD('x-ring-faint', 'border: 0; box-shadow: 0 0 0 1px #d0d0d0; background: transparent; color: inherit;')), /light host: input box-shadow 1\.\d+:1/);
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

  test('travel is sampled until nothing moves: a late move past the spec fails, a late move within it passes, one that never stops fails', async () => {
    const late = (id, px, extra = '') => planted(id, {
      trigger: ['hover', 'focus'],
      css: `.${id} { display: block; inline-size: 240px; block-size: 140px; border: 1px solid; transition: transform 200ms linear 900ms; } ${extra}`,
      js: lines(`// <a class="${id}" href="/cases/harbour">A case study</a>`, '{', `  for (const card of document.querySelectorAll('.${id}')) card.addEventListener('pointermove', (e) => { const r = card.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5; card.style.transform = \`translateX(\${x * 2 * ${px}}px)\`; });`, '}'),
    });
    const far = await measureMover(late('x-late-far', 12), { sel: '#copy .x-late-far', measure: 'edge', how: 'corner' });
    assert.ok(far.settled && far.travel > 10, `a move that starts 900 ms late is measured to its end (${far.travel} px after ${far.ms} ms); a fixed 900 ms window saw none of it`);
    const near = await measureMover(late('x-late-near', 3), { sel: '#copy .x-late-near', measure: 'edge', how: 'corner' });
    assert.ok(near.settled && near.travel > 2 && near.travel <= 4 + 1, `a late move within travelPx 4 passes (${near.travel} px)`);
    const spin = await measureMover(late('x-late-spin', 3, '@keyframes x-spin { to { rotate: 1turn; } } .x-late-spin { animation: x-spin 1s linear infinite; }'), { sel: '#copy .x-late-spin', measure: 'edge', how: 'corner' });
    assert.equal(spin.settled, false, 'a card that never stops moving is reported as still moving');
    const host = await measureMover(late('x-late-host', 3, '@keyframes x-pulse { to { opacity: 0.5; } } #host-head { animation: x-pulse 1s linear infinite alternate; }'), { sel: '#copy .x-late-host', measure: 'edge', how: 'corner' });
    assert.ok(host.settled, 'an endless animation on the host page, outside the copy, does not hold the measure');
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
