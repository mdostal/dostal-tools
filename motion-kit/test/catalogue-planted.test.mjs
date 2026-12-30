// Planted faults for the browser floor and the WCAG 2.2.2 check: a check that cannot fail fails here. The planted
// options are a small source directory, test/fixtures/planted-source/ (loaded the way CATALOGUE_SOURCE loads one),
// each breaking one rule; the floor's own checks (test/floor.mjs) and the 2.2.2 check (test/wcag222.mjs) run on
// them directly and must fail, naming the option. Story motion-catalogue-release; the scenarios are in
// catalogue/specs/motion-catalogue-release.feature: "Motion that only script makes honours data-motion", "A lost
// type fails", "A wrong end state under reduced motion fails", "A loader that keeps going fails" and "Two tabs in
// the Tab order fail".
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadSources } from '../catalogue/validate.mjs';
import { REDUCE_SWITCHES, TAB_SWITCHES, buildFloor, reducedEndState, startFloor, stopFloor, tabsFromKeyboard, typedReduced, typedThereAndBack } from './floor.mjs';
import { LIMIT_MS, loaderStops, startCopies, stopCopies } from './wcag222.mjs';

const SOURCE = fileURLToPath(new URL('./fixtures/planted-source/', import.meta.url));
const built = await buildFloor(SOURCE);
const { options: COPIES, errors } = await loadSources(SOURCE);
assert.deepEqual(errors, [], 'the planted sources load');
const option = (id) => {
  const o = built.options.find((x) => x.id === id);
  assert.ok(o, `${id} is in the planted sources`);
  return o;
};
/** assert.rejects with a message that starts with the option's id and matches `want` (and, if given, `actual` in what it found). */
const failsNaming = (id, run, want, actual = null) => assert.rejects(run, (e) => {
  assert.ok(e.message.startsWith(`${id}`), `the failure names ${id}: ${e.message.slice(0, 200)}`);
  assert.match(e.message, want);
  if (actual) assert.match(JSON.stringify(e.actual), actual);
  return true;
});

// The planted loader with its markup sketch taken out of its use.js comment: its demoHtml still has the markup, which
// the 2.2.2 check must not fall back to.
const keepsGoing = COPIES.find((x) => x.id === 'planted-loader-keeps-going');
const NO_SKETCH = { ...keepsGoing, id: 'planted-loader-no-sketch', use: { ...keepsGoing.use, js: keepsGoing.use.js.split('\n').filter((l) => !/^\s*\/\/\s*</.test(l)).join('\n') } };

before(async () => {
  await startFloor(built.out);
  await startCopies([...COPIES, NO_SKETCH]);
});
after(async () => {
  await stopFloor();
  await stopCopies();
});

describe('planted faults: each check fails and names the option', { concurrency: 6 }, () => {
  test('script motion that reads only prefers-reduced-motion still runs under html[data-motion="reduce"]', async () => {
    const id = 'planted-script-motion';
    await failsNaming(id, reducedEndState(option(id)), /html\[data-motion="reduce"\]: nothing is running 50 ms after the trigger/);
  });

  test('a page change whose pagereveal does not add its type fails and names the missing type', async () => {
    const id = 'planted-pages-lost-type';
    await failsNaming(id, typedThereAndBack(option(id)), /there: the types at pagereveal; missing \["plx-lost"\]/);
  });

  for (const [how, ctxOptions, attr] of REDUCE_SWITCHES) {
    test(`a page change that leaves the next page's main hidden fails under ${how}`, async () => {
      const id = 'planted-pages-hidden-end';
      await failsNaming(id, typedReduced(option(id), how, ctxOptions, attr), /the next page is shown at once/, /main\.plx-hide-page plx-hide-start/);
    });
  }

  test('tabs that are all in the Tab order fail', async () => {
    const id = 'planted-tabs-all-tabbable';
    const [how, ctxOptions, attr] = TAB_SWITCHES[0];
    await failsNaming(id, tabsFromKeyboard(option(id), how, ctxOptions, attr), /3 tabs are in the Tab order/);
  });

  test('a loader whose animation runs seven times 1100 ms fails WCAG 2.2.2', async () => {
    const id = 'planted-loader-keeps-going';
    const o = COPIES.find((x) => x.id === id);
    await failsNaming(id, loaderStops(o), new RegExp(`still running ${LIMIT_MS} ms after its trigger`));
  });

  test('a loader whose use.js sketches no markup fails WCAG 2.2.2 (its demoHtml is never used)', async () => {
    assert.match(NO_SKETCH.demoHtml, /plx-spin/, 'the demo markup is there to fall back to');
    await failsNaming(NO_SKETCH.id, loaderStops(NO_SKETCH), /sketches no markup/);
  });
});
