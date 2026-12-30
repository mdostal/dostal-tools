// Helpers for catalogue-copy.test.mjs: read an option's copyable code the way a person reads it, and build
// the blank host page it is pasted into.
//
// The markup sketch. A person copies use.css, use.js and the markup the use.js comment sketches; demoHtml is
// the catalogue's own demo and is never read here. A sketch line is a `//` comment line in use.js whose text
// starts with an HTML tag (`<div ...`), or a prose line that ends in one complete element after a colon
// ("... in the viewer: <a href="big.webp" data-imv><img ...></a>."). Consecutive sketch lines are one piece of
// markup, so a wrapper line and its closing line stay together. On each line:
//  - text after the last `>` is a note and is cut ("<div class="dm-glide">  (the wrapper ...; keep it)"),
//    unless it is only `…` or `×N`;
//  - `…` or `...` as an element's whole content is filler text; `...the content...` is a few paragraphs;
//  - `…` or `...` right after a closing tag means "more of the same" and `×N` means "N of them": the element
//    before it is repeated (to `items`, 4 by default, or to N);
//  - `…` inside a tag (`<img …>`) is dropped.

export const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'use', 'stop']);
const ELLIPSIS = /^(?:…|\.\.\.)$/;

const commentText = (line) => line.match(/^\s*\/\/\s?(.*)$/)?.[1].trim();

/** Open minus closed elements in a markup fragment (void and self-closed tags aside). */
function depth(frag) {
  let d = 0;
  for (const m of frag.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g)) {
    if (VOID.has(m[2].toLowerCase()) || m[3]) continue;
    d += m[1] ? -1 : 1;
  }
  return d;
}

/** The sketch lines of a use.js, as written (comment marker and trailing notes cut), in order. */
export function sketchLines(js = '') {
  const out = [];
  let run = false;
  for (const line of js.split('\n')) {
    const t = commentText(line);
    if (!t) { run = false; continue; }
    let html = null;
    if (/^<[a-zA-Z/]/.test(t) && !t.startsWith('<!--')) html = t;
    else if (run && /^(?:…|\.\.\.).*(?:…|\.\.\.)$/.test(t)) { out.push(t); continue; }
    else {
      const k = t.search(/:\s+<[a-zA-Z]/);
      if (k >= 0) {
        const frag = t.slice(t.indexOf('<', k)).replace(/>[^>]*$/, '>');
        if (depth(frag) === 0 && /<\/[a-zA-Z][\w-]*>$|\/>$/.test(frag)) html = frag;
      }
    }
    run = html !== null;
    if (html === null) continue;
    const cut = html.lastIndexOf('>') + 1;
    const tail = html.slice(cut).trim(); // a trailing "…" or "×N" is "more of the same", not a note
    out.push(html.slice(0, cut) + (/^(?:…|\.\.\.|[×x]\s*\d+)$/.test(tail) ? tail : ''));
  }
  return out;
}

/**
 * The markup to paste, from the sketch lines: ellipses filled, repeats marked with
 * <template data-copy-repeat="N|items"> (expanded in the page by expandRepeats, so the count can vary).
 */
export function sketchMarkup(js = '') {
  const lines = sketchLines(js);
  if (!lines.length) return '';
  const tokens = lines.join('\n').split(/(<[^>]*>)/);
  let out = '';
  let prev = '';
  for (const tok of tokens) {
    if (tok.startsWith('<')) {
      out += tok.replace(/\s(?:…|\.\.\.)(?=[\s/>])/g, '');
      if (tok.trim()) prev = tok;
      continue;
    }
    const t = tok.trim();
    const afterClose = /^<\//.test(prev);
    const times = t.match(/^[×x]\s*(\d+)$/);
    if (afterClose && times) out += `<template data-copy-repeat="${times[1]}"></template>`;
    else if (afterClose && ELLIPSIS.test(t)) out += '<template data-copy-repeat="items"></template>';
    else if (ELLIPSIS.test(t)) out += tok.replace(t, 'Sample text');
    else if (/^(?:…|\.\.\.).+(?:…|\.\.\.)$/.test(t)) out += Array.from({ length: 12 }, (_, i) => `<p>Sample content, line ${i + 1}.</p>`).join('');
    else if (/(?:\s|^)(?:…|\.\.\.)$/.test(t) && afterClose) out += tok.replace(/(?:…|\.\.\.)\s*$/, '') + '<template data-copy-repeat="items"></template>';
    else out += tok;
  }
  return out;
}

/** The code lines of a use.js (comments and blank lines aside). */
export const codeOf = (js = '') => js.split('\n').filter((l) => l.trim() && !/^\s*\/\//.test(l)).join('\n');

/** How the use.js is pasted: none (no use.js), comment (CSS only), module, classic, or html (an HTML tag, not JS). */
export function formOf(js) {
  if (js === undefined) return 'none';
  const code = codeOf(js);
  if (!code.trim()) return 'comment';
  if (/^\s*</.test(code)) return 'html';
  if (/^\s*(?:import|export)\b/m.test(code)) return 'module';
  return 'classic';
}

/**
 * Put `pre` and `post` code into the snippet's own scope: inside its outer block when it is one block,
 * else around it (a module, or a classic script that is not a block yet). `pre` binds free identifiers the
 * snippet expects the copier to supply; a name the snippet declares itself is left out.
 */
export function withGlue(js, { pre = {}, post = '' } = {}) {
  const decl = (name) => new RegExp(`(?:const|let|var|function\\*?|class)\\s+(?:\\[[^\\]]*\\b|\\{[^}]*\\b)?${name}\\b`).test(js);
  const head = Object.entries(pre).filter(([name]) => !decl(name)).map(([name, expr]) => `const ${name} = ${expr};`).join('\n');
  if (!head && !post) return js;
  const lines = js.split('\n');
  const code = lines.map((l, i) => [l, i]).filter(([l]) => l.trim() && !/^\s*\/\//.test(l));
  const first = code[0];
  const last = code.at(-1);
  const oneBlock = first && /^\s*\{\s*$/.test(first[0]) && /^\s*\}\s*$/.test(last[0]) && code.filter(([l]) => /^\{|^\}/.test(l)).length === 2;
  if (oneBlock) {
    lines.splice(last[1], 0, post);
    lines.splice(first[1] + 1, 0, head);
    return lines.join('\n');
  }
  return `${head}\n${js}\n${post}`;
}

/** Custom properties a CSS or JS text reads with var(), split into those with and without a fallback. */
export function varReads(text) {
  const out = new Map();
  for (const m of text.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
    const has = out.get(m[1]) ?? false;
    out.set(m[1], has || !!m[2]);
  }
  return out;
}

/** Custom properties a text sets: `--x:` in CSS or a style attribute, setProperty('--x'), style['--x']. */
export function varSets(text) {
  const out = new Set();
  for (const m of text.matchAll(/(--[\w-]+)\s*:/g)) out.add(m[1]);
  for (const m of text.matchAll(/setProperty\(\s*[`'"](--[\w-]+)/g)) out.add(m[1]);
  for (const m of text.matchAll(/\[\s*[`'"](--[\w-]+)[`'"]\s*\]\s*=/g)) out.add(m[1]);
  // A setProperty over a list of names: for (const p of ["--a", "--b"]) card.style.removeProperty(p) does not set.
  for (const m of text.matchAll(/setProperty\(\s*`--([\w-]*)\$\{/g)) out.add(`--${m[1]}*`);
  return out;
}

/** The classes a CSS block styles (every .class token), so a page element can be told apart by owner. */
export const classesIn = (css) => new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]).filter((c) => !/^\d/.test(c)));

/**
 * App work a snippet leaves to the page, named in its comment as "// Your code supplies name(args): what it does."
 * The host defines each as a job that ends after 500 ms (at once under reduced motion, so the end state is what is
 * measured 50 ms after the trigger), returning a short text.
 */
export const suppliesOf = (js = '') => [...js.matchAll(/^\s*\/\/\s*Your code supplies ([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]);

/** The host page: a header with a logo link and a control before, the copy, and a plain image link and a control after. */
export function hostPage({ theme = 'light', dataMotion = false, css = '', sections, spacer = 0, gap = 0, title = 'copy', supplies = [], head = '', later = false, supply = {} }) {
  const colours = theme === 'dark'
    ? 'html { color-scheme: dark; } body { background: #16181b; color: #e8e6e1; } a { color: #9cc3ef; }'
    : 'html { color-scheme: light; } body { background: #ffffff; color: #1b1d1f; } a { color: #1d4ed8; }';
  return `<!doctype html>
<html lang="en"${dataMotion ? ' data-motion="reduce"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<script>${IN_PAGE}</script>
${head}
<script>
  // Your code's work: an answer after 500 ms (none under reduced motion). The answer is the sketch's filler text, so an
  // answer that replaces the filler keeps its size (a longer one would grow the box, which is content, not motion).
  for (const name of ${JSON.stringify([...new Set(supplies)])}) {
    window[name] = (...args) => new Promise((ok) => setTimeout(() => ok('Sample text'), matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduce' ? 0 : 500));
  }
  // Where the comment says more of what your code does (it calls back step(i, done)), the glue table says it here.
  ${Object.entries(supply).map(([k, v]) => `window[${JSON.stringify(k)}] = ${v};`).join('\n  ')}
</script>
<style>
  body { margin: 0; padding: 16px 24px; font: 16px/1.5 system-ui, sans-serif; }
  ${colours}
  #host-head, #host-foot { display: flex; gap: 16px; align-items: center; padding: 8px 0; }
  #host-spacer { height: ${spacer}px; }
  [data-copy] { margin: 24px 0; }
  [data-copy] + [data-copy] { margin-top: ${gap ? `${gap}vh` : '24px'}; }
</style>
<style>
${css}
</style>
</head>
<body>
<header id="host-head"><a id="logo" href="/home"><img src="/logo.svg" alt="Home" width="40" height="40"></a><button id="before" type="button">Before</button></header>
<div id="host-spacer"></div>
<main id="copy">
${sections.map((s) => `<section data-copy="${s.id}">\n${later ? `<template data-copy-later>${s.markup}</template>` : s.markup}\n</section>`).join('\n')}
</main>
<footer id="host-foot"><a id="plain" href="/photo.svg"><img src="/photo.svg" alt="A plain picture" width="80" height="54"></a><button id="after" type="button">After</button></footer>
</body>
</html>`;
}

/** A picture for every image URL the sketches name (small.webp, big.webp, ...). */
export const PICTURE = (w = 1200, h = 800) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#6b7f8e"/><circle cx="${w * 0.7}" cy="${h * 0.35}" r="${h * 0.15}" fill="#d9d4c7"/><path d="M0 ${h * 0.75} L${w * 0.3} ${h * 0.5} L${w * 0.6} ${h * 0.8} L${w} ${h * 0.55} V${h} H0Z" fill="#3e4a52"/></svg>`;

// In the page, before any copy runs: a log of focus() calls (so focus that comes back can be told apart from
// the browser's own <dialog> restore), the repeat expander, the script loader and the measuring helpers.
const IN_PAGE = String.raw`
(() => {
  const C = window.__copy = { focusCalls: [], loaded: {}, errors: [], live: [] };
  for (const P of [HTMLElement.prototype, SVGElement.prototype]) {
    const focus = P.focus;
    P.focus = function (...a) { C.focusCalls.push({ el: this, t: performance.now() }); return focus.apply(this, a); };
  }
  addEventListener('error', (e) => C.errors.push(String(e.message)));
  // A cross-document view transition on arriving: whether one ran ('ran'), was skipped, or none was made, and what
  // carried a view-transition-name while it ran (html's own 'root' aside).
  addEventListener('pagereveal', (e) => {
    const vt = e.viewTransition;
    C.reveal = !vt ? Promise.resolve({ vt: 'none', named: [] }) : vt.ready.then(() => ({ vt: 'ran', moving: document.getAnimations().filter((a) => /^::view-transition/.test(a.effect?.pseudoElement ?? '') && a.effect.getComputedTiming().duration > 0).length, named: [...document.querySelectorAll('body *')].filter((el) => getComputedStyle(el).viewTransitionName !== 'none').map((el) => el.tagName.toLowerCase() + ' (' + getComputedStyle(el).viewTransitionName + ')') }), () => ({ vt: 'skipped', named: [] }));
  });
  // A link inside the copy goes nowhere (as a demo link would not): the page stays put to be measured. Bubbling on
  // the window, so the option's own click handlers run first and see the click as it is.
  C.holdLinks = true;
  addEventListener('click', (e) => { if (C.holdLinks && !e.defaultPrevented && e.target.closest?.('#copy a[href]')) e.preventDefault(); });
  C.expandRepeats = (items = 4) => {
    C.items = items;
    for (const img of document.querySelectorAll('#copy img:not([src])')) img.src = '/photo.svg';
    for (const t of [...document.querySelectorAll('template[data-copy-repeat]')]) {
      const want = t.dataset.copyRepeat === 'items' ? items : Number(t.dataset.copyRepeat);
      const prev = t.previousElementSibling;
      // "…" after a list item (or a link in a nav) is more items; after anything else it is more content.
      const listy = prev && (/^(LI|OPTION|TR|DT|DD|SECTION|ARTICLE)$/.test(prev.tagName) || (/^(A|BUTTON)$/.test(prev.tagName) && t.parentElement.matches('nav, [role=tablist], [role=menu], [role=listbox]')));
      if (prev && t.dataset.copyRepeat === 'items' && !listy) t.before(' Sample text');
      else if (prev) {
        let have = 0;
        for (let e = prev; e && e.tagName === prev.tagName; e = e.previousElementSibling) have++;
        for (let k = have; k < want; k++) t.before(C.cloneWithIds(prev, k + 1));
      }
      t.remove();
    }
  };
  // A copy of an element whose ids (and the references to them inside it) get a -n suffix.
  C.cloneWithIds = (el, n) => {
    const c = el.cloneNode(true);
    const ids = new Map();
    for (const e of [c, ...c.querySelectorAll('[id]')]) if (e.id) { ids.set(e.id, e.id + '-' + n); e.id += '-' + n; }
    for (const e of [c, ...c.querySelectorAll('*')]) {
      for (const a of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for', 'href']) {
        const v = e.getAttribute(a);
        if (!v) continue;
        if (a === 'href') { if (v.startsWith('#') && ids.has(v.slice(1))) e.setAttribute(a, '#' + ids.get(v.slice(1))); }
        else e.setAttribute(a, v.split(/\s+/).map((x) => ids.get(x) ?? x).join(' '));
      }
      if (!e.childElementCount && /^Sample text$/.test(e.textContent.trim())) e.textContent = 'Sample text ' + n;
    }
    return c;
  };
  // Load the copy's scripts in order: a classic script runs as it is added; a module reports when it ends.
  // Content that enters (a load or enter trigger): the markup is put in now, then the scripts run, as on a page
  // that adds it.
  C.run = async (scripts) => {
    const later = [...document.querySelectorAll('template[data-copy-later]')];
    for (const t of later) t.replaceWith(t.content);
    if (later.length) C.expandRepeats(C.items);
    for (const s of scripts) {
      const el = document.createElement('script');
      if (s.module) {
        el.type = 'module';
        el.textContent = s.code + '\n;window.__copy.loaded[' + JSON.stringify(s.key) + '] = true;';
        const n = C.errors.length;
        document.body.append(el);
        const t0 = performance.now();
        while (!C.loaded[s.key] && C.errors.length === n && performance.now() - t0 < 4000) await new Promise((ok) => setTimeout(ok, 10));
      } else {
        el.textContent = s.code;
        document.body.append(el);
        C.loaded[s.key] = true;
      }
    }
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  };
  // Text changes inside the page, each with whether it landed in a live region that was there before it.
  C.watchLive = () => {
    const LIVE = '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"], output';
    const before = new Set(document.querySelectorAll(LIVE));
    C.live = [];
    C.liveBefore = before;
    const mo = new MutationObserver((records) => {
      for (const r of records) {
        const nodes = r.type === 'characterData' ? [r.target.parentElement] : [r.target, ...[...r.addedNodes].map((n) => (n instanceof Element ? n : n.parentElement))];
        for (const node of nodes) {
          if (!node || !(node instanceof Element) || !node.isConnected) continue;
          const region = node.closest(LIVE);
          if (r.type === 'childList' && node === r.target && !region) continue; // its added nodes are looked at one by one
          const text = (region ?? node).textContent.trim();
          C.live.push({ text, inRegion: !!region, regionWasThere: !!region && before.has(region), hiddenRegion: !!region && C.visuallyHidden(region), region: region ? region.outerHTML.slice(0, 120) : '', where: node.outerHTML.slice(0, 120) });
        }
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    C.stopLive = () => mo.disconnect();
  };
  C.visuallyHidden = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (r.width <= 1 && r.height <= 1) || s.clipPath === 'inset(50%)' || /rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(s.clip) || (s.position === 'absolute' && r.width * r.height <= 1);
  };
})();
`;
