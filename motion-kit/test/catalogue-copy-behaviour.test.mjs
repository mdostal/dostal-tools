// What some options promise to do, checked on their copy alone (story motion-catalogue-release, AC2; the harness and
// host page of catalogue-copy.test.mjs, copy-harness.mjs). Each check works on what a person pastes (use.css, use.js,
// the markup its comment sketches) and calls only the copy's own code.
//  - A switch (role="switch" in its sketch) flips aria-checked from the keyboard (Space, then Enter) and on a click.
//  - A search field's Clear button empties the field and puts focus back in it, through the copy's own focus().
//  - A notice stack (it exports notify(text) or undoable(text, onUndo)): dismissing the newest from the keyboard sends
//    focus to the one before it, and dismissing the last sends it back to what sent them, each by the copy's own
//    focus(); the dismissed notices leave; the stack holds at most the cap its code sets.
//  - An undo notice's timer (WCAG 2.2.1): it holds while the pointer is on the notice and while focus is in it, Undo
//    calls back and focus goes back, and left alone it leaves after its spec.durationMs.
// Planted faults at the end show each check fails on a small option written to have the fault, and passes its twin.
// COPY_ONLY=<id,id> runs some options only.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CONCURRENCY, COPIES, OPTIONS, context, inPage, lines, openCopy, planted, settle, startBrowser, stopBrowser } from './copy-harness.mjs';

before(startBrowser);
after(stopBrowser);

const report = (id, P) => (P.length ? `${id}:\n  - ${P.join('\n  - ')}` : '');
/** Who has focus, and whether the copy's own focus() put it there (since focusCalls was last emptied). */
const focusNow = (page) => inPage(page, () => {
  const a = document.activeElement;
  return { body: !a || a === document.body, what: a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''} "${(a.getAttribute('aria-label') ?? a.textContent).trim().slice(0, 40)}"` : 'null', byCall: window.__copy.focusCalls.some((f) => f.el === a), id: a?.id ?? '', label: a?.getAttribute('aria-label') ?? '' };
});
const clearCalls = (page) => inPage(page, () => { window.__copy.focusCalls = []; });
/** Wait (bounded) until `fn` is true in the page; returns whether it became true. */
const until = (page, fn, arg, timeout = 2000) => page.waitForFunction(fn, arg, { timeout, polling: 50 }).then(() => true, () => false);

// ---------------------------------------------------------------------------------------------------------------
// Switches
// ---------------------------------------------------------------------------------------------------------------
const SWITCH = '#copy [role="switch"]';
async function switchProblems(c) {
  const P = [];
  const ctx = await context();
  try {
    const { page, errs } = await openCopy(ctx, [c]);
    const checked = () => inPage(page, (s) => document.querySelector(s)?.getAttribute('aria-checked'), SWITCH);
    const start = await checked();
    if (start !== 'false' && start !== 'true') return [`its switch has no aria-checked ("${start}")`];
    const other = start === 'true' ? 'false' : 'true';
    await page.focus('#before');
    let on = false;
    for (let k = 0; k < 8 && !on; k++) { await page.keyboard.press('Tab'); on = await inPage(page, (s) => document.activeElement?.matches(s), SWITCH); }
    if (!on) return ['Tab from the control before it never reaches the switch'];
    await page.keyboard.press('Space');
    await settle(page, c.o.id);
    if ((await checked()) !== other) P.push(`Space on the switch leaves aria-checked "${await checked()}" (it should flip to "${other}")`);
    await page.keyboard.press('Enter');
    await settle(page, c.o.id);
    if ((await checked()) !== start) P.push(`Enter on the switch leaves aria-checked "${await checked()}" (it should flip back to "${start}")`);
    await page.click(SWITCH);
    await settle(page, c.o.id);
    if ((await checked()) !== other) P.push(`a click on the switch leaves aria-checked "${await checked()}" (it should flip to "${other}")`);
    if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
  } finally {
    await ctx.close();
  }
  return P;
}

// ---------------------------------------------------------------------------------------------------------------
// Search: Clear
// ---------------------------------------------------------------------------------------------------------------
const CLEAR = 'button:is([data-clear], [aria-label^="Clear" i])';
async function clearProblems(c) {
  const P = [];
  const ctx = await context();
  try {
    const { page, errs } = await openCopy(ctx, [c]);
    const field = `[data-copy="${c.o.id}"] input`;
    await page.click(field);
    await page.keyboard.type('sam', { delay: 5 });
    await settle(page, c.o.id);
    const clear = `[data-copy="${c.o.id}"] ${CLEAR}`;
    const usable = await inPage(page, (s) => { const b = document.querySelector(s); const r = b?.getBoundingClientRect(); return !!b && !b.closest('[inert]') && r.width > 0 && r.height > 0; }, clear);
    if (!usable) return ['with text in the field, its Clear button does not show (or is inert)'];
    await page.keyboard.press('Tab');
    const onClear = await inPage(page, (s) => document.activeElement?.matches(s), clear);
    if (!onClear) P.push('Tab from the field does not reach its Clear button');
    await page.focus(clear);
    await clearCalls(page);
    await page.keyboard.press('Enter');
    await settle(page, c.o.id);
    const r = await inPage(page, (s) => ({ value: document.querySelector(s).value, inField: document.activeElement === document.querySelector(s), byCall: window.__copy.focusCalls.some((f) => f.el === document.querySelector(s)), body: document.activeElement === document.body }), field);
    if (r.value !== '') P.push(`Clear leaves "${r.value}" in the field`);
    if (r.body) P.push('after Clear, focus landed on <body>');
    else if (!r.inField) P.push('after Clear, focus is not back in the field');
    else if (!r.byCall) P.push('after Clear, focus is in the field without a focus() call from the copy');
    if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
  } finally {
    await ctx.close();
  }
  return P;
}

// ---------------------------------------------------------------------------------------------------------------
// Notices: the dismiss chain and the cap
// ---------------------------------------------------------------------------------------------------------------
/** The function a notice copy exports, and the call to make one notice with `text` (an undo notice gets a callback). */
const noticeCall = (js = '') => {
  const name = js.match(/export function (notify|undoable)\b/)?.[1];
  if (!name) return null;
  return name === 'undoable' ? "(t) => undoable(t, () => { window.__copyUndone = (window.__copyUndone ?? 0) + 1; })" : '(t) => notify(t)';
};
/** The cap a notice copy's code sets: `const MAX = n`, or `shown().length > n` (past it the oldest leaves). */
const capOf = (js = '') => Number(js.match(/\bMAX\s*=\s*(\d+)/)?.[1] ?? js.match(/\.length\s*>\s*(\d+)\)\s*(?:dismiss|leaves)/)?.[1] ?? NaN);
/** The copy with one more line of your code: window.__copyNotify(text) sends a notice through its own export. */
const withNotify = (c) => ({ ...c, glue: { ...c.glue, post: `${c.glue.post ?? ''}\nwindow.__copyNotify = ${noticeCall(c.js)};` } });

/** In the page: the notices that show (not leaving) in the copy's list, by their text. */
const NOTICES = (id) => {
  const sec = document.querySelector(`[data-copy="${id}"]`);
  const list = sec.querySelector('[aria-live], [role="log"], [role="status"]') ?? sec;
  return [...list.children].filter((li) => !li.inert && !li.classList.contains('is-leaving')).map((li) => li.querySelector('p')?.textContent ?? li.textContent.trim());
};
/** The dismiss button of the notice that reads `text`. */
const dismissOf = (page, id, text) => page.locator(`[data-copy="${id}"] li`).filter({ hasText: text }).locator('button:is([aria-label^="Dismiss" i], [aria-label^="Close" i])').first();
/** Whether focus is on a button inside the notice that reads `text`. */
const onNoticeOf = (page, text) => inPage(page, (text) => !!document.activeElement?.closest('li')?.textContent.includes(text) && document.activeElement.matches('button'), text);

async function chainProblems(c) {
  const P = [];
  const id = c.o.id;
  const ctx = await context();
  try {
    const { page, errs } = await openCopy(ctx, [withNotify(c)]);
    const shown = () => inPage(page, NOTICES, id);
    await page.focus('#before');
    await inPage(page, () => { window.__copyNotify('Alpha'); window.__copyNotify('Beta'); });
    await settle(page, id);
    if (JSON.stringify(await shown()) !== '["Alpha","Beta"]') return [`after notify('Alpha') and notify('Beta') it shows ${JSON.stringify(await shown())}`];
    await dismissOf(page, id, 'Beta').focus();
    await clearCalls(page);
    await page.keyboard.press('Enter');
    await settle(page, id);
    let f = await focusNow(page);
    if (!(await onNoticeOf(page, 'Alpha'))) P.push(`dismissing the newest notice (Beta) from the keyboard sends focus to ${f.body ? '<body>' : f.what}, not to the dismiss button of the one before it (Alpha)`);
    else if (!f.byCall) P.push('focus moved to the next notice\'s dismiss button without a focus() call from the copy');
    await dismissOf(page, id, 'Alpha').focus();
    await clearCalls(page);
    await page.keyboard.press('Enter');
    await settle(page, id);
    f = await focusNow(page);
    if (f.id !== 'before') P.push(`dismissing the last notice from the keyboard sends focus to ${f.body ? '<body>' : f.what}, not back to what sent it (#before)`);
    else if (!f.byCall) P.push('focus came back to what sent the notices without a focus() call from the copy');
    const gone = await until(page, (id) => !document.querySelector(`[data-copy="${id}"] li`), id);
    if (!gone) P.push(`dismissed notices are still in the list: ${await inPage(page, (id) => document.querySelectorAll(`[data-copy="${id}"] li`).length, id)} left`);
    // The cap: six notices in a row, at most `cap` show.
    const cap = capOf(c.js);
    if (!Number.isFinite(cap)) P.push('its code sets no cap (const MAX = n, or "past n the oldest leaves"): six notices pile up unbounded');
    await page.focus('#before');
    await inPage(page, () => { for (let k = 1; k <= 6; k++) window.__copyNotify(`Notice ${k}`); });
    await settle(page, id);
    const pile = await shown();
    if (Number.isFinite(cap) && pile.length !== cap) P.push(`after six notices ${pile.length} show, not its cap of ${cap}`);
    if (Number.isFinite(cap) && pile.at(-1) !== 'Notice 6') P.push(`after six notices the newest shown is "${pile.at(-1)}", not "Notice 6" (the oldest should leave)`);
    if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
  } finally {
    await ctx.close();
  }
  return P;
}

// ---------------------------------------------------------------------------------------------------------------
// An undo notice's timer (WCAG 2.2.1): it holds under the pointer and under focus, and leaves by itself
// ---------------------------------------------------------------------------------------------------------------
async function timerProblems(c) {
  const P = [];
  const id = c.o.id;
  const life = c.o.spec.durationMs;
  const ctx = await context();
  try {
    const { page, errs } = await openCopy(ctx, [withNotify(c)]);
    const has = (text) => inPage(page, ({ id, text }) => document.querySelector(`[data-copy="${id}"]`).textContent.includes(text) && [...document.querySelectorAll(`[data-copy="${id}"] li`)].some((li) => li.textContent.includes(text) && !li.inert && !li.classList.contains('is-leaving')), { id, text });
    const button = (text, name) => page.locator(`[data-copy="${id}"] li`).filter({ hasText: text }).locator('button').filter({ hasText: name }).first();
    // Held under the pointer: past its whole life it is still there.
    await page.focus('#before');
    await inPage(page, () => window.__copyNotify('Pointer note'));
    await page.locator(`[data-copy="${id}"] li`).filter({ hasText: 'Pointer note' }).locator('p').first().hover();
    await page.waitForTimeout(life + 400);
    if (!(await has('Pointer note'))) P.push(`with the pointer on it, it left before ${life + 400} ms (its timer does not hold under the pointer)`);
    // Held under focus, the pointer away from it all along: past its whole life it is still there.
    await page.mouse.move(1, 1);
    await page.focus('#before');
    await inPage(page, () => window.__copyNotify('Focus note'));
    await button('Focus note', 'Undo').focus();
    await page.waitForTimeout(life + 400);
    if (!(await has('Focus note'))) P.push(`with focus on its Undo button (the pointer away), it left before ${life + 400} ms (its timer does not hold under focus)`);
    // Undo calls back, the notice leaves, and focus goes back to what sent it (or to a notice still shown).
    await page.focus('#before');
    await inPage(page, () => window.__copyNotify('Reverted note'));
    await button('Reverted note', 'Undo').focus();
    await clearCalls(page);
    await page.keyboard.press('Enter');
    await settle(page, id);
    const undone = await inPage(page, () => window.__copyUndone ?? 0);
    if (undone !== 1) P.push(`Undo called back ${undone} times, not once`);
    if (await has('Reverted note')) P.push('after Undo the notice is still there');
    // Focus goes back to what sent it, or (as a dismiss does) to a notice still shown.
    const f = await focusNow(page);
    const onNotice = await inPage(page, (id) => { const li = document.activeElement?.closest(`[data-copy="${id}"] li`); return !!li && !li.inert && li.isConnected; }, id);
    if (f.id !== 'before' && !onNotice) P.push(`after Undo, focus is on ${f.body ? '<body>' : f.what}, not back on what sent it (#before) nor on a notice still shown`);
    else if (!f.byCall) P.push('after Undo, focus moved without a focus() call from the copy');
    // Left alone it leaves after its life, not long before.
    await page.focus('#before');
    await inPage(page, () => window.__copyNotify('Lonely note'));
    const t0 = Date.now();
    await page.waitForTimeout(life * 0.6);
    if (!(await has('Lonely note'))) P.push(`left alone, it was gone before ${Math.round(life * 0.6)} ms (its life is ${life} ms)`);
    const left = await until(page, ({ id }) => ![...document.querySelectorAll(`[data-copy="${id}"] li`)].some((li) => li.textContent.includes('Lonely note') && !li.inert && !li.classList.contains('is-leaving')), { id }, life * 0.4 + 1500);
    if (!left) P.push(`left alone, it was still there ${Date.now() - t0} ms after it came (its spec.durationMs is ${life}): it never times out`);
    if (errs.length) P.push(`page errors: ${errs.join(' | ')}`);
  } finally {
    await ctx.close();
  }
  return P;
}

// ---------------------------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------------------------
const SWITCHES = OPTIONS.filter((o) => /role="switch"/.test(COPIES.get(o.id).markup ?? ''));
const CLEARS = OPTIONS.filter((o) => o.kind === 'search' && /data-clear|aria-label="Clear/i.test(COPIES.get(o.id).markup ?? ''));
const STACKS = OPTIONS.filter((o) => noticeCall(o.use?.js));
const TIMERS = STACKS.filter((o) => /export function undoable\b/.test(o.use.js));

describe('copy alone: what options promise to do', { concurrency: CONCURRENCY }, () => {
  test('the checks below find their options (a renamed hook would leave them with nothing to check)', () => {
    if (process.env.COPY_ONLY) return;
    assert.ok(SWITCHES.length >= 5, `switches: ${SWITCHES.map((o) => o.id).join(', ')}`);
    assert.ok(CLEARS.some((o) => o.id === 'new-search-pop'), `search Clear: ${CLEARS.map((o) => o.id).join(', ')}`);
    assert.ok(STACKS.length >= 6, `notice stacks: ${STACKS.map((o) => o.id).join(', ')}`);
    assert.ok(TIMERS.some((o) => o.id === 'new-toasts-undo-timer'), `undo timers: ${TIMERS.map((o) => o.id).join(', ')}`);
  });
  for (const o of SWITCHES) test(`${o.id}: Space, Enter and a click flip aria-checked`, async () => { const P = await switchProblems(COPIES.get(o.id)); assert.deepEqual(P, [], report(o.id, P)); });
  for (const o of CLEARS) test(`${o.id}: Clear empties the field and puts focus back in it`, async () => { const P = await clearProblems(COPIES.get(o.id)); assert.deepEqual(P, [], report(o.id, P)); });
  for (const o of STACKS) test(`${o.id}: dismissing from the keyboard walks focus back to what sent them; the stack keeps its cap`, async () => { const P = await chainProblems(COPIES.get(o.id)); assert.deepEqual(P, [], report(o.id, P)); });
  for (const o of TIMERS) test(`${o.id}: its timer holds under the pointer and under focus, Undo calls back, and left alone it leaves (WCAG 2.2.1)`, async () => { const P = await timerProblems(COPIES.get(o.id)); assert.deepEqual(P, [], report(o.id, P)); });
});

// ---------------------------------------------------------------------------------------------------------------
// Planted faults: each check fails on a small option written to have the fault, and passes its sound twin
// ---------------------------------------------------------------------------------------------------------------
const SW = (id, tag) => planted(id, {
  kind: 'toggles-switches', trigger: ['press', 'change'],
  css: `.${id} { padding: 4px 8px; } .${id}[aria-checked="true"] { background: #333; color: #fff; }`,
  js: lines(
    tag === 'button' ? `// <button class="${id}" type="button" role="switch" aria-checked="false">Email alerts</button>` : `// <span class="${id}" role="switch" tabindex="0" aria-checked="false">Email alerts</span>`,
    '{',
    `  for (const sw of document.querySelectorAll('.${id}')) sw.addEventListener('click', () => sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')));`,
    '}'),
});

const SEARCH = (id, refocus) => planted(id, {
  kind: 'search', trigger: ['change'],
  css: `.${id} [data-clear][inert] { visibility: hidden; }`,
  js: lines(
    `// <div class="${id}" role="search"><input type="search" aria-label="Search"><button type="button" data-clear aria-label="Clear the search" inert>×</button></div>`,
    '{',
    `  const root = document.querySelector('.${id}');`,
    "  const input = root.querySelector('input');",
    "  const clear = root.querySelector('[data-clear]');",
    "  input.addEventListener('input', () => { clear.inert = input.value === ''; });",
    `  clear.addEventListener('click', () => { input.value = ''; input.dispatchEvent(new Event('input')); ${refocus ? 'input.focus();' : ''} });`,
    '}'),
});

/** A notice stack in the shape of the catalogue's: `focusNext` sends focus on when a notice with focus leaves; `cap` or none. */
const STACK = (id, { focusNext = true, cap = 3 } = {}) => planted(id, {
  kind: 'toasts-notices', trigger: ['enter'],
  css: `.${id} { list-style: none; padding: 0; }`,
  js: lines(
    `// <ul class="${id}" aria-live="polite" aria-label="Notices"></ul>`,
    `const list = document.querySelector('.${id}');`,
    'const openers = new WeakMap();',
    "const shown = () => [...list.children].filter((x) => !x.classList.contains('is-leaving'));",
    'export function dismiss(li) {',
    '  const hadFocus = li.contains(document.activeElement);',
    "  li.classList.add('is-leaving');",
    '  li.inert = true;',
    focusNext ? "  if (hadFocus) (shown().at(-1)?.querySelector('button') ?? openers.get(li))?.focus();" : '  // focus is left where it falls',
    '  setTimeout(() => li.remove(), 0);',
    '}',
    'export function notify(text, opener = list.contains(document.activeElement) ? openers.get(document.activeElement.closest(\'li\')) : document.activeElement) {',
    "  const li = document.createElement('li');",
    "  const p = Object.assign(document.createElement('p'), { textContent: text });",
    "  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' });",
    "  close.setAttribute('aria-label', `Dismiss: ${text}`);",
    "  close.addEventListener('click', () => dismiss(li));",
    '  li.append(p, close);',
    '  openers.set(li, opener);',
    '  list.append(li);',
    cap ? `  const now = shown();\n  if (now.length > ${cap}) dismiss(now[0]);` : '  // every notice stays',
    '  return li;',
    '}'),
});

/** An undo notice with a short life (spec.durationMs 1200); `hover`/`focus`: it holds under them; `expire`: it leaves. */
const UNDO = (id, { hover = true, focus = true, expire = true } = {}) => planted(id, {
  kind: 'toasts-notices', trigger: ['enter'], spec: { durationMs: 1200 },
  css: `.${id} { list-style: none; padding: 0; }`,
  js: lines(
    `// <ul class="${id}" aria-live="polite" aria-label="Notices"></ul>`,
    `const list = document.querySelector('.${id}');`,
    'export function undoable(text, onUndo, opener = document.activeElement) {',
    "  const li = document.createElement('li');",
    "  const undo = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Undo' });",
    "  const close = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' });",
    "  close.setAttribute('aria-label', `Dismiss: ${text}`);",
    "  li.append(Object.assign(document.createElement('p'), { textContent: text }), undo, close);",
    '  let left = 1200; let start = 0; let timer = 0;',
    '  const leave = () => { clearTimeout(timer); const had = li.contains(document.activeElement); li.inert = true; if (had) opener?.focus(); li.remove(); };',
    `  const run = () => { if (timer || li.inert) return; start = performance.now(); ${expire ? 'timer = setTimeout(leave, left);' : 'timer = 1;'} };`,
    '  const hold = () => { if (!timer) return; clearTimeout(timer); timer = 0; left -= performance.now() - start; };',
    hover ? "  li.addEventListener('pointerenter', hold);" : '',
    focus ? "  li.addEventListener('focusin', hold);" : '',
    "  li.addEventListener('pointerleave', () => li.contains(document.activeElement) || run());",
    "  li.addEventListener('focusout', (e) => li.contains(e.relatedTarget) || li.matches(':hover') || run());",
    "  undo.addEventListener('click', () => { onUndo(); leave(); });",
    "  close.addEventListener('click', leave);",
    '  list.append(li);',
    '  run();',
    '  return li;',
    '}'),
});

describe('copy alone: planted faults in what options promise are caught', { concurrency: CONCURRENCY }, () => {
  test('a switch that only flips on a click (a <span role="switch">) fails; the <button> twin passes', async () => {
    assert.deepEqual(await switchProblems(SW('x-sw-ok', 'button')), []);
    const P = (await switchProblems(SW('x-sw-span', 'span'))).join('\n');
    assert.match(P, /Space on the switch leaves aria-checked "false"/);
  });

  test('a Clear button that does not put focus back in the field fails; its twin passes', async () => {
    assert.deepEqual(await clearProblems(SEARCH('x-search-ok', true)), []);
    assert.match((await clearProblems(SEARCH('x-search-lost', false))).join('\n'), /after Clear, focus landed on <body>|focus is not back in the field/);
  });

  test('a notice stack whose dismiss leaves focus where it falls, or that has no cap, fails; its twin passes', async () => {
    assert.equal(capOf(STACK('x', { cap: 3 }).js), 3, 'the cap is read from "length > 3) dismiss"');
    assert.deepEqual(await chainProblems(STACK('x-stack-ok')), []);
    const lost = (await chainProblems(STACK('x-stack-lost', { focusNext: false }))).join('\n');
    assert.match(lost, /dismissing the newest notice \(Beta\) from the keyboard sends focus to <body>/);
    assert.match((await chainProblems(STACK('x-stack-uncapped', { cap: 0 }))).join('\n'), /sets no cap/);
  });

  test('an undo notice that does not hold under the pointer, or under focus, or never leaves, fails; its twin passes', async () => {
    assert.deepEqual(await timerProblems(UNDO('x-undo-ok')), []);
    const [hover, focus, never] = await Promise.all([
      timerProblems(UNDO('x-undo-hover', { hover: false })),
      timerProblems(UNDO('x-undo-focus', { focus: false })),
      timerProblems(UNDO('x-undo-never', { expire: false })),
    ]);
    assert.match(hover.join('\n'), /does not hold under the pointer/);
    assert.match(focus.join('\n'), /does not hold under focus/);
    assert.match(never.join('\n'), /never times out/);
  });
});
