// Drives the page in Chromium with a made-up microphone and an in-memory database.
//   PLAYWRIGHT=/path/to/node_modules/playwright node page.test.mjs [folder for screenshots]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const shots = process.argv[2];
const html = readFileSync(new URL('../template/page.html', import.meta.url), 'utf8');
const store = {
  'items/talk': { order: 0, title: 'Anything else', why: 'Start here if it fits no item.', kind: 'chat' },
  'items/a': { order: 1, group: 'Today', title: 'Paint the shed green', why: 'The old paint is peeling.', then: 'I order the paint.' },
  'items/b': { order: 2, group: 'Done', title: 'Clean the gutters', why: 'Finished this morning.', done: true },
  'messages/m0': { item: 'a', from: 'claude', at: '2026-01-01T10:00:00Z', text: 'Green or dark green?' },
};
let failWrites = false, blobs = 0;
const fake = () => {
  const subs = [];
  const snap = (id, d) => ({ id, exists: !!d, data: () => structuredClone(d) });
  const list = async (c, by) => {
    const all = await window.__all();
    const n = c.split('/').length + 1;
    const docs = Object.entries(all).filter(([k]) => k.startsWith(c + '/') && k.split('/').length === n)
      .map(([k, v]) => snap(k.split('/').pop(), v));
    if (by) docs.sort((x, y) => (x.data()[by] > y.data()[by] ? 1 : -1));
    return { docs, metadata: { fromCache: false } };
  };
  const q = (c, by) => ({
    orderBy: f => q(c, f), limit: () => q(c, by), get: () => list(c, by),
    onSnapshot: cb => { const f = async () => cb(await list(c, by)); subs.push(f); f(); },
  });
  const db = { collection: c => q(c), doc: p => ({ set: async d => { await window.__set(p, d); subs.forEach(f => f()); } }) };
  const assets = { upload: async b => ({ id: await window.__blob(b.type), contentType: b.type }) };
  window.claude = { use: async n => ({ db, assets })[n] ?? null };
};
const server = createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url === '/' ? html : ''); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const open = async (width = 900) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, permissions: ['microphone'] });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.exposeFunction('__all', () => store);
  await page.exposeFunction('__set', (p, d) => { if (failWrites) throw Error('offline'); store[p] = d; });
  await page.exposeFunction('__blob', () => 'blob-' + ++blobs);
  await page.addInitScript(fake);
  await page.goto(base);
  await page.getByRole('heading', { name: 'Paint the shed green' }).waitFor();
  return page;
};
const until = async (f, what, ms = 15000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw Error('timed out: ' + what); await new Promise(r => setTimeout(r, 100)); } };
const messages = i => Object.entries(store).filter(([k, v]) => /^messages\/[^/]+$/.test(k) && v.item === i && v.from === 'me');
const parts = id => Object.keys(store).filter(k => k.startsWith(id + '/parts/'));
try {
  let p = await open();
  const A = p.locator('[data-id=a]');
  // An answer saves, and a finished item asks nothing.
  assert.equal(await p.locator('#left').textContent(), '1 of 1 still need an answer');
  assert.equal(await p.locator('.item').last().getAttribute('data-id'), 'talk', 'anything else comes last');
  await A.getByRole('button', { name: 'Talk about it' }).click();
  await until(() => store['answers/a']?.choice === 'talk', 'talk');
  assert.ok(await A.locator('textarea').evaluate(t => t === document.activeElement), 'talk opens the message box');
  await A.getByText('press Record').waitFor();
  // Agree crosses it off and folds it; a second click cannot hit the next item; Undo brings it back.
  await A.getByRole('button', { name: 'Agree', exact: false }).first().dblclick();
  await until(() => store['answers/a']?.choice === 'agree', 'answer');
  assert.equal(await A.locator('textarea').isVisible(), false);
  assert.match(await A.locator('h3').evaluate(h => getComputedStyle(h).textDecorationLine), /line-through/);
  if (shots) await p.screenshot({ path: shots + '/agreed.png' });
  await A.getByRole('button', { name: /^Undo/ }).click();
  await until(() => store['answers/a']?.choice === '', 'undo');
  assert.equal(await A.locator('textarea').isVisible(), true);
  assert.equal(await p.locator('[data-id=b] .picks').isVisible(), false);
  assert.equal(await p.locator('[data-id=talk] .picks').isVisible(), false);
  // A half-written message survives closing the tab.
  await A.locator('textarea').fill('Dark green, but');
  await until(() => store['drafts/a']?.text === 'Dark green, but', 'draft');
  await p.context().close();
  p = await open();
  const A2 = p.locator('[data-id=a]');
  await p.waitForFunction(() => document.querySelector('[data-id=a] textarea').value === 'Dark green, but');
  // A pasted screenshot goes out with the text.
  await A2.locator('textarea').evaluate(t => {
    const d = new DataTransfer(); d.items.add(new File([new Uint8Array(9)], 'shot.png', { type: 'image/png' }));
    t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  });
  await A2.getByRole('button', { name: 'Remove shot.png' }).waitFor();
  await A2.getByRole('button', { name: 'Send', exact: true }).click();
  await until(() => messages('a').length === 1, 'message');
  assert.deepEqual([messages('a')[0][1].text, messages('a')[0][1].files[0].id], ['Dark green, but', 'blob-1']);
  await until(() => store['drafts/a'].text === '' && !store['drafts/a'].files.length, 'draft cleared');
  // A failed send keeps the text.
  await A2.locator('textarea').fill('keep me'); failWrites = true;
  await A2.getByRole('button', { name: 'Send', exact: true }).click();
  await A2.getByText('Your text is still here').waitFor();
  assert.equal(await A2.locator('textarea').inputValue(), 'keep me'); failWrites = false;
  // Clicks, typing and double-clicks elsewhere do not stop or lose a recording; a lost connection is retried.
  await A2.getByRole('button', { name: 'Record', exact: true }).click();
  await until(() => messages('a').length === 2, 'recording started');
  const [rid] = messages('a').find(([, v]) => v.audio);
  await p.locator('h1').dblclick();
  await p.locator('[data-id=talk] textarea').fill('typing elsewhere');
  await p.locator('[data-id=b] h3').dblclick();
  await p.locator('#open').check();
  await p.locator('#open').uncheck();
  await until(() => parts(rid).length >= 1, 'first part');
  if (shots) await p.screenshot({ path: shots + '/recording.png' });
  failWrites = true; await p.getByText('Not saving right now').waitFor({ timeout: 15000 }); failWrites = false;
  await until(() => parts(rid).length >= 2, 'retry');
  await p.getByRole('button', { name: 'Stop and send' }).click();
  await until(() => store[rid].audio.state === 'done', 'finished');
  assert.equal(parts(rid).length, store[rid].audio.parts);
  assert.ok(store[rid].audio.seconds >= 9);
  await A2.getByRole('button', { name: /^Play/ }).click();
  await p.waitForFunction(() => { const a = document.querySelector('[data-id=a] audio'); return a && a.currentTime > .5; }, null, { timeout: 8000 });
  // The tab dies while recording: what was said is still there and playable.
  await p.locator('[data-id=talk]').getByRole('button', { name: 'Record', exact: true }).click();
  await until(() => messages('talk').length === 1, 'second recording');
  const tid = messages('talk')[0][0];
  await until(() => parts(tid).length >= 1, 'part before crash');
  assert.deepEqual(p.errors, []);
  await p.context().close();
  p = await open(390);
  await p.getByText('Cut short. Everything up to then is saved.').waitFor();
  await p.locator('[data-id=talk]').getByRole('button', { name: 'Play' }).click();
  await p.waitForFunction(() => document.querySelector('[data-id=talk] audio')?.currentTime > .5, null, { timeout: 8000 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll on a phone');
  if (shots) {
    await p.screenshot({ path: shots + '/phone.png', fullPage: true });
    const w = await open(); await w.waitForTimeout(500); await w.screenshot({ path: shots + '/wide.png', fullPage: true });
  }
  assert.deepEqual(p.errors, []);
  console.log('ok: answers, drafts, screenshots, recording, retry, crash and phone width');
} finally { await browser.close(); server.close(); }
