// The options are a real choice: every core kind holds at least three calm, one lively and one playful option.
// Extra kinds (search, counters, carousels...) are not counted: they are small on purpose.
// Story motion-catalogue-release; the behaviour is in catalogue/specs/motion-catalogue-release.feature
// ("Liveliness is spread in every core kind", "A flat kind fails").
// CATALOGUE_SOURCE=<dir> runs it on another source directory (default: catalogue/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, LIVELINESS, SOURCE_DIR, loadSources } from '../catalogue/validate.mjs';

export const SPREAD = { calm: 3, lively: 1, playful: 1 };

/** Per core kind, the liveliness counts that fall short of SPREAD: [{ kind, counts, short: ['calm 2 < 3'] }]. */
export function spreadProblems(options) {
  const out = [];
  for (const k of KINDS.filter((x) => x.core)) {
    const mine = options.filter((o) => o.kind === k.id);
    const counts = Object.fromEntries(LIVELINESS.map((l) => [l, mine.filter((o) => o.liveliness === l).length]));
    const short = Object.entries(SPREAD).filter(([l, min]) => counts[l] < min).map(([l, min]) => `${l} ${counts[l]} < ${min}`);
    if (short.length) out.push({ kind: k.id, counts, short });
  }
  return out;
}
const say = (problems) => problems.map((p) => `${p.kind}: ${p.short.join(', ')} (${JSON.stringify(p.counts)})`).join('\n');

const { options, errors } = await loadSources(process.env.CATALOGUE_SOURCE || SOURCE_DIR);

test('the sources load', () => assert.deepEqual(errors, []));

test('every core kind holds at least 3 calm, 1 lively and 1 playful option', () => {
  const problems = spreadProblems(options);
  assert.deepEqual(problems, [], `a flat kind:\n${say(problems)}`);
});

test('extra kinds are not counted (search has no lively option and still passes)', () => {
  const extra = KINDS.filter((k) => !k.core).map((k) => k.id);
  const onlyExtra = options.filter((o) => extra.includes(o.kind)).map((o) => ({ ...o, liveliness: 'calm' }));
  assert.deepEqual(spreadProblems(onlyExtra).map((p) => p.kind).filter((k) => extra.includes(k)), []);
});

test('a planted core kind with two calm options fails and names the kind', () => {
  let calm = 0;
  const planted = options.map((o) => {
    if (o.kind !== 'cards') return o;
    if (o.liveliness === 'calm' && ++calm > 2) return { ...o, liveliness: 'lively' };
    return o;
  });
  const problems = spreadProblems(planted);
  assert.deepEqual(problems.map((p) => p.kind), ['cards'], say(problems));
  assert.match(problems[0].short.join(), /calm 2 < 3/);
});

test('a planted core kind with no playful option fails and names the kind', () => {
  const planted = options.map((o) => (o.kind === 'loading-progress' && o.liveliness === 'playful' ? { ...o, liveliness: 'lively' } : o));
  const problems = spreadProblems(planted);
  assert.deepEqual(problems.map((p) => p.kind), ['loading-progress']);
  assert.match(problems[0].short.join(), /playful 0 < 1/);
});
