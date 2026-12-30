// Story motion-catalogue-release (AC3): every option's copyable use.js, read without a browser.
// The behaviour is in catalogue/specs/motion-catalogue-release.feature, rule "Every use.js is a block or a
// module and binds only to its own elements". The code is read with loadSources(), so it is what the build
// shows. dostal-tools has no JavaScript parser, so the checks are:
//  - its form: an ES module (a line starts with import or export), a comment only (a CSS-only option), or a
//    classic script whose top level holds only blocks { }: two copies parse as one classic script, no line
//    starts with const, let, var, function, async function or class, nothing but { } and ; sits outside a
//    block, and running it in an empty context leaves no global name (a function declared inside a block of
//    a sloppy classic script is global: Annex B);
//  - a module says to paste it as <script type="module"> and parses; no snippet is an HTML <script> tag;
//  - document.querySelector, querySelectorAll and getElementById name only what the option marks: one of its
//    own leading classes, a data- attribute (or attribute value) no other option's script queries, or an id
//    its sketch shows and no other option's sketch does; the shared markers [data-thsw-toggle], [data-imv]
//    and [data-say] never count without a value, and the kit's imageViewer(document) needs a selector;
//  - every snippet with code has a comment line that sketches its markup (// <tag ...>);
//  - a snippet that reads prefers-reduced-motion also reads html[data-motion="reduce"];
//  - no copyable CSS or script reads a catalogue page token (--cat-*), and a sketch that uses
//    .visually-hidden finds it defined in its own CSS;
//  - every option whose sees or spec differs from the release base (1fda093) has a revised entry in
//    history-release.json, and each such entry is in its option's merged history. Presence, not position:
//    history is merged in file read order, so a revised entry need not be the last one. A clone without the
//    base fetches it from origin (--depth=1 in a shallow clone); when it cannot, the check fails, never skips.
// Each check is also run on planted faults below, so a check that cannot fail fails here.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Script, createContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SOURCE_DIR, classesOf, cssRules, loadSources, validateCatalogue } from '../catalogue/validate.mjs';

const SOURCE = process.env.CATALOGUE_SOURCE || SOURCE_DIR;

// ---------------------------------------------------------------------------------------------------
// Reading a snippet
// ---------------------------------------------------------------------------------------------------

const REGEX_BEFORE = new Set([...'(,=:[!&|?{};+-*%<>~^']);
const REGEX_WORDS = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

/**
 * Walk a script as tokens enough to know comments, strings, template literals and regex literals.
 * Returns { code: the text without comments, comments: [comment text], outside: [the line of each thing that
 * sits outside every block at the top level, other than { } and ;] }.
 */
export function scan(src) {
  let code = '';
  const comments = [];
  const outside = [];
  let depth = 0;
  const templates = []; // the brace depth at which each open `${` began
  let prev = '';
  let word = '';
  const lineAt = (i) => src.slice(src.lastIndexOf('\n', i - 1) + 1, src.indexOf('\n', i) < 0 ? src.length : src.indexOf('\n', i)).trim();
  const template = (i) => { // from just after ` or }, to the closing ` or a `${`
    let j = i;
    while (j < src.length) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === '`') return { end: j + 1, open: false };
      if (src[j] === '$' && src[j + 1] === '{') return { end: j + 2, open: true };
      j++;
    }
    return { end: j, open: false };
  };
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      const e = src.indexOf('\n', i);
      const end = e < 0 ? src.length : e;
      comments.push(src.slice(i + 2, end));
      i = end;
      continue;
    }
    if (c === '/' && n === '*') {
      const e = src.indexOf('*/', i + 2);
      const end = e < 0 ? src.length : e + 2;
      comments.push(src.slice(i + 2, end - 2));
      i = end;
      continue;
    }
    if (/\s/.test(c)) { code += c; i++; continue; }
    if (depth === 0 && templates.length === 0 && !'{};'.includes(c)) outside.push(lineAt(i));
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      code += src.slice(i, j + 1);
      i = j + 1;
      prev = 'a';
      word = '';
      continue;
    }
    if (c === '`') {
      const t = template(i + 1);
      code += src.slice(i, t.end);
      if (t.open) { templates.push(depth); depth++; }
      i = t.end;
      prev = t.open ? '{' : 'a';
      word = '';
      continue;
    }
    if (c === '}' && templates.length && templates[templates.length - 1] === depth - 1) {
      templates.pop();
      depth--;
      const t = template(i + 1);
      code += src.slice(i, t.end);
      if (t.open) { templates.push(depth); depth++; }
      i = t.end;
      prev = t.open ? '{' : 'a';
      continue;
    }
    if (c === '/' && (prev === '' || REGEX_BEFORE.has(prev) || REGEX_WORDS.has(word))) {
      let j = i + 1;
      let cls = false;
      while (j < src.length && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '[') cls = true;
        else if (src[j] === ']') cls = false;
        else if (src[j] === '/' && !cls) break;
        j++;
      }
      j++;
      while (/[a-z]/i.test(src[j] ?? '')) j++;
      code += src.slice(i, j);
      i = j;
      prev = 'a';
      word = '';
      continue;
    }
    if (c === '{') depth++;
    if (c === '}') depth--;
    if (/[\w$]/.test(c)) {
      let j = i;
      while (j < src.length && /[\w$]/.test(src[j])) j++;
      word = src.slice(i, j);
      code += word;
      prev = 'a';
      i = j;
      continue;
    }
    word = '';
    prev = c;
    code += c;
    i++;
  }
  return { code, comments, outside };
}

/** 'module', 'comment' (no code, a CSS-only option) or 'classic'. */
export function formOf(js) {
  if (!scan(js).code.trim()) return 'comment';
  return /^\s*(import|export)\b/m.test(js) ? 'module' : 'classic';
}

/** The comment lines that sketch markup: a line comment whose text starts with an HTML tag. */
export const sketchLines = (js) => js.split('\n').map((l) => l.match(/^\s*\/\/\s?(\s*<[a-zA-Z][\s\S]*)$/)).filter(Boolean).map((m) => m[1]);

const DECL_LINE = /^(?:const|let|var|(?:async\s+)?function\*?|class)\s/m;

/** The global names a classic script leaves when it runs in an empty context (var, and functions in blocks). */
function leakedNames(js) {
  const ctx = createContext({});
  const names = () => new Script('Object.getOwnPropertyNames(globalThis)').runInContext(ctx);
  const before = new Set(names());
  try {
    new Script(js).runInContext(ctx, { timeout: 100 });
  } catch {
    // the snippet needs a page; what it declared is already there
  }
  return names().filter((x) => !before.has(x));
}

// ---------------------------------------------------------------------------------------------------
// The checks: each returns a list of problems, each naming the option
// ---------------------------------------------------------------------------------------------------

/** Its form, and for a classic script, that it declares nothing at the top level. */
export function formProblems(o) {
  const js = o.use?.js;
  if (!js) return [];
  const at = `"${o.id}"`;
  const out = [];
  const { code } = scan(js);
  if (/^\s*</.test(code)) return [`${at}: use.js is HTML (${code.trim().split('\n')[0]}), not a script: make it a module`];
  const form = formOf(js);
  if (form === 'comment') return [];
  if (form === 'module') {
    if (!/type="module"/.test(scan(js).comments.join('\n'))) out.push(`${at}: a module must say in its comment to paste it as <script type="module">`);
    const body = js
      .replace(/^\s*import\b[\s\S]*?\bfrom\s*(['"])[^'"]+\1\s*;?/gm, '')
      .replace(/^\s*import\s*(['"])[^'"]+\1\s*;?/gm, '')
      .replace(/^(\s*)export\s+(?:default\s+)?/gm, '$1');
    try {
      new Script(`(async () => {\n${body}\n})`);
    } catch (e) {
      out.push(`${at}: the module does not parse (${e.message})`);
    }
    return out;
  }
  try {
    new Script(`${js}\n${js}`);
  } catch (e) {
    out.push(`${at}: two copies do not parse as one classic script (${e.message})`);
  }
  const decl = js.match(DECL_LINE);
  if (decl) out.push(`${at}: declares "${js.slice(decl.index).split('\n')[0].trim()}" at the top level`);
  const { outside } = scan(js);
  if (outside.length) out.push(`${at}: has code outside a block { } at the top level: "${outside[0]}"`);
  const leaked = leakedNames(js);
  if (leaked.length) out.push(`${at}: leaves the global name(s) ${leaked.join(', ')} (a function declared in a block of a classic script is global: use const)`);
  return out;
}

const DOC_QUERY = /document\.(querySelector(?:All)?|getElementById|getElementsByClassName)\(\s*(['"`])((?:\\.|(?!\2)[^\\])*)\2/g;
const NAMED_SHARED = ['[data-thsw-toggle]', '[data-imv]', '[data-say]'];
/** Lookups that read the page and bind nothing; each one is named with its reason. */
export const READ_ONLY = {
  'h-pages-picture': { 'a[href]': 'finds the link to the page it came from, to name its picture; it adds no listener' },
};

/** What every option marks: leading classes (and who leads each), sketch ids, data- attributes and values its script queries. */
export function marks(options) {
  const classOwners = new Map();
  const idOwners = new Map();
  const attrOwners = new Map();
  const add = (map, key, id) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(id); };
  for (const o of options) {
    for (const r of cssRules(o.use?.css ?? '')) if (r.prelude !== ':root') for (const c of classesOf(r.prelude)) add(classOwners, c, o.id);
    const js = o.use?.js ?? '';
    for (const line of sketchLines(js)) for (const m of line.matchAll(/\bid="([^"]+)"/g)) add(idOwners, m[1], o.id);
    for (const m of js.matchAll(DOC_QUERY)) {
      for (const a of m[3].matchAll(/\[\s*(data-[\w-]+)\s*(?:[~|^$*]?=\s*(['"]?)([^'"\]]*)\2)?\s*\]/g)) {
        add(attrOwners, a[1], o.id);
        if (a[3] !== undefined) add(attrOwners, `${a[1]}=${a[3]}`, o.id);
      }
    }
  }
  return { classOwners, idOwners, attrOwners };
}

const only = (map, key, id) => map.get(key)?.size === 1 && map.get(key).has(id);

/** Every document-level query names only what this option marks. */
export function selectorProblems(o, m) {
  const js = o.use?.js;
  if (!js) return [];
  const out = [];
  const { code } = scan(js);
  for (const q of code.matchAll(DOC_QUERY)) {
    const [, method, , sel] = q;
    if (READ_ONLY[o.id]?.[sel]) continue;
    const at = `"${o.id}": document.${method}('${sel}')`;
    if (method === 'getElementById') {
      if (!only(m.idOwners, sel, o.id)) out.push(`${at}: the id must be in this option's sketch, and in no other option's`);
      continue;
    }
    const shared = NAMED_SHARED.find((s) => sel.includes(s));
    const own = [...sel.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].some((c) => only(m.classOwners, c[1], o.id))
      || [...sel.matchAll(/#([\w-]+)/g)].some((c) => only(m.idOwners, c[1], o.id))
      || [...sel.matchAll(/\[\s*(data-[\w-]+)\s*(?:[~|^$*]?=\s*(['"]?)([^'"\]]*)\2)?\s*\]/g)]
        .some((a) => (a[3] === undefined ? !NAMED_SHARED.includes(`[${a[1]}]`) && only(m.attrOwners, a[1], o.id) : only(m.attrOwners, `${a[1]}=${a[3]}`, o.id)));
    if (shared && !own) out.push(`${at}: ${shared} is a marker several options share; query this option's own value or class`);
    else if (!own) out.push(`${at}: names no class, data- value or sketched id of this option alone (a generic or shared selector binds other options' elements)`);
  }
  // The kit's image viewer binds every picture link under its root unless it is given the option's selector.
  if (/\bimageViewer\(\s*document\s*\)/.test(code)) out.push(`"${o.id}": imageViewer(document) binds every picture link on the page; pass { selector } for the links this option marks`);
  return out;
}

/** A snippet with code sketches its markup in a comment line. */
export function sketchProblems(o) {
  const js = o.use?.js;
  if (!js || formOf(js) === 'comment') return [];
  return sketchLines(js).length ? [] : [`"${o.id}": its use.js has code but no comment line sketching its markup (// <tag ...>)`];
}

/** Reading prefers-reduced-motion means reading html[data-motion="reduce"] too. */
export function reducedProblems(o) {
  const { code } = scan(o.use?.js ?? '');
  if (!/prefers-reduced-motion/.test(code)) return [];
  return /dataset\.motion\s*===\s*['"]reduce['"]|\[data-motion=\\?["']?reduce/.test(code) ? [] : [`"${o.id}": reads prefers-reduced-motion but not html[data-motion="reduce"]`];
}

/** No catalogue page token in copyable code; .visually-hidden defined where the sketch uses it. */
export function standAloneProblems(o) {
  const out = [];
  const css = o.use?.css ?? '';
  const js = o.use?.js ?? '';
  const cat = [...new Set([...`${css}\n${scan(js).code}`.matchAll(/var\(\s*(--cat-[\w-]+)/g)].map((x) => x[1]))];
  if (cat.length) out.push(`"${o.id}": its copyable code reads the catalogue page token(s) ${cat.join(', ')}`);
  if (sketchLines(js).some((l) => /class="[^"]*\bvisually-hidden\b/.test(l)) && !cssRules(css).some((r) => /(^|[\s,])\.visually-hidden(?![\w-])/.test(r.prelude))) {
    out.push(`"${o.id}": its sketch uses .visually-hidden but its CSS does not define it`);
  }
  return out;
}

export function sweep(options) {
  const m = marks(options);
  return {
    form: options.flatMap(formProblems),
    selectors: options.flatMap((o) => selectorProblems(o, m)),
    sketch: options.flatMap(sketchProblems),
    reduced: options.flatMap(reducedProblems),
    standAlone: options.flatMap(standAloneProblems),
  };
}

/** A revised entry (decision D5). */
export const isRevised = (h) => h?.site === 'motion catalogue' && h.date === '2026-12-30' && /^revised: \S/.test(h.offeredAs ?? '')
  && h.picked === false && h.pickedBy === undefined && Array.isArray(h.flags) && h.flags.includes('revised');

/**
 * Options whose sees or spec changed against `base` (id -> { sees, spec }) with no revised entry in their merged
 * history, and revised entries in `release` (history-release.json) that are malformed or missing from their option.
 */
export function revisedProblems(options, base, release) {
  const out = [];
  const byId = new Map(options.map((o) => [o.id, o]));
  for (const o of options) {
    const b = base.get(o.id);
    if (!b) continue;
    const what = [b.sees !== o.sees && 'sees', JSON.stringify(b.spec) !== JSON.stringify(o.spec) && 'spec'].filter(Boolean);
    if (what.length && !(o.history ?? []).some(isRevised)) out.push(`"${o.id}": its ${what.join(' and ')} changed since the release base, and its history holds no revised entry`);
  }
  for (const [id, list] of Object.entries(release)) {
    for (const h of list) {
      if (!isRevised(h)) out.push(`"${id}": history-release.json entry ${JSON.stringify(h)} is not a revised entry (site "motion catalogue", date 2026-12-30, offeredAs "revised: <what>", picked false, flags ["revised"])`);
      else if (!(byId.get(id)?.history ?? []).some((x) => JSON.stringify(x) === JSON.stringify(h))) out.push(`"${id}": its revised entry is not in its merged history`);
    }
  }
  return out;
}

export const RELEASE_BASE = '1fda093610417e0bba724bec64db3f66a4b00b2d';

/**
 * Make sure commit `sha` is in the clone at `cwd`: when it is missing, fetch it from origin (in a shallow clone
 * with --depth=1, so the clone stays shallow; else in full). Returns null when it is there, or a message saying
 * why it cannot be (not a git checkout, no origin, the fetch failed), which the test fails with: it never skips.
 */
export function ensureCommit(sha, cwd) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const has = () => { try { git('cat-file', '-e', `${sha}^{commit}`); return true; } catch { return false; } };
  let shallow;
  try {
    shallow = git('rev-parse', '--is-shallow-repository').trim() === 'true';
  } catch {
    return `the release base ${sha.slice(0, 7)} cannot be read: ${cwd} is not a git checkout`;
  }
  if (has()) return null;
  try {
    git('fetch', '--quiet', '--no-tags', ...(shallow ? ['--depth=1'] : []), 'origin', sha);
  } catch (e) {
    const lines = String(e.stderr || e.message).trim().split('\n');
    const why = (lines.find((l) => /^fatal:/.test(l)) ?? lines[0]).replace(/^fatal:\s*/, '');
    return `the release base ${sha.slice(0, 7)} is not in this ${shallow ? 'shallow ' : ''}clone and could not be fetched from origin (${why}); fetch it (git fetch --depth=1 origin ${sha}) or unshallow the clone`;
  }
  return has() ? null : `the release base ${sha.slice(0, 7)} is still not in this clone after fetching it from origin`;
}

/** sees and spec per option at the release base, read with git (fetched first if the clone lacks it). */
function baseTexts(rel = 'motion-kit/catalogue') {
  const missing = ensureCommit(RELEASE_BASE, SOURCE_DIR);
  if (missing) return { missing };
  const git = (...args) => execFileSync('git', args, { cwd: SOURCE_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const at = (path) => git('show', `${RELEASE_BASE}:${rel}/${path}`);
  const map = new Map();
  const names = git('ls-tree', '-r', '--name-only', '--full-tree', RELEASE_BASE, `${rel}/`)
    .split('\n').filter((n) => /\/(seed|harvest|new)\/[\w-]+\.json$/.test(n) && !/\/(history|handoff)-/.test(n));
  for (const n of names) for (const o of JSON.parse(at(n.slice(rel.length + 1))).options ?? []) map.set(o.id, { sees: o.sees, spec: o.spec });
  return { map };
}

// ---------------------------------------------------------------------------------------------------
// The catalogue
// ---------------------------------------------------------------------------------------------------

const { options } = await loadSources(SOURCE);
const found = sweep(options);

describe('every option\'s use.js, as the build sees it (AC3)', () => {
  test('each is a block { }, an ES module, or a comment for a CSS-only option; kit-title-morph is a module', () => {
    const forms = {};
    for (const o of options.filter((x) => x.use?.js)) forms[formOf(o.use.js)] = (forms[formOf(o.use.js)] ?? 0) + 1;
    console.log(`# catalogue.usejs.forms = ${JSON.stringify(forms)} of ${options.filter((x) => x.use?.js).length}`);
    assert.deepEqual(found.form, []);
    const morph = options.find((o) => o.id === 'kit-title-morph');
    if (morph) assert.equal(formOf(morph.use.js), 'module');
  });

  test('a script binds only to elements its option marks', () => assert.deepEqual(found.selectors, []));
  test('every script sketches its markup in its comment', () => assert.deepEqual(found.sketch, []));
  test('a script that reads prefers-reduced-motion also reads html[data-motion="reduce"]', () => assert.deepEqual(found.reduced, []));
  test('copyable code reads no catalogue page token and defines the hidden-text class it sketches', () => assert.deepEqual(found.standAlone, []));
});

describe('spec and text changes are recorded (decision D5)', () => {
  test('every option whose sees or spec changed since 1fda093 holds a revised entry, wherever it sits in its history', async () => {
    const { missing, map: base } = baseTexts();
    assert.equal(missing, undefined, missing);
    assert.ok(base.size >= 150, `the base was read (${base.size} options)`);
    const { options: merged } = await validateCatalogue(SOURCE);
    const file = join(SOURCE, 'history-release.json');
    const release = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    console.log(`# catalogue.revised_entries = ${Object.keys(release).length}`);
    assert.deepEqual(revisedProblems(merged, base, release), []);
  });
});

// ---------------------------------------------------------------------------------------------------
// Planted faults: each check must fail and name the option
// ---------------------------------------------------------------------------------------------------

const CSS = '.pl-own { opacity: 1; }';
const SKETCH = '// <div class="pl-own" id="pl-root" data-pl-part="a"></div>';
const plant = (js, over = {}) => ({ id: 'planted', use: { js: `${SKETCH}\n${js}`, css: CSS }, ...over });
const other = { id: 'other', use: { js: "// <p data-say></p>\n{\n  document.querySelector('[data-say]');\n  document.querySelector('[data-pl-shared]');\n}", css: '.ot-own { opacity: 1; }' } };
/** The sweep over the planted option beside another one, keeping the problems that name the planted one. */
const mine = (found) => Object.fromEntries(Object.entries(found).map(([k, list]) => [k, list.filter((p) => p.startsWith('"planted"'))]));
const run = (o) => mine(sweep([o, other]));
const names = (list) => assert.ok(list.length > 0, 'the check fails and names the planted option');

describe('the sweep catches each planted fault', () => {
  for (const code of [
    'const fine = () => matchMedia("(hover: hover)").matches;',
    'function tabs() {}',
    'async function load() {}',
    'class Strip {}',
    'for (const row of rows) {}',
    '{\n  for (const row of document.querySelectorAll(".pl-own")) row.hidden = false;\n}\nconst still = 1;',
  ]) {
    test(`a top-level name or statement: ${code.split('\n').pop()}`, () => names(run(plant(code)).form));
  }

  test('a function declared inside a block is global in a classic script', () => {
    const p = run(plant('{\n  function tabs(list) { return list; }\n  tabs([]);\n}')).form;
    names(p);
    assert.match(p.join('\n'), /global name\(s\) tabs/);
  });

  test('an HTML <script> tag, and a module that does not say type="module"', () => {
    names(run(plant('<script type="module">\n  import { titleMorph } from "./motion-kit.js";\n</script>')).form);
    names(run(plant("import { titleMorph } from './motion-kit.js';\ntitleMorph();")).form);
    assert.deepEqual(run(plant("// Paste as <script type=\"module\">.\nimport { titleMorph } from './motion-kit.js';\ntitleMorph();")).form, []);
  });

  for (const sel of ['[data-thsw-toggle]', 'a[href][data-imv] > img', '[data-say]', 'h1', '.row', 'a[href]']) {
    test(`a shared or generic selector on the whole document: ${sel}`, () => {
      const p = run(plant(`{\n  for (const el of document.querySelectorAll('${sel}')) el.hidden = false;\n}`)).selectors;
      names(p);
      assert.ok(p.every((x) => x.includes(sel)), `names the selector: ${p}`);
    });
  }

  test('the kit image viewer on the whole document with no selector', () => {
    names(run(plant("// Paste it as <script type=\"module\">.\nimport { imageViewer } from './motion-kit.js';\nimageViewer(document);")).selectors);
    assert.deepEqual(run(plant("// Paste it as <script type=\"module\">.\nimport { imageViewer } from './motion-kit.js';\nimageViewer(document, { selector: 'a[data-pl-part]' });")).selectors, []);
  });

  test('a data- attribute another option also queries is shared; an id another option sketches is shared', () => {
    names(run(plant("{\n  document.querySelector('[data-pl-shared]');\n}")).selectors);
    names(run(plant("{\n  document.getElementById('pl-nowhere');\n}")).selectors);
    const twin = { id: 'twin', use: { js: '// <div id="pl-root"></div>\n{\n}', css: '' } };
    names(mine(sweep([plant("{\n  document.getElementById('pl-root');\n}"), twin])).selectors);
  });

  test('an option-marked selector passes: its own leading class, its own data value, an id its sketch shows', () => {
    const p = run(plant([
      '{',
      "  document.querySelectorAll('.pl-own');",
      "  document.querySelectorAll('[data-thsw-toggle=\"planted\"]');",
      "  document.querySelector('[data-pl-part=\"a\"]');",
      "  document.getElementById('pl-root');",
      "  document.querySelector('#pl-root button');",
      "  const root = document.querySelector('.pl-own');",
      "  root.querySelector('[data-say]');",
      '}',
    ].join('\n')));
    assert.deepEqual(p.selectors, []);
    assert.deepEqual(p.form, []);
  });

  test('a script with code and no sketch', () => {
    names(run({ id: 'planted', use: { js: "// Put .pl-own on a card.\n{\n  document.querySelectorAll('.pl-own');\n}", css: CSS } }).sketch);
    assert.deepEqual(run({ id: 'planted', use: { js: '// <a class="pl-own" href="/">A card</a>  (CSS only)', css: CSS } }).sketch, []);
  });

  test('reduced motion read from the media query alone', () => {
    names(run(plant("{\n  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;\n}")).reduced);
    assert.deepEqual(run(plant("{\n  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce';\n}")).reduced, []);
  });

  test('a catalogue page token, and .visually-hidden that the block never defines', () => {
    names(run({ id: 'planted', use: { js: SKETCH, css: '.pl-own { color: var(--cat-ink, #111); }' } }).standAlone);
    names(run(plant('{\n}', { use: { js: `${SKETCH}\n// <span class="visually-hidden" aria-live="polite"></span>\n{\n}`, css: CSS } })).standAlone);
    assert.deepEqual(run(plant('{\n}', { use: { js: `${SKETCH}\n// <span class="visually-hidden" aria-live="polite"></span>\n{\n}`, css: `${CSS}\n.pl-own .visually-hidden, .visually-hidden { position: absolute; }` } })).standAlone, []);
  });

  test('a changed spec with no revised entry fails; a revised entry anywhere in the history passes', () => {
    const base = new Map([['planted', { sees: 'It fades.', spec: { durationMs: 200 } }]]);
    const entry = { site: 'motion catalogue', date: '2026-12-30', offeredAs: 'revised: spec durationMs 200 -> 300', picked: false, flags: ['revised'] };
    const pick = { site: 'tools hub', date: '2026-12-22', offeredAs: 'C', picked: true, pickedBy: 'owner' };
    const o = (history) => ({ id: 'planted', sees: 'It fades.', spec: { durationMs: 300 }, history });
    assert.match(revisedProblems([o([pick])], base, {}).join('\n'), /"planted": its spec changed/);
    assert.match(revisedProblems([o([pick])], base, { planted: [entry] }).join('\n'), /"planted": its revised entry is not in its merged history/);
    assert.match(revisedProblems([o([pick])], base, { planted: [{ ...entry, picked: true, pickedBy: 'owner' }] }).join('\n'), /is not a revised entry/);
    assert.deepEqual(revisedProblems([o([entry, pick])], base, { planted: [entry] }), [], 'first of two: presence, not position');
    assert.deepEqual(revisedProblems([o([pick, entry])], base, { planted: [entry] }), []);
  });

  test('a clone without the release base that cannot fetch it fails with a message, never a skip', () => {
    const repo = mkdtempSync(join(tmpdir(), 'motion-sweep-base-'));
    try {
      execFileSync('git', ['init', '-q', repo]);
      const why = ensureCommit(RELEASE_BASE, repo);
      assert.match(why ?? '', /^the release base 1fda093 is not in this clone and could not be fetched from origin \(.+\); fetch it/);
    } finally {
      rmSync(repo, { recursive: true, force: true });
    }
    assert.equal(ensureCommit(RELEASE_BASE, SOURCE_DIR), null, 'this clone has the base (or fetched it)');
  });

  test('the reader is not fooled by strings, templates, regexes and comments', () => {
    const js = [
      '// <div class="pl-own"></div>',
      '{',
      "  const a = '}';",
      '  const b = `${a} } ${`{`}`;',
      '  const c = /[}{]/g.test(b) ? "{" : "}";',
      '  /* } { */',
      '}',
    ].join('\n');
    assert.deepEqual(scan(js).outside, []);
    assert.deepEqual(formProblems({ id: 'planted', use: { js } }), []);
  });
});
