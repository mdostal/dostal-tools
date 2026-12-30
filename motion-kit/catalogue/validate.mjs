#!/usr/bin/env node
// validate.mjs: check the motion option catalogue's sources. MIT, (c) 2026 Mathew Dostal.
//
//   node catalogue/validate.mjs [--min-per-kind N (default 10)] [--kinds a,b,c] [--source DIR]
//
// Reads every <tier>/<kind>.json (+ <kind>.css, <kind>.js) under the source directory (default: this
// folder), and every history-*.json in it and in each tier folder, and prints each problem as
// "<file>: option "<id>": <what>". A lane's handoff-*.json and *.md notes beside them are not read.
// Exit code 0 when the sources are good, 1 when not. The format is in README.md.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SOURCE_DIR = HERE;
export const KIT = resolve(HERE, '..');
export const BUDGET_FILE = join(KIT, 'budget.json');

/** The kinds, in the order the catalogue shows them. Core kinds hold at least ten options at release. */
export const KINDS = [
  { id: 'cards', name: 'Cards', core: true },
  { id: 'solid-buttons', name: 'Solid buttons', core: true },
  { id: 'outline-buttons', name: 'Outline buttons', core: true },
  { id: 'text-links', name: 'Text links', core: true },
  { id: 'images-viewer', name: 'Images and viewer', core: true },
  { id: 'page-changes', name: 'Page changes', core: true },
  { id: 'thumbnails', name: 'Thumbnails', core: true },
  { id: 'scroll-reveals', name: 'Scroll reveals', core: true },
  { id: 'theme-switch', name: 'Theme switch', core: true },
  { id: 'loading-progress', name: 'Loading and progress', core: true },
  { id: 'rows-lists', name: 'Rows and lists', core: true },
  { id: 'tabs-navigation', name: 'Tabs and navigation', core: true },
  { id: 'dialogs-menus', name: 'Dialogs and menus', core: true },
  { id: 'form-feedback', name: 'Form feedback', core: true },
  { id: 'toasts-notices', name: 'Toasts and notices', core: true },
  { id: 'toggles-switches', name: 'Toggles and switches', core: false },
  { id: 'search', name: 'Search', core: false },
  { id: 'counters', name: 'Counters', core: false },
  { id: 'avatars-groups', name: 'Avatars and groups', core: false },
  { id: 'carousels', name: 'Carousels', core: false },
  { id: 'text-effects', name: 'Text effects', core: false },
];
const KIND_IDS = new Set(KINDS.map((k) => k.id));

/** Source tiers, in build order: the kit's own pieces, options harvested from options pages, new ones. */
export const TIERS = ['seed', 'harvest', 'new'];
export const TRIGGERS = ['hover', 'focus', 'press', 'enter', 'load', 'scroll', 'change', 'navigate'];
export const LIVELINESS = ['calm', 'lively', 'playful'];
export const LAYOUTS = ['stable', 'changes'];
/** Who picked an option, as a role. Never a person's name. */
export const ROLES = ['owner', 'client', 'user', 'team'];
/** Names that must never appear in the public catalogue (D24: private transitions are merged at runtime). */
const PRIVATE = [/@dostal\/motion-transitions/i, /dostal-tools-internal/i];

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const OPTION_FIELDS = {
  id: 'required', kind: 'required', alsoFits: 'optional', name: 'required', sees: 'required', trigger: 'required',
  spec: 'required', liveliness: 'required', budget: 'required', reducedMotion: 'required', hoverTwin: 'optional',
  touch: 'required', layout: 'required', use: 'optional', demo: 'required', demoHtml: 'required', history: 'optional',
  sources: 'required',
};
const SPEC_FIELDS = ['durationMs', 'easing', 'travelPx', 'scale', 'properties'];
const HISTORY_FIELDS = { site: 'required', date: 'required', offeredAs: 'required', panelMean: 'optional', flags: 'optional', picked: 'required', pickedBy: 'optional' };
const SOURCE_FIELDS = ['title', 'url', 'licence', 'took'];

// ---------------------------------------------------------------------------------------------------
// The budget
// ---------------------------------------------------------------------------------------------------

/** Read budget.json and index its rules by id. */
export function loadBudget(file = BUDGET_FILE) {
  const budget = JSON.parse(readFileSync(file, 'utf8'));
  if (budget.schema !== 1 || budget.kind !== 'dostal-motion-budget') throw new Error(`${file}: not a dostal-motion-budget, schema 1`);
  const byId = new Map(budget.rules.map((r) => [r.id, r]));
  return { budget, byId, ids: new Set(byId.keys()) };
}

/** The style rules of a stylesheet with the at-rules around each (comments out, braces counted). As in Ariadne's guard. */
export function cssRules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const out = [];
  const stack = [];
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') {
      stack.push({ prelude: text.slice(from, i).trim(), start: i + 1 });
      from = i + 1;
    } else if (c === '}') {
      const open = stack.pop();
      if (!open) continue;
      if (!open.prelude.startsWith('@')) {
        out.push({ prelude: open.prelude, body: text.slice(open.start, i), context: stack.map((s) => s.prelude), line: text.slice(0, open.start).split('\n').length });
      }
      from = i + 1;
    }
  }
  return out;
}

export const decls = (body) => body.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
  const k = d.indexOf(':');
  return { prop: d.slice(0, k).trim().toLowerCase(), value: d.slice(k + 1).trim() };
});
const toMs = (v) => (v.endsWith('ms') ? parseFloat(v) : parseFloat(v) * 1000);

/** Replace var(--x, fallback) with the value of --x from `tokens`, else the fallback. */
export function resolveVars(value, tokens, depth = 0) {
  if (depth > 8 || !value.includes('var(')) return value;
  let out = '';
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf('var(', i);
    if (at < 0) {
      out += value.slice(i);
      break;
    }
    out += value.slice(i, at);
    let level = 0;
    let end = at + 3;
    let comma = -1;
    for (; end < value.length; end++) {
      if (value[end] === '(') level++;
      else if (value[end] === ')') {
        level--;
        if (level === 0) break;
      } else if (value[end] === ',' && level === 1 && comma < 0) comma = end;
    }
    const name = value.slice(at + 4, comma < 0 ? end : comma).trim();
    const fallback = comma < 0 ? '' : value.slice(comma + 1, end).trim();
    out += tokens.has(name) ? tokens.get(name) : fallback;
    i = end + 1;
  }
  return resolveVars(out, tokens, depth + 1);
}

/** The custom properties a stylesheet sets on :root. */
export function rootTokens(css) {
  const tokens = new Map();
  for (const r of cssRules(css)) {
    if (r.prelude !== ':root' || r.context.length) continue;
    for (const { prop, value } of decls(r.body)) if (prop.startsWith('--')) tokens.set(prop, value);
  }
  return tokens;
}

function scan(css, budget, resolveValue) {
  const lim = (id) => budget.byId.get(id).limit;
  const allowed = new Set([...lim('properties').allowed, 'none']);
  const maxMs = lim('max-duration').maxMs;
  const maxPx = lim('max-travel').maxPx;
  const { min, max } = lim('scale-range');
  const found = [];
  const push = (rule, line, what) => found.push({ rule, line, what });
  if (/@(?:-[a-z]+-)?keyframes\b|(?<![\w-])animation(?:-[a-z-]+)?\s*:/i.test(css)) push('no-keyframes', 0, 'animations and keyframes are not in the budget (transitions only)');
  if (/view-transition|scroll-behavior\s*:\s*smooth/i.test(css)) push('no-view-transitions', 0, 'view transitions and smooth scrolling are not in the budget');
  let reducedOff = false;
  for (const r of cssRules(css)) {
    const inHover = r.context.some((c) => /^@media[^{]*\(\s*hover\s*:\s*hover\s*\)/i.test(c));
    const inReduce = r.context.some((c) => /prefers-reduced-motion\s*:\s*reduce/i.test(c));
    for (const d of decls(r.body)) {
      const prop = d.prop;
      const value = resolveValue(d.value);
      if (prop === 'transition' || prop === 'transition-property' || prop === 'transition-duration') {
        if (inReduce && /^none$/i.test(value)) reducedOff = true;
        for (const part of value.split(/,(?![^(]*\))/)) {
          const words = part.trim().split(/\s+/);
          if (prop !== 'transition-duration') {
            const name = words.find((w) => /^[a-z-]+$/i.test(w) && !/^(?:ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end)$/i.test(w));
            if (name && !allowed.has(name.toLowerCase())) push('properties', r.line, `transition of "${name}"`);
          }
          for (const t of part.match(/(?<![\w.(-])\d*\.?\d+m?s\b/g) ?? []) if (toMs(t) > maxMs) push('max-duration', r.line, `${t} is over ${maxMs} ms`);
        }
      }
      if (prop === 'transform' && !/^none$/i.test(value)) {
        for (const m of value.matchAll(/translate[XY]?\(([^)]*)\)/gi)) for (const n of m[1].split(',')) {
          const px = parseFloat(n);
          if (!/px\s*$/.test(n.trim()) && px !== 0) push('max-travel', r.line, `${m[0]} travels in a unit other than px`);
          else if (Math.abs(px) > maxPx) push('max-travel', r.line, `${m[0]} travels over ${maxPx} px`);
        }
        for (const m of value.matchAll(/scale\(([^)]*)\)/gi)) for (const n of m[1].split(',')) {
          const k = parseFloat(n);
          if (k < min || k > max) push('scale-range', r.line, `${m[0]} is outside ${min}-${max}`);
        }
        for (const m of value.matchAll(/scale([XY])\(([^)]*)\)/gi)) {
          const k = parseFloat(m[2]);
          if (k !== 0 && k !== 1) push('scale-range', r.line, `${m[0]} (only a line draws on one axis, from 0 to 1)`);
        }
        if (/\brotate|skew|perspective|matrix/i.test(value)) push('no-rotate-skew-3d', r.line, `${value} (no rotation, skew or 3D)`);
        if (/:hover/.test(r.prelude) && !inHover && !inReduce) push('hover-media', r.line, `a hover that moves (${r.prelude}) outside @media (hover: hover)`);
      }
    }
  }
  if (!reducedOff) push('reduced-motion', 0, 'no @media (prefers-reduced-motion: reduce) block that sets transition: none');
  return found;
}

/**
 * What Ariadne's guard (motionBudget in test/ui-motion-guard.test.ts, no preferences) finds in `css` alone,
 * as written, as { rule, line, what }. This is the guard a label is held to.
 */
export function guardFindings(css, budget = loadBudget()) {
  return scan(css, budget, (v) => v);
}

/**
 * Every way `css` breaks the budget, as { rule, line, what }: the guard on the CSS as written (what Ariadne
 * sees) and again with var() resolved from the CSS's own :root tokens (what the browser sees).
 */
export function budgetFindings(css, budget = loadBudget()) {
  const tokens = rootTokens(css);
  const seen = new Set();
  const out = [];
  for (const f of [...guardFindings(css, budget), ...scan(css, budget, (v) => resolveVars(v, tokens))]) {
    const key = `${f.rule}|${f.line}|${f.what}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
  }
  return out;
}

/**
 * Spec properties that are motion a script drives and CSS cannot show: a smooth scroll (scrollBy or
 * scrollTo with behavior 'smooth') and a View Transition break no-view-transitions; motion a script repeats
 * (a timer or a loop that runs an animation again and again, with no @keyframes iteration count) breaks
 * no-keyframes. The marker words are not animated properties, so they also break properties.
 */
export const SCRIPT_MOTION = { 'scroll-position': 'no-view-transitions', 'view-transition': 'no-view-transitions', 'script-repeat': 'no-keyframes' };

/** The rule ids an option's declared spec breaks. */
export function specTrips(spec, budget = loadBudget()) {
  const lim = (id) => budget.byId.get(id).limit;
  const trips = new Set();
  if (spec.durationMs > lim('max-duration').maxMs) trips.add('max-duration');
  if (spec.travelPx > lim('max-travel').maxPx) trips.add('max-travel');
  const { min, max } = lim('scale-range');
  if (Array.isArray(spec.scale) && (spec.scale[0] < min || spec.scale[1] > max)) trips.add('scale-range');
  const allowed = new Set(lim('properties').allowed);
  if (Array.isArray(spec.properties) && spec.properties.some((p) => !allowed.has(p))) trips.add('properties');
  for (const p of Array.isArray(spec.properties) ? spec.properties : []) if (SCRIPT_MOTION[p]) trips.add(SCRIPT_MOTION[p]);
  return trips;
}

/**
 * Whether an option's budget label is true (owner decision, 2026-12-28): every rule Ariadne's guard finds in
 * its CSS is in budget.trips, every rule its spec breaks is in budget.trips (motion a script drives, which the
 * CSS cannot show), and budget.trips names nothing else. Its CSS is judged alone, as written: there is no
 * shared stylesheet, so an option without its own reduced-motion block trips reduced-motion. A break that
 * shows only once its own :root tokens are filled in must be in its spec. Returns the problems as strings.
 */
export function labelProblems(o, budget = loadBudget()) {
  const out = [];
  const trips = new Set(o.budget.trips);
  const css = o.use?.css ?? '';
  const guard = new Map();
  for (const f of guardFindings(css, budget)) if (!guard.has(f.rule)) guard.set(f.rule, f);
  const spec = o.spec && typeof o.spec === 'object' ? specTrips(o.spec, budget) : new Set();
  for (const [rule, f] of guard) if (!trips.has(rule)) out.push(`budget.trips leaves out "${rule}", which Ariadne's guard finds in its CSS (line ${f.line}: ${f.what})`);
  for (const rule of spec) if (!trips.has(rule) && !guard.has(rule)) out.push(`budget.trips leaves out "${rule}", which its spec breaks`);
  for (const rule of trips) if (budget.ids.has(rule) && !guard.has(rule) && !spec.has(rule)) out.push(`budget.trips names "${rule}", which neither Ariadne's guard finds in its CSS nor its spec breaks`);
  const tokens = rootTokens(css);
  const hidden = new Map();
  for (const f of scan(css, budget, (v) => resolveVars(v, tokens))) if (!guard.has(f.rule) && !spec.has(f.rule) && !hidden.has(f.rule)) hidden.set(f.rule, f);
  for (const [rule, f] of hidden) out.push(`its CSS breaks "${rule}" once its :root tokens are filled in (line ${f.line}: ${f.what}); say so in its spec`);
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------------------------------

/** Split a <kind>.css into the blocks after each "/* @option <id> *\/" marker comment. */
export function splitBlocks(text, file) {
  const blocks = new Map();
  const errors = [];
  const marks = [...text.matchAll(/^[ \t]*\/\*[ \t]*@option[ \t]+([^\s*]+)[ \t]*\*\/[ \t]*$/gm)];
  marks.forEach((m, i) => {
    const id = m[1];
    const body = text.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : text.length).trim();
    if (blocks.has(id)) errors.push(`${file}: option "${id}": has two @option blocks`);
    blocks.set(id, body);
  });
  return { blocks, errors };
}

const joinLines = (v) => (Array.isArray(v) ? v.join('\n') : v);
const FILE_RE = /^(.+)\.(json|css|js)$/;
/** Files a lane keeps beside its sources that are not a kind: history (read by loadHistory) and handoff notes. */
const LANE_FILE_RE = /^(?:history|handoff)-.+\.json$/;
const HISTORY_RE = /^history-.+\.json$/;
const privateName = (p) => p.source.replace(/\\/g, '');

/**
 * Read the option sources under `dir`: <tier>/<kind>.json with <kind>.css (an "@option <id>" block per
 * option: its use.css) and <kind>.js (the demo module: export default { '<id>': { setup, head } }).
 * Returns { options, demos, errors }; each option carries `_file`, `_tier` and `_kindFile` (dropped at build).
 */
export async function loadSources(dir = HERE) {
  const errors = [];
  const options = [];
  const demos = [];
  for (const tier of TIERS) {
    const tdir = join(dir, tier);
    if (!existsSync(tdir)) continue;
    const names = readdirSync(tdir).sort();
    for (const name of names) {
      const m = name.match(FILE_RE);
      if (!m || LANE_FILE_RE.test(name)) continue;
      const kind = m[1];
      const rel = relative(dir, join(tdir, name));
      if (m[2] !== 'json' && KIND_IDS.has(kind)) {
        const text = readFileSync(join(tdir, name), 'utf8');
        for (const p of PRIVATE) if (p.test(text)) errors.push(`${rel}: names ${privateName(p)}: the private transitions are merged at runtime, never written here (D24)`);
      }
      if (!KIND_IDS.has(kind)) {
        errors.push(`${rel}: "${kind}" is not a kind (${[...KIND_IDS].join(', ')})`);
        continue;
      }
      if (m[2] !== 'json') {
        if (!names.includes(`${kind}.json`)) errors.push(`${rel}: has no ${kind}.json beside it`);
        continue;
      }
      let doc;
      try {
        doc = JSON.parse(readFileSync(join(tdir, name), 'utf8'));
      } catch (e) {
        errors.push(`${rel}: is not JSON (${e.message})`);
        continue;
      }
      if (!doc || !Array.isArray(doc.options)) {
        errors.push(`${rel}: needs { "options": [ ... ] }`);
        continue;
      }
      const cssFile = join(tdir, `${kind}.css`);
      const css = existsSync(cssFile) ? splitBlocks(readFileSync(cssFile, 'utf8'), relative(dir, cssFile)) : { blocks: new Map(), errors: [] };
      errors.push(...css.errors);
      const ids = new Set();
      for (const o of doc.options) {
        if (!o || typeof o !== 'object') {
          errors.push(`${rel}: every option must be an object`);
          continue;
        }
        const opt = { ...o, _file: rel, _tier: tier, _kindFile: kind };
        if (typeof o.id === 'string') ids.add(o.id);
        opt.use = { ...(o.use && typeof o.use === 'object' ? o.use : {}) };
        if (opt.use.css !== undefined) errors.push(`${rel}: option "${o.id}": use.css is written in ${kind}.css as an "@option ${o.id}" block, not in the JSON`);
        opt.use.css = css.blocks.get(o.id) ?? '';
        if (opt.use.js !== undefined) opt.use.js = joinLines(opt.use.js);
        if (opt.demoHtml !== undefined) opt.demoHtml = joinLines(opt.demoHtml);
        options.push(opt);
      }
      for (const id of css.blocks.keys()) if (!ids.has(id)) errors.push(`${relative(dir, cssFile)}: "@option ${id}" names no option in ${name}`);
      const jsFile = join(tdir, `${kind}.js`);
      if (existsSync(jsFile)) {
        const jsRel = relative(dir, jsFile);
        try {
          const mod = await import(pathToFileURL(jsFile).href);
          const map = mod.default;
          if (!map || typeof map !== 'object') errors.push(`${jsRel}: needs "export default { '<option id>': { setup(stage, kit) {} } }"`);
          else {
            for (const [id, d] of Object.entries(map)) {
              if (!ids.has(id)) errors.push(`${jsRel}: "${id}" names no option in ${name}`);
              else if (!d || typeof d !== 'object' || Object.keys(d).some((k) => k !== 'setup' && k !== 'head') || Object.values(d).some((f) => typeof f !== 'function')) {
                errors.push(`${jsRel}: option "${id}": the demo is { setup(stage, kit), head(kit) }, both functions, both optional`);
              }
            }
            demos.push({ tier, kind, file: jsFile, rel: jsRel, ids: Object.keys(map) });
          }
        } catch (e) {
          errors.push(`${jsRel}: does not load as a module (${e.message})`);
        }
      }
    }
  }
  return { options, demos, errors };
}

// ---------------------------------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------------------------------

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** Problems with one history entry, as strings. */
export function historyProblems(h, where) {
  const out = [];
  if (!h || typeof h !== 'object' || Array.isArray(h)) return [`${where}: a history entry must be an object`];
  for (const k of Object.keys(h)) if (!(k in HISTORY_FIELDS)) out.push(`${where}: history field "${k}" is not in the format (${Object.keys(HISTORY_FIELDS).join(', ')}); notes and ratings stay private`);
  for (const [k, need] of Object.entries(HISTORY_FIELDS)) if (need === 'required' && h[k] === undefined) out.push(`${where}: history field "${k}" is missing`);
  if (h.site !== undefined && !isStr(h.site)) out.push(`${where}: history site must be a string`);
  if (h.date !== undefined && !(typeof h.date === 'string' && DATE_RE.test(h.date))) out.push(`${where}: history date must be YYYY-MM-DD`);
  if (h.offeredAs !== undefined && !isStr(h.offeredAs)) out.push(`${where}: history offeredAs must be a string`);
  if (h.panelMean !== undefined && !(isNum(h.panelMean) && h.panelMean >= 0 && h.panelMean <= 10)) out.push(`${where}: history panelMean must be a number from 0 to 10`);
  if (h.flags !== undefined && !(Array.isArray(h.flags) && h.flags.every(isStr))) out.push(`${where}: history flags must be a list of strings`);
  if (h.picked !== undefined && typeof h.picked !== 'boolean') out.push(`${where}: history picked must be true or false`);
  if (h.picked === true && !ROLES.includes(h.pickedBy)) out.push(`${where}: history pickedBy must be a role (${ROLES.join(', ')}) when picked is true`);
  if (h.picked === false && h.pickedBy !== undefined) out.push(`${where}: history pickedBy is only set when picked is true`);
  const text = JSON.stringify(h);
  for (const p of PRIVATE) if (p.test(text)) out.push(`${where}: names ${privateName(p)}: the private transitions are merged at runtime, never written here (D24)`);
  return out;
}

/**
 * The classes a rule belongs to: in each selector of the list, the class that leads the first compound
 * starting with a class, or with an element name and then a class (".mk-toasts" in
 * ".mk-toasts:is(:hover) .mk-toast.is-leaving", ".nt-quiet" in ".nt-quiet .mk-toast", ".mk-bounce" in
 * 'html[data-motion="reduce"] .mk-bounce', ".imv-settle" in "dialog.imv-settle[open]", ".mk-wiping" in
 * "html.mk-wiping"). Classes further on, state
 * classes after it (.is-open) and classes inside :is(), :not() and the like are shared words, so an option
 * may restyle the kit's .mk-toast under its own leading class (README: a class that leads a selector
 * belongs to one option).
 */
export function classesOf(prelude) {
  let s = prelude.replace(/"[^"]*"|'[^']*'/g, '');
  for (let k = 0; k < 8 && /\([^()]*\)/.test(s); k++) s = s.replace(/\([^()]*\)/g, '');
  const out = new Set();
  for (const selector of s.split(',')) {
    for (const compound of selector.split(/[\s>+~]+/)) {
      const m = compound.match(/^(?:[a-zA-Z][\w-]*)?\.(-?[_a-zA-Z][\w-]*)/);
      if (m) { out.add(m[1]); break; }
    }
  }
  return out;
}

/**
 * Check loaded options against the format and the budget. `minPerKind` counts options by their own kind
 * (not alsoFits) for each kind in `kinds` (default: the core kinds; extra kinds have no minimum). Returns a
 * list of problems.
 */
export function validateOptions(options, budget = loadBudget(), { minPerKind = 0, kinds = null } = {}) {
  const errors = [];
  const seen = new Map();
  const demos = new Map();
  for (const o of options) {
    const id = typeof o.id === 'string' ? o.id : '(no id)';
    const at = `${o._file ?? 'option'}: option "${id}"`;
    const bad = (what) => errors.push(`${at}: ${what}`);
    for (const k of Object.keys(o)) if (!k.startsWith('_') && !(k in OPTION_FIELDS)) bad(`field "${k}" is not in the format`);
    for (const [k, need] of Object.entries(OPTION_FIELDS)) if (need === 'required' && (o[k] === undefined || o[k] === null || o[k] === '')) bad(`${k} is missing`);
    if (o.id !== undefined && !(typeof o.id === 'string' && ID_RE.test(o.id))) bad('id must be lower-case letters, digits and hyphens');
    if (typeof o.id === 'string') {
      if (seen.has(o.id)) bad(`id is also used in ${seen.get(o.id)}`);
      else seen.set(o.id, o._file);
    }
    if (o.kind !== undefined) {
      if (!KIND_IDS.has(o.kind)) bad(`kind "${o.kind}" is not a kind`);
      else if (o._kindFile && o.kind !== o._kindFile) bad(`kind "${o.kind}" is filed in ${o._kindFile}.json`);
    }
    if (o.alsoFits !== undefined) {
      if (!Array.isArray(o.alsoFits)) bad('alsoFits must be a list of kinds');
      else {
        for (const k of o.alsoFits) {
          if (!KIND_IDS.has(k)) bad(`alsoFits "${k}" is not a kind`);
          else if (k === o.kind) bad(`alsoFits repeats its own kind "${k}"`);
        }
        if (new Set(o.alsoFits).size !== o.alsoFits.length) bad('alsoFits names a kind twice');
      }
    }
    for (const k of ['name', 'sees', 'reducedMotion', 'touch']) if (o[k] !== undefined && !isStr(o[k])) bad(`${k} must be a sentence`);
    if (o.trigger !== undefined) {
      if (!Array.isArray(o.trigger) || !o.trigger.length) bad(`trigger must be a list of ${TRIGGERS.join('|')}`);
      else {
        for (const t of o.trigger) if (!TRIGGERS.includes(t)) bad(`trigger "${t}" is not one of ${TRIGGERS.join('|')}`);
        if (new Set(o.trigger).size !== o.trigger.length) bad('trigger names one twice');
        if (o.trigger.includes('hover') && !isStr(o.hoverTwin)) bad('hoverTwin is missing: a hover needs a focus twin (what a keyboard user sees instead)');
      }
    }
    if (o.hoverTwin !== undefined && !isStr(o.hoverTwin)) bad('hoverTwin must be a sentence');
    if (o.spec !== undefined && o.spec !== null) {
      const s = o.spec;
      if (typeof s !== 'object') bad('spec must be an object');
      else {
        for (const k of Object.keys(s)) if (!SPEC_FIELDS.includes(k)) bad(`spec.${k} is not in the format`);
        for (const k of SPEC_FIELDS) if (s[k] === undefined) bad(`spec.${k} is missing`);
        if (s.durationMs !== undefined && !(isNum(s.durationMs) && s.durationMs >= 0)) bad('spec.durationMs must be a number of ms');
        if (s.easing !== undefined && !isStr(s.easing)) bad('spec.easing must be a CSS easing');
        if (s.travelPx !== undefined && !(isNum(s.travelPx) && s.travelPx >= 0)) bad('spec.travelPx must be a number of px');
        if (s.scale !== undefined && s.scale !== null && !(Array.isArray(s.scale) && s.scale.length === 2 && s.scale.every(isNum) && s.scale[0] <= s.scale[1])) bad('spec.scale must be [min, max] or null');
        if (s.properties !== undefined && !(Array.isArray(s.properties) && s.properties.length && s.properties.every(isStr))) bad('spec.properties must list the properties that move');
      }
    }
    if (o.liveliness !== undefined && !LIVELINESS.includes(o.liveliness)) bad(`liveliness must be ${LIVELINESS.join('|')}`);
    if (o.layout !== undefined && !LAYOUTS.includes(o.layout)) bad(`layout must be ${LAYOUTS.join('|')}`);
    if (o.budget !== undefined && o.budget !== null) {
      const b = o.budget;
      if (typeof b !== 'object' || typeof b.fits !== 'boolean' || !Array.isArray(b.trips)) bad('budget must be { fits: bool, trips: [rule id] }');
      else {
        for (const k of Object.keys(b)) if (k !== 'fits' && k !== 'trips') bad(`budget.${k} is not in the format`);
        for (const t of b.trips) if (!budget.ids.has(t)) bad(`budget.trips "${t}" is not a rule in budget.json (${[...budget.ids].join(', ')})`);
        if (new Set(b.trips).size !== b.trips.length) bad('budget.trips names a rule twice');
        if (b.fits !== (b.trips.length === 0)) bad('budget.fits must be true exactly when budget.trips is empty');
        for (const p of labelProblems(o, budget)) bad(p);
      }
    }
    if (o.use !== undefined) {
      const u = o.use;
      for (const k of Object.keys(u)) if (k !== 'css' && k !== 'js') bad(`use.${k} is not in the format`);
      if (u.js !== undefined && !isStr(u.js)) bad('use.js must be code');
      if (!isStr(u.css) && !isStr(u.js)) bad(`use has no code: write an "@option ${id}" block in ${o._kindFile ?? '<kind>'}.css, or use.js`);
    }
    if (o.demo !== undefined) {
      if (!(typeof o.demo === 'string' && /^[a-z][a-z0-9-]*$/.test(o.demo))) bad('demo must be an element id');
      else if (demos.has(o.demo)) bad(`demo "${o.demo}" is also the demo of "${demos.get(o.demo)}"`);
      else demos.set(o.demo, id);
    }
    if (o.demoHtml !== undefined && !isStr(o.demoHtml)) bad('demoHtml must be the demo\'s markup');
    if (o.history !== undefined) {
      if (!Array.isArray(o.history)) bad('history must be a list');
      else o.history.forEach((h, i) => errors.push(...historyProblems(h, `${at} history[${i}]`)));
    }
    if (o.sources !== undefined) {
      if (!Array.isArray(o.sources) || !o.sources.length) bad('sources must list where it came from');
      else o.sources.forEach((s, i) => {
        if (!s || typeof s !== 'object') return bad(`sources[${i}] must be an object`);
        for (const k of Object.keys(s)) if (!SOURCE_FIELDS.includes(k)) bad(`sources[${i}].${k} is not in the format`);
        for (const k of SOURCE_FIELDS) if (!isStr(s[k])) bad(`sources[${i}].${k} is missing`);
        if (isStr(s.url) && !/^https:\/\//.test(s.url)) bad(`sources[${i}].url must be https`);
      });
    }
    const text = JSON.stringify({ ...o, _file: undefined });
    for (const p of PRIVATE) if (p.test(text)) bad(`names ${privateName(p)}: the private transitions are merged at runtime, never written here (D24)`);
  }

  // Options share one page: a class belongs to one option unless every rule styling it is the same in
  // each, and a :root token has one value.
  const classRules = new Map();
  const tokens = new Map();
  for (const o of options) {
    const css = o.use?.css;
    if (!css) continue;
    const sigs = new Map();
    for (const r of cssRules(css)) {
      if (r.prelude === ':root' && !r.context.length) {
        for (const { prop, value } of decls(r.body)) {
          if (!prop.startsWith('--')) continue;
          const had = tokens.get(prop);
          if (had && had.value !== value) errors.push(`${o._file}: option "${o.id}": :root ${prop} is "${value}" here and "${had.value}" in "${had.id}"`);
          else if (!had) tokens.set(prop, { value, id: o.id });
        }
        continue;
      }
      const sig = `${r.context.join(' ')}|${r.prelude.replace(/\s+/g, ' ')}|${r.body.replace(/\s+/g, ' ').trim()}`;
      for (const c of classesOf(r.prelude)) {
        if (!sigs.has(c)) sigs.set(c, new Set());
        sigs.get(c).add(sig);
      }
    }
    for (const [c, set] of sigs) {
      const key = [...set].sort().join('\n');
      const had = classRules.get(c);
      if (!had) classRules.set(c, { key, id: o.id });
      else if (had.key !== key) errors.push(`${o._file}: option "${o.id}": class .${c} is also styled by "${had.id}" (give it its own class, or the same rules)`);
    }
  }

  const want = kinds ?? KINDS.filter((k) => k.core).map((k) => k.id);
  for (const k of want) {
    if (!KIND_IDS.has(k)) {
      errors.push(`--kinds: "${k}" is not a kind`);
      continue;
    }
    const n = options.filter((o) => o.kind === k).length;
    if (n < minPerKind) errors.push(`kind "${k}" has ${n} option(s), fewer than --min-per-kind ${minPerKind}`);
  }
  return errors;
}

/**
 * Read every history-*.json in `dir` and in each tier folder under it (seed/, harvest/, new/), each
 * { "<option id>": [history entry, ...] }. Files are named by their path from `dir` ("harvest/history-a.json").
 */
export function loadHistory(dir = HERE) {
  const errors = [];
  const files = [];
  for (const sub of ['', ...TIERS]) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const n of readdirSync(d).filter((x) => HISTORY_RE.test(x)).sort()) files.push(sub ? `${sub}/${n}` : n);
  }
  const entries = [];
  for (const n of files) {
    let doc;
    try {
      doc = JSON.parse(readFileSync(join(dir, n), 'utf8'));
    } catch (e) {
      errors.push(`${n}: is not JSON (${e.message})`);
      continue;
    }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
      errors.push(`${n}: must be { "<option id>": [ history entries ] }`);
      continue;
    }
    for (const [id, list] of Object.entries(doc)) {
      if (!Array.isArray(list)) {
        errors.push(`${n}: "${id}" must map to a list of history entries`);
        continue;
      }
      list.forEach((h, i) => {
        const p = historyProblems(h, `${n}: option "${id}" [${i}]`);
        if (p.length) errors.push(...p);
        else entries.push({ file: n, id, entry: h });
      });
    }
  }
  return { entries, errors };
}

/** Append history entries to their options (in place). An id no option has is an error. */
export function mergeHistory(options, entries) {
  const byId = new Map(options.map((o) => [o.id, o]));
  const errors = [];
  for (const { file, id, entry } of entries) {
    const o = byId.get(id);
    if (!o) {
      errors.push(`${file}: "${id}" is not an option id in the catalogue`);
      continue;
    }
    o.history = [...(o.history ?? []), entry];
  }
  return errors;
}

/** Load, check and merge history for everything under `dir`. */
export async function validateCatalogue(dir = HERE, { minPerKind = 0, kinds = null, budgetFile = BUDGET_FILE } = {}) {
  const budget = loadBudget(budgetFile);
  const { options, demos, errors } = await loadSources(dir);
  const hist = loadHistory(dir);
  errors.push(...hist.errors);
  errors.push(...validateOptions(options, budget, { minPerKind, kinds }));
  errors.push(...mergeHistory(options, hist.entries));
  return { options, demos, budget, errors };
}

/** The command line's --min-per-kind unless given (the release rule: ten options in each core kind). */
export const CLI_MIN_PER_KIND = 10;

/**
 * Parse --min-per-kind, --kinds, --source and --version; the rest are positional. --min-per-kind defaults to
 * CLI_MIN_PER_KIND here only; the library calls (validateOptions, validateCatalogue, build) keep 0 so a small
 * test source still passes.
 */
export function parseArgs(argv) {
  const out = { minPerKind: CLI_MIN_PER_KIND, kinds: null, source: HERE, version: undefined, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const eq = a.indexOf('=');
      if (eq > 0) return a.slice(eq + 1);
      if (i + 1 >= argv.length) throw new Error(`${a} needs a value`);
      return argv[++i];
    };
    const flag = a.split('=')[0];
    if (flag === '--min-per-kind') {
      out.minPerKind = Number(val());
      if (!Number.isInteger(out.minPerKind) || out.minPerKind < 0) throw new Error('--min-per-kind must be a whole number');
    } else if (flag === '--kinds') out.kinds = val().split(',').map((s) => s.trim()).filter(Boolean);
    else if (flag === '--source') out.source = resolve(val());
    else if (flag === '--version') out.version = val();
    else if (a.startsWith('--')) throw new Error(`unknown option ${a}`);
    else out.rest.push(a);
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`validate: ${e.message}`);
    process.exit(2);
  }
  const { options, errors } = await validateCatalogue(args.source, args);
  if (errors.length) {
    for (const e of errors) console.error(e);
    console.error(`validate: ${errors.length} problem(s) in ${options.length} option(s)`);
    process.exit(1);
  }
  const per = KINDS.filter((k) => options.some((o) => o.kind === k.id)).map((k) => `${k.id} ${options.filter((o) => o.kind === k.id).length}`).join(', ');
  console.log(`validate: ${options.length} option(s) are good${per ? ` (${per})` : ''}`);
}
