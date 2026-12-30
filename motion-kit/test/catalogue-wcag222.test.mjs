// WCAG 2.2.2 (Pause, Stop, Hide): motion that starts by itself stops within five seconds, or the person can
// pause or hide it. The demos' jobs end on fixed waits, so a demo proves nothing: here each loading option's own
// copy (its use.css, its use.js in its own form, the markup its use.js comment sketches) runs on a blank page
// with a job that does not finish for 8 s, and from 5 s after the trigger nothing in it may run or change.
// new-toasts-undo-timer drains for 6 s: it must pause while focus is inside it, and its dismiss button hides it.
// Story motion-catalogue-release; the behaviour is in catalogue/specs/motion-catalogue-release.feature
// ("Loaders stop or pause within five seconds").
// CATALOGUE_SOURCE=<dir> runs it on another source directory (default: catalogue/).
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { SOURCE_DIR, loadSources } from '../catalogue/validate.mjs';

const { options, errors } = await loadSources(process.env.CATALOGUE_SOURCE || SOURCE_DIR);
const LOADERS = options.filter((o) => o.kind === 'loading-progress');
const UNDO = options.find((o) => o.id === 'new-toasts-undo-timer');
const JOB_MS = 8000; // the job that does not end in time
const LIMIT_MS = 5000; // WCAG 2.2.2
const WATCH_MS = 7800; // watch until just before the job ends

const isModule = (js) => /^\s*(import|export)\b/m.test(js);
/** The markup the use.js comment sketches: its leading comment lines that hold HTML, "…" filled in. */
function sketchOf(o) {
  const lines = [];
  for (const line of o.use.js.split('\n')) {
    const m = line.match(/^\s*\/\/ ?(.*)$/);
    if (!m) break;
    if (/^\s*</.test(m[1])) lines.push(m[1]);
    else if (lines.length) break;
  }
  return lines.join('\n').replaceAll('…', 'Text');
}
/** What "your code supplies" (named in the use.js comment): the functions the copier writes. */
const suppliesOf = (o) => [...o.use.js.matchAll(/[Yy]our code supplies ([\w$]+)/g)].map((m) => m[1]);

/**
 * Per-option glue, only where the default does not fit. The default for anything the copy says your code supplies:
 * a function that reports 30 % to a callback it is given and returns a promise that holds for 8 s; the trigger
 * is a click on the copy's first button. A copy the glue cannot start fails ("started nothing"), never skips.
 */
const GLUE = {
  'new-loading-stepped-bar': {
    supply: { upload: 'new EventTarget()' },
    trigger: "upload.dispatchEvent(Object.assign(new Event('progress'), { lengthComputable: true, loaded: 30, total: 100 }))",
  },
  'new-loading-steps-line': { supply: { publishSteps: '(step) => { step(0, false); return hang(); }' } },
};
const DEFAULT_SUPPLY = "(...args) => { const report = args.find((a) => typeof a === 'function'); if (report) report(30); return hang(); }";

/**
 * In the page: watch(until) samples every element's look and the running animations every 100 ms, from the
 * moment it is called (the trigger runs in the same task) until `until` ms.
 */
const WATCHER = `
window.watch = (until) => {
  const look = () => [...document.body.querySelectorAll('*')].filter((e) => e.tagName !== 'SCRIPT').map((e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return [e.tagName, e.getAttribute('class') ?? '', Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height),
      s.opacity, s.transform, s.translate, s.scale, s.rotate, s.backgroundSize, s.backgroundColor, s.color, s.clipPath, s.visibility,
      s.display, s.filter, s.strokeDashoffset, e.childElementCount ? '' : e.textContent.trim().slice(0, 40)].join(',');
  }).join('|');
  const running = () => document.getAnimations().filter((a) => a.playState === 'running')
    .map((a) => (a.effect?.target?.getAttribute?.('class') ?? '') + (a.effect?.pseudoElement ?? '') + ' ' + (a.animationName ?? a.transitionProperty ?? 'script'));
  const t0 = performance.now();
  window.samples = [{ t: 0, look: look(), run: running() }];
  const tick = setInterval(() => {
    const t = performance.now() - t0;
    window.samples.push({ t, look: look(), run: running() });
    if (t >= until) clearInterval(tick);
  }, 100);
};`;

function hostPage(o) {
  const glue = GLUE[o.id] ?? {};
  const supplies = Object.fromEntries(suppliesOf(o).map((n) => [n, DEFAULT_SUPPLY]));
  Object.assign(supplies, glue.supply);
  const js = isModule(o.use.js) ? `<script type="module" src="/copy/${o.id}.mjs"></script>` : `<script>\n${o.use.js}\n</script>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${o.id} copied alone</title>
<style>${o.use.css}</style>
<script>
window.hang = () => new Promise((done) => setTimeout(done, ${JOB_MS}));
${Object.entries(supplies).map(([n, v]) => `window[${JSON.stringify(n)}] = ${v};`).join('\n')}
window.trigger = () => { ${glue.trigger ?? "document.querySelector('body button').click()"}; };
${WATCHER}
</script>
</head>
<body>
${sketchOf(o) || o.demoHtml}
${js}
</body>
</html>
`;
}

let server;
let base;
let browser;
before(async () => {
  const byId = new Map(options.map((o) => [o.id, o]));
  server = createServer((req, res) => {
    const m = new URL(req.url, 'http://x').pathname.match(/^\/(host|copy)\/([\w-]+)\.(html|mjs)$/);
    const o = m && byId.get(m[2]);
    if (!o) return res.writeHead(404).end('not found');
    if (m[1] === 'host') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(hostPage(o));
    return res.writeHead(200, { 'content-type': 'text/javascript' }).end(o.use.js);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);

/** From `limit` ms on: the times the look changed and anything still running (none when it stops in time). */
function lateMotion(samples, limit) {
  const late = samples.filter((s) => s.t >= limit);
  const changed = late.filter((s) => s.look !== late[0].look).map((s) => Math.round(s.t));
  const running = [...new Set(late.flatMap((s) => s.run))];
  let lastChange = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i].look !== samples[i - 1].look || samples[i].run.length) lastChange = samples[i].t;
  return { changed, running, lastChange: Math.round(lastChange) };
}

test('the sources load, and there are loading options to check', () => {
  assert.deepEqual(errors, []);
  assert.ok(LOADERS.length >= 10, `${LOADERS.length} loading options`);
});

describe('a loader whose job does not end stops within 5 s of its trigger', { concurrency: 4 }, () => {
  for (const o of LOADERS) {
    test(o.id, async () => {
      const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: 'no-preference' });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e)));
      page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
      try {
        await page.goto(`${base}host/${o.id}.html`);
        assert.deepEqual(errs, [], 'the copy loads with no errors');
        // Start watching and trigger in the same task, so every time counts from the trigger.
        await inPage(page, (until) => { window.watch(until); window.trigger(); }, WATCH_MS);
        await page.waitForFunction((until) => window.samples.at(-1).t >= until, WATCH_MS, { timeout: WATCH_MS * 4, polling: 250 });
        const samples = await inPage(page, () => window.samples);
        const started = samples.some((s) => s.t <= 1500 && (s.look !== samples[0].look || s.run.length));
        assert.ok(started, `${o.id}: the trigger started nothing within 1.5 s (does the copy need glue here?)`);
        const m = lateMotion(samples, LIMIT_MS);
        assert.deepEqual(m.running, [], `${o.id}: still running ${LIMIT_MS} ms after its trigger with the job not done (last change at ${m.lastChange} ms)`);
        assert.deepEqual(m.changed, [], `${o.id}: still changing after ${LIMIT_MS} ms, at ${m.changed.slice(0, 5).join(', ')} ms (last change at ${m.lastChange} ms)`);
        assert.deepEqual(errs, []);
      } finally {
        await ctx.close();
      }
    });
  }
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
