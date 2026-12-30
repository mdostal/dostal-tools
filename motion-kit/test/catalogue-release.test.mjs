// The release's swap (catalogue/release.mjs, swapIn): both copies change together or not at all. Run on folders in
// the system temp folder ($TMPDIR, else /tmp); a step is made to fail through swapIn's `fs` argument.
// Story motion-catalogue-release (the release build, README "The built files").
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as nodeFs from 'node:fs';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SOURCE_DIR } from '../catalogue/validate.mjs';
import { swapIn } from '../catalogue/release.mjs';

const root = mkdtempSync(join(tmpdir(), 'motion-catalogue-release-'));
after(() => rmSync(root, { recursive: true, force: true }));

let n = 0;
/** A fresh case: two old copies (dist, pages) holding "old" and two new folders holding "new". */
function setup({ old = true } = {}) {
  const at = join(root, `case-${++n}`);
  const p = { distNew: join(at, 'scratch', 'dist'), pagesNew: join(at, 'docs', 'dist.new'), dist: join(at, 'dist'), pages: join(at, 'docs', 'dist') };
  const put = (dir, text) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'catalogue.json'), text); };
  put(p.distNew, 'new dist');
  put(p.pagesNew, 'new pages');
  if (old) {
    put(p.dist, 'old dist');
    put(p.pages, 'old pages');
  }
  p.moves = [[p.distNew, p.dist], [p.pagesNew, p.pages]];
  return p;
}
const text = (dir) => (existsSync(join(dir, 'catalogue.json')) ? readFileSync(join(dir, 'catalogue.json'), 'utf8') : 'missing');
const state = (p) => ({ dist: text(p.dist), pages: text(p.pages), distNew: text(p.distNew), pagesNew: text(p.pagesNew) });
const leftovers = (p) => [p.dist, p.pages].filter((d) => existsSync(`${d}.old`)).map((d) => `${d}.old`);
/** node:fs with renameSync failing (throwing) when `fails(from, to)` says so. */
const renameFails = (fails) => ({ ...nodeFs, renameSync: (from, to) => { if (fails(from, to)) throw new Error(`planted: rename ${from} refused`); return nodeFs.renameSync(from, to); } });

describe('swapIn', () => {
  test('success replaces both copies and leaves nothing behind', () => {
    const p = setup();
    swapIn(p.moves);
    assert.deepEqual(state(p), { dist: 'new dist', pages: 'new pages', distNew: 'missing', pagesNew: 'missing' });
    assert.deepEqual(leftovers(p), []);
  });

  test('a first release (no old copies) and a stale .old folder from a killed run', () => {
    const p = setup({ old: false });
    mkdirSync(`${p.pages}.old`, { recursive: true });
    swapIn(p.moves);
    assert.deepEqual(state(p), { dist: 'new dist', pages: 'new pages', distNew: 'missing', pagesNew: 'missing' });
    assert.deepEqual(leftovers(p), []);
  });

  for (const [step, fails] of [
    ['moving the old Pages copy aside', (from, to) => to.endsWith('.old') && from.endsWith(join('docs', 'dist'))],
    ['renaming the new dist in', (from) => from.endsWith(join('scratch', 'dist'))],
    ['renaming the new Pages copy in', (from) => from.endsWith('dist.new')],
  ]) {
    test(`a failure ${step} restores both old copies and puts the new folders back`, () => {
      const p = setup();
      assert.throws(() => swapIn(p.moves, renameFails(fails)), (e) => {
        assert.equal(e.stage, 'swap');
        assert.equal(e.restored, true);
        assert.match(e.message, /^the swap failed \(planted: rename .* refused\); every folder is as it was$/);
        return true;
      });
      assert.deepEqual(state(p), { dist: 'old dist', pages: 'old pages', distNew: 'new dist', pagesNew: 'new pages' });
      assert.deepEqual(leftovers(p), []);
    });
  }

  test('an undo that fails too is reported, naming the folder that is not back', () => {
    const p = setup();
    // The new Pages copy is refused, and so is moving the old dist back from dist.old.
    const fs = renameFails((from) => from.endsWith('dist.new') || from === `${p.dist}.old`);
    assert.throws(() => swapIn(p.moves, fs), (e) => {
      assert.equal(e.stage, 'swap');
      assert.equal(e.restored, false);
      assert.ok(e.message.includes(`could not be fully undone: ${p.dist}.old (should be ${p.dist})`), e.message);
      return true;
    });
    assert.deepEqual(state(p), { dist: 'missing', pages: 'old pages', distNew: 'new dist', pagesNew: 'new pages' });
  });

  test('a cleanup failure says the new build is in place, and leaves it in place', () => {
    const p = setup();
    let swapped = false;
    const fs = {
      ...nodeFs,
      renameSync: (from, to) => { nodeFs.renameSync(from, to); swapped = !existsSync(p.pagesNew) && existsSync(p.pages); },
      rmSync: (path, o) => { if (swapped && path.endsWith('.old')) throw new Error(`planted: cannot remove ${path}`); return nodeFs.rmSync(path, o); },
    };
    assert.throws(() => swapIn(p.moves, fs), (e) => {
      assert.equal(e.stage, 'cleanup');
      assert.match(e.message, /^the new folders are in place, but an old one could not be removed \(planted: cannot remove .*\.old\)/);
      return true;
    });
    assert.deepEqual(state(p), { dist: 'new dist', pages: 'new pages', distNew: 'missing', pagesNew: 'missing' });
    assert.equal(text(`${p.dist}.old`), 'old dist', 'the old copy is left for the person to delete');
  });

  test('importing release.mjs runs no release (no scratch folder in catalogue/)', () => {
    assert.deepEqual(readdirSync(SOURCE_DIR).filter((f) => f.startsWith('.release-')), []);
  });
});
