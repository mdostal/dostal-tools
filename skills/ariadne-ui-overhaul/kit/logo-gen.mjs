// logo-gen.mjs: image-backed logo exploration through OpenRouter, written to the hive
// logo-exploration artifact contract (.pHive/brand/logo-explorations/<UTC-ts>/direction-N/i.png,
// prompts.md, contact-sheet.html). Models are "<provider>:<id>":
//   gemini:<id>      Gemini API generateContent (GEMINI_API_KEY), e.g. gemini:gemini-nano-banana-3
//   openrouter:<id>  OpenRouter chat completions with image output (OPENROUTER_API_KEY), e.g. openrouter:openai/gpt-5.4-image-2
//   xai:<id>         xAI images API (XAI_API_KEY), e.g. xai:grok-imagine-image
//
// node logo-gen.mjs --brief .pHive/brand/brand-system.yaml --directions "a|b|c" [--variants 4]
//                   [--models openai/gpt-5.4-image-2,google/gemini-nano-banana-3] [--out .pHive/brand/logo-explorations]
// Candidates alternate across the listed models, so each direction gets both models' take.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const briefPath = arg('brief', '.pHive/brand/brand-system.yaml');
if (!fs.existsSync(briefPath) || !fs.statSync(briefPath).size) {
  console.error('no brand brief found — run /brand-system first or pass `--brief <path>`'); process.exit(2);
}
const brief = fs.readFileSync(briefPath, 'utf8').slice(0, 2400);
const directions = (arg('directions', '') || '').split('|').map((s) => s.trim()).filter(Boolean);
if (directions.length < 2 || directions.length > 3) { console.error(`need 2-3 directions, got ${directions.length}`); process.exit(2); }
const variants = Math.max(2, Math.min(8, Number(arg('variants', 4))));
const models = arg('models', 'gemini:gemini-nano-banana-3').split(',');
const need = { gemini: 'GEMINI_API_KEY', openrouter: 'OPENROUTER_API_KEY', xai: 'XAI_API_KEY' };
for (const m of models) {
  const v = need[m.split(':')[0]];
  if (!v) { console.error(`unknown provider in ${m}; use gemini:, openrouter: or xai:`); process.exit(2); }
  if (!process.env[v]) { console.error(`missing ${v} for ${m}`); process.exit(2); }
}
const ts = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const dir = path.join(arg('out', '.pHive/brand/logo-explorations'), ts);
fs.mkdirSync(dir, { recursive: true });

const prompt = (d) => `Design a logo mark for this product. Brand brief:\n${brief}\n\nConcept direction: ${d}.\n` +
  'Deliver ONE logo on a plain white or transparent square background, centered with generous padding. ' +
  'Flat vector style, at most 2-3 colors from the brief palette, no mockups, no photo, no gradients unless the direction asks, ' +
  'legible at 16px as a favicon, no text unless the direction is a wordmark. No watermark.';

async function one(spec, text) {
  const [provider, ...rest] = spec.split(':'); const model = rest.join(':');
  let res, j;
  if (provider === 'gemini') {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }),
    });
    if (!res.ok) throw new Error(`${spec} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    j = await res.json();
    const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) throw new Error(`${spec}: no image in response`);
    return Buffer.from(part.inlineData.data, 'base64');
  }
  if (provider === 'xai') {
    res = await fetch('https://api.x.ai/v1/images/generations', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.XAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt: text.slice(0, 1000), n: 1, response_format: 'b64_json' }),
    });
    if (!res.ok) throw new Error(`${spec} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    j = await res.json();
    if (!j.data?.[0]?.b64_json) throw new Error(`${spec}: no image in response`);
    return Buffer.from(j.data[0].b64_json, 'base64');
  }
  res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json', 'X-Title': 'dostal-tools logo-gen' },
    body: JSON.stringify({ model, modalities: ['image', 'text'], messages: [{ role: 'user', content: text }] }),
  });
  if (!res.ok) throw new Error(`${spec} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  j = await res.json();
  const url = j.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url?.startsWith('data:image')) throw new Error(`${spec}: no image in response`);
  return Buffer.from(url.split(',')[1], 'base64');
}

const log = [];
for (let n = 1; n <= directions.length; n++) {
  const d = directions[n - 1]; const dd = path.join(dir, `direction-${n}`); fs.mkdirSync(dd);
  const p = prompt(d);
  const jobs = Array.from({ length: variants }, (_, i) => one(models[i % models.length], p).then((b) => {
    const f = path.join(dd, `${i}.png`); fs.writeFileSync(f, b);
    if (b[0] === 0xff && b[1] === 0xd8) { // some providers return JPEG: normalize to PNG for the artifact contract
      try { execFileSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).save(sys.argv[1],"PNG")', f]); } catch { /* keep the JPEG bytes */ }
    }
    return models[i % models.length];
  }));
  const done = await Promise.all(jobs); // any failure fails the run: no partial contact sheet
  log.push({ n, d, p, done });
  console.log(`direction-${n}: ${variants} candidates (${done.join(', ')})`);
}
fs.writeFileSync(path.join(dir, 'prompts.md'), `# Logo exploration ${ts}\n\n` + log.map((l) =>
  `## direction-${l.n}: ${l.d}\n\nGenerated ${ts}; ${l.done.length} variants; models in order: ${l.done.join(', ')}\n\n\`\`\`\n${l.p}\n\`\`\`\n`).join('\n'));
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
fs.writeFileSync(path.join(dir, 'contact-sheet.html'), `<!doctype html><html><head><meta charset="utf-8"><title>Logo Exploration ${ts}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#222}.ts{color:#666;font-size:12px}pre{background:#f6f8fa;padding:12px;border-radius:6px;white-space:pre-wrap;max-width:900px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}figure{margin:0;text-align:center}img{width:100%;border:1px solid #ddd;border-radius:4px;background:#fafafa}
figcaption{color:#555;font-size:12px}footer{margin-top:40px;color:#555;font-size:12px;border-top:1px solid #ddd;padding-top:12px}</style></head><body>
<h1>Logo Exploration</h1><div class="ts">${ts} · ${variants * directions.length} candidates · ${directions.length} directions</div>
<h3>Brand brief excerpt</h3><pre>${esc(brief.slice(0, 400))}</pre>
${log.map((l) => `<section><h2>direction-${l.n} — ${esc(l.d)}</h2><div class="grid">${l.done.map((m, i) => `<figure><img src="direction-${l.n}/${i}.png" alt="direction ${l.n} candidate ${i}"><figcaption>${i} · ${m}</figcaption></figure>`).join('')}</div></section>`).join('\n')}
<footer>Write <code>selected.yaml</code> here with <code>{direction: N, candidate: N, notes: ""}</code>, then refine. Prompts: <a href="prompts.md">prompts.md</a>.</footer></body></html>`);
console.log(`Logo exploration complete.\n\nContact sheet: ${dir}/contact-sheet.html\nCandidates:    ${variants * directions.length} across ${directions.length} directions\nPrompts:       ${dir}/prompts.md`);
