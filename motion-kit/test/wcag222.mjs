// WCAG 2.2.2 (Pause, Stop, Hide) on a loader's own copy, shared by test/catalogue-wcag222.test.mjs (every loading
// option) and test/catalogue-planted.test.mjs (a planted loader that keeps going, which must fail). Each copy (its
// use.css, its use.js in its own form, the markup its use.js comment sketches) runs on a blank page with a job that
// does not finish for 8 s; from 5 s after the trigger nothing in it may run or change.
// Story motion-catalogue-release; catalogue/specs/motion-catalogue-release.feature ("Loaders stop or pause within
// five seconds").
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { formOf, sketchMarkup, suppliesOf } from './copy-host.mjs';

export const JOB_MS = 8000; // the job that does not end in time
export const LIMIT_MS = 5000; // WCAG 2.2.2
export const WATCH_MS = 7800; // watch until just before the job ends

// The copy is read the way test/catalogue-copy.test.mjs reads it: the sketch, the form and what your code supplies
// come from test/copy-host.mjs. The catalogue's own demoHtml is never used: a copy with no sketch fails.
/**
 * The markup the use.js comment sketches, read by copy-host.mjs; throws naming the option when there is none. A
 * repeat ("…" after an element, or "×N") is expanded only by catalogue-copy's host page, so here it fails too.
 */
function sketchOf(o) {
  const html = sketchMarkup(o.use?.js ?? '');
  assert.ok(html.trim(), `${o.id}: its use.js comment sketches no markup, so its copy cannot be run alone`);
  assert.ok(!html.includes('data-copy-repeat'), `${o.id}: its sketch repeats an element, which this host does not expand`);
  return html;
}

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

export function hostPage(o) {
  const glue = GLUE[o.id] ?? {};
  const supplies = Object.fromEntries(suppliesOf(o.use.js).map((n) => [n, DEFAULT_SUPPLY]));
  Object.assign(supplies, glue.supply);
  const form = formOf(o.use.js);
  assert.ok(form === 'module' || form === 'classic', `${o.id}: its use.js is ${form}, not a script to run`);
  const js = form === 'module' ? `<script type="module" src="/copy/${o.id}.mjs"></script>` : `<script>\n${o.use.js}\n</script>`;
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
${sketchOf(o)}
${js}
</body>
</html>
`;
}

let server;
let base;
let browser;

/** Serve each option's host page (/host/<id>.html) and its use.js (/copy/<id>.mjs), and open Chromium. Returns { base, browser }. */
export async function startCopies(options) {
  const byId = new Map(options.map((o) => [o.id, o]));
  server = createServer((req, res) => {
    const m = new URL(req.url, 'http://x').pathname.match(/^\/(host|copy)\/([\w-]+)\.(html|mjs)$/);
    const o = m && byId.get(m[2]);
    if (!o) return res.writeHead(404).end('not found');
    if (m[1] === 'host') {
      try {
        return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(hostPage(o));
      } catch (e) {
        return res.writeHead(500).end(String(e.message));
      }
    }
    return res.writeHead(200, { 'content-type': 'text/javascript' }).end(o.use.js);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
  return { base, browser };
}

export async function stopCopies() {
  await browser?.close();
  server?.close();
}

export const inPage = (page, fn, arg) => page['eval' + 'uate'](fn, arg);

/**
 * From `limit` ms on: the times the look changed and anything still running (none when it stops in time), and
 * when it last changed or ran.
 */
export function lateMotion(samples, limit) {
  const late = samples.filter((s) => s.t >= limit);
  const changed = late.filter((s) => s.look !== late[0].look).map((s) => Math.round(s.t));
  const running = [...new Set(late.flatMap((s) => s.run))];
  let lastChange = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i].look !== samples[i - 1].look || samples[i].run.length) lastChange = samples[i].t;
  return { changed, running, lastChange: Math.round(lastChange) };
}

/** A loader whose job does not end stops within 5 s of its trigger; throws an AssertionError naming it if not. */
export async function loaderStops(o) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  try {
    hostPage(o); // a copy that cannot be hosted (no sketch, not a script) fails here, naming the option
    await page.goto(`${base}host/${o.id}.html`);
    assert.deepEqual(errs, [], `${o.id}: the copy loads with no errors`);
    // Start watching and trigger in the same task, so every time counts from the trigger.
    await inPage(page, (until) => { window.watch(until); window.trigger(); }, WATCH_MS);
    await page.waitForFunction((until) => window.samples.at(-1).t >= until, WATCH_MS, { timeout: WATCH_MS * 4, polling: 250 });
    const samples = await inPage(page, () => window.samples);
    const started = samples.some((s) => s.t <= 1500 && (s.look !== samples[0].look || s.run.length));
    assert.ok(started, `${o.id}: the trigger started nothing within 1.5 s (does the copy need glue here?)`);
    const m = lateMotion(samples, LIMIT_MS);
    assert.deepEqual(m.running, [], `${o.id}: still running ${LIMIT_MS} ms after its trigger with the job not done (last change at ${m.lastChange} ms)`);
    assert.deepEqual(m.changed, [], `${o.id}: still changing after ${LIMIT_MS} ms, at ${m.changed.slice(0, 5).join(', ')} ms (last change at ${m.lastChange} ms)`);
    assert.deepEqual(errs, [], o.id);
  } finally {
    await ctx.close();
  }
}
