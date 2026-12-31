// Story motion-intake-docs (dostal-tools half): the motion skills point to the catalogue, the offer and the
// judge's CTA part, and motion-vocabulary names the one budget and marks its wider advice.
// The behaviour is in catalogue/specs/motion-intake-docs.feature. No browser.
// The private package's transition names are checked from the private repo's own test (they may not be
// written here); this file checks the public skills never name the package or its repo beyond what was there.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const VOCAB = 'skills/motion-vocabulary/SKILL.md';
const OVERHAUL = 'skills/ariadne-ui-overhaul/SKILL.md';
const budget = JSON.parse(read('motion-kit/budget.json'));
const rule = (id) => budget.rules.find((r) => r.id === id);

// The text between a heading and the next heading of the same or a higher level (outside code fences).
function section(text, heading) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => l.trim() === heading);
  assert.ok(start >= 0, `heading "${heading}" not found`);
  const level = heading.match(/^#+/)[0].length;
  let fenced = false;
  const end = lines.findIndex((l, i) => {
    if (/^\s*```/.test(l)) fenced = !fenced;
    return i > start && !fenced && /^#+ /.test(l) && l.match(/^#+/)[0].length <= level;
  });
  return lines.slice(start, end < 0 ? undefined : end).join('\n');
}

describe('AC1: each skill names the catalogue path, ariadne motion offer and ariadne judge\'s CTA part', () => {
  for (const file of [VOCAB, OVERHAUL]) {
    test(file, () => {
      const s = read(file);
      assert.match(s, /\]\(\.\.\/\.\.\/motion-kit\/catalogue\/[^)]*\)/, 'links motion-kit/catalogue/');
      assert.match(s, /`ariadne motion offer[ `]/, 'names ariadne motion offer');
      assert.match(s, /`ariadne judge[ `]/, 'names ariadne judge');
      assert.match(s, /CTA part/, 'names the judge\'s CTA part');
      assert.match(s, /people pick in the offer,? and the picks are applied in Ariadne/i, 'who picks and where picks are applied');
      assert.match(s, /github\.com\/mdostal\/ariadne\/blob\/dev\/docs\/motion-offer\.md/, 'points to docs/motion-offer.md');
    });
  }

  test('the catalogue links in both skills resolve', () => {
    for (const file of [VOCAB, OVERHAUL]) {
      for (const [, href] of read(file).matchAll(/\]\((\.\.\/\.\.\/[^)#]+)\)/g)) {
        assert.ok(existsSync(join(ROOT, dirname(file), href)), `${file}: ${href} does not exist`);
      }
    }
  });

  test('ariadne-ui-overhaul step 2 runs the judge and the offer, not hand-built options pages', () => {
    const step2 = section(read(OVERHAUL), '## Step 2 — App UI: The 3-Pass Ariadne Triplet + 30-Persona Judge');
    assert.match(step2, /^ariadne judge <RUN_DIR>/m);
    assert.match(step2, /^ariadne motion offer <RUN_DIR>/m);
    assert.match(step2, /not from hand-built options pages/);
    const cta = section(step2, '### CTA check');
    assert.match(cta, /`ariadne judge` \(step 5\) runs this check as its CTA part/);
    assert.match(cta, /never fails the judge/);
    assert.match(cta, /not failures or a score/);
  });

  test('no Ariadne command that is not on Ariadne dev', () => {
    // The picks page and the apply verb are not merged in Ariadne yet; the skills must not name them.
    for (const file of [VOCAB, OVERHAUL]) {
      const s = read(file);
      assert.doesNotMatch(s, /ariadne motion apply|ariadne motion picks|\/motion\/picks|motion-picks\.json/, file);
      // In backticks, or at the start of a line (inside a code block).
      const verbs = [...s.matchAll(/(?:`|^\s*)ariadne (motion )?([a-z-]+)/gm)].map((m) => (m[1] ? `motion ${m[2]}` : m[2]));
      const known = new Set(['crawl', 'contrast', 'digest', 'measure', 'chart', 'judge', 'summarize', 'motion offer', 'check']);
      for (const v of verbs) assert.ok(known.has(v), `${file} names "ariadne ${v}"`);
    }
  });
});

describe('the catalogue facts in the text are the release\'s', () => {
  const cat = JSON.parse(read('motion-kit/catalogue/dist/catalogue.json'));
  const core = cat.kinds.filter((k) => k.core);
  const extra = cat.kinds.filter((k) => !k.core);
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'];
  const perKind = (id) => cat.options.filter((o) => o.kind === id).length;

  test('counts: options, core kinds (ten or more each), extra kinds', () => {
    assert.ok(core.every((k) => perKind(k.id) >= 10), 'a core kind has fewer than ten');
    const s = section(read(VOCAB), '## The option catalogue');
    assert.match(s, new RegExp(`${cat.options.length} options in ${words[core.length]} core kinds`));
    assert.match(s, new RegExp(`and ${words[extra.length]} extra kinds, each core kind with at least ten options`));
    const reg = JSON.parse(read('REGISTRY.yaml')).tools.find((t) => t.id === 'motion-catalogue');
    assert.match(reg.summary, new RegExp(`${cat.options.length} options in ${words[core.length]} core kinds .ten or more each. and ${words[extra.length]} extra kinds`));
  });

  test('the release tag named is the one Ariadne pins (when ARIADNE_DIR is set)', { skip: !process.env.ARIADNE_DIR && 'ARIADNE_DIR not set' }, () => {
    const pin = JSON.parse(readFileSync(join(process.env.ARIADNE_DIR, 'configs/motion-catalogue.json'), 'utf8'));
    assert.match(read(VOCAB), new RegExp('tag `' + pin.tag + '`'));
  });

  test('the offer facts match Ariadne\'s docs/motion-offer.md (when ARIADNE_DIR is set)', { skip: !process.env.ARIADNE_DIR && 'ARIADNE_DIR not set' }, () => {
    const doc = readFileSync(join(process.env.ARIADNE_DIR, 'docs/motion-offer.md'), 'utf8');
    const flat = (t) => t.replace(/\s+/g, ' ');
    assert.match(doc, /default 10\)/, 'the --per-kind default');
    assert.match(read(OVERHAUL), /--per-kind N \(default 10\)/);
    // The skill's "ask the person" kinds, by its words, and the doc's ids for them.
    const ask = { cards: 'cards', thumbnails: 'thumbnails', 'images-viewer': 'images', 'scroll-reveals': 'reveals', 'theme-switch': 'theme', 'toasts-notices': 'toasts', 'loading-progress': 'loading' };
    const docAsk = flat(doc).match(/\*\*`ask-the-person`\*\*: .*?Listed without options/)[0];
    const skillAsk = flat(read(VOCAB)).match(/Kinds the crawl cannot show \(([^)]*)\)/)[1];
    for (const [id, word] of Object.entries(ask)) {
      assert.match(docAsk, new RegExp('`' + id + '`'), `doc: ${id}`);
      assert.match(skillAsk, new RegExp('\\b' + word + '\\b'), `skill: ${word}`);
    }
    assert.match(docAsk, /every extra kind/);
    assert.match(skillAsk, /the extra kinds/);
    assert.equal(docAsk.match(/`[a-z-]+`/g).length - 1, Object.keys(ask).length, 'the doc lists another ask-the-person kind');
    // The ranking order: the doc's numbered keys and the skill's sentence, in the same order.
    const keys = [...flat(doc.slice(doc.indexOf('## Ranking'))).matchAll(/\d\. \*\*([^*]+)\*\*/g)].map((m) => m[1].replace(/:$/, ''));
    assert.deepEqual(keys.slice(0, 4), ['Your house defaults', 'Picked elsewhere', 'Panel mean', 'Liveliness']);
    assert.match(doc, /Liveliness\*\*: `calm`, then `lively`, then `playful`/);
    assert.match(flat(read(VOCAB)), /ranked by your own house defaults, then picks elsewhere, then the panel's mean, then calm before lively before playful/);
  });
});

describe('AC2: motion-vocabulary names budget.json as the house budget and marks its wider advice', () => {
  const s = read(VOCAB);
  const house = section(s, '### The house budget: `motion-kit/budget.json`');
  const wider = section(s, '### Wider advice for marketing and content pages');

  test('budget.json is named as the budget behind the catalogue labels', () => {
    assert.match(house, /\]\(\.\.\/\.\.\/motion-kit\/budget\.json\)/);
    assert.match(house, /the budget the catalogue's\s+labels use/);
    assert.match(house, /`budget\.trips`/);
  });

  test('every budget.json rule id is in the house table, with its limits', () => {
    for (const r of budget.rules) assert.match(house, new RegExp('\\| `' + r.id + '` \\|'), r.id);
    assert.match(house, new RegExp(`${rule('max-duration').limit.maxMs} ms or less`));
    assert.match(house, new RegExp(`more than ${rule('max-travel').limit.maxPx} px`));
    const { min, max } = rule('scale-range').limit;
    assert.match(house, new RegExp(`between ${min} and ${max}`));
  });

  test('the wider advice is marked as such and the differences are named', () => {
    assert.match(wider, /wider than the house budget/);
    assert.match(wider, /marketing, docs and story pages/);
    assert.match(wider, /In a working tool the house budget wins/);
    for (const id of ['max-duration', 'max-travel', 'scale-range', 'properties', 'no-keyframes', 'no-view-transitions', 'no-rotate-skew-3d']) {
      assert.match(wider, new RegExp('\\(`' + id + '`\\)'), `difference for ${id}`);
    }
  });

  test('the old single budget text is gone', () => {
    assert.doesNotMatch(s, /^The budget above is what a panel/m);
    assert.doesNotMatch(s, /build the option sets above/);
  });
});

describe('public and private', () => {
  test('neither skill names the private package; the internal repo is named only where it already was', () => {
    for (const file of [VOCAB, OVERHAUL]) {
      const s = read(file);
      assert.doesNotMatch(s, /motion-transitions/, file);
      assert.doesNotMatch(s, /cta_check|cta-check/, file);
    }
    // The one line that was there before this story: the third-party skills listed in the internal repo.
    assert.equal(read(VOCAB).match(/dostal-tools-internal/g)?.length ?? 0, 1);
    assert.equal(read(OVERHAUL).match(/dostal-tools-internal/g)?.length ?? 0, 0);
  });
});

describe('AC3: REGISTRY.yaml', () => {
  const reg = JSON.parse(read('REGISTRY.yaml'));
  const byId = Object.fromEntries([...reg.tools, ...reg.skills].map((e) => [e.id, e]));

  test('motion-catalogue is listed and its path exists', () => {
    const e = byId['motion-catalogue'];
    assert.ok(e, 'motion-catalogue entry');
    assert.ok(existsSync(join(ROOT, e.path)), e.path);
    for (const p of e.entrypoint.match(/motion-kit\/[\w./-]+\.(?:html|json)/g)) assert.ok(existsSync(join(ROOT, p)), p);
  });

  test('the skill summaries name the catalogue, the offer and the judge', () => {
    for (const id of ['motion-vocabulary', 'ariadne-ui-overhaul']) {
      const { summary } = byId[id];
      assert.match(summary, /motion-kit\/catalogue\//, id);
      assert.match(summary, /ariadne motion offer/, id);
      assert.match(summary, /ariadne judge/, id);
    }
    assert.match(byId['motion-vocabulary'].summary, /motion-kit\/budget\.json/);
  });
});
