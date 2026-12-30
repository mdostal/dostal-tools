#!/usr/bin/env node
// release.mjs: the release build (npm run catalogue:release). MIT, (c) 2026 Mathew Dostal.
//
//   node catalogue/release.mjs
//
// Builds the catalogue at version 1.0.0 into a scratch folder beside dist/ (catalogue/.release-<random>/), and only
// when the build succeeds swaps it in as catalogue/dist/ and as its Pages copy, docs/motion-kit/catalogue/dist/.
// The swap moves both old folders aside (<folder>.old), renames both new ones in, and only then deletes the old
// ones; if a step fails, every step taken is undone in reverse, so both copies are the old ones again.
// A failed build leaves both copies as they were and removes the scratch folder.

import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CLI_MIN_PER_KIND, KIT, SOURCE_DIR } from './validate.mjs';
import { build } from './build.mjs';

const VERSION = '1.0.0';
const DIST = join(SOURCE_DIR, 'dist');
const PAGES = resolve(KIT, '..', 'docs', 'motion-kit', 'catalogue', 'dist');

/**
 * Put each `from` folder at its `to`, all or none: move every existing `to` aside to `<to>.old`, rename every
 * `from` in, then delete the `.old` folders. On a failure, undo the renames already made (newest first) and throw.
 */
function swapIn(moves) {
  const aside = (to) => `${to}.old`;
  const undo = [];
  try {
    for (const [, to] of moves) {
      rmSync(aside(to), { recursive: true, force: true });
      if (existsSync(to)) {
        renameSync(to, aside(to));
        undo.push([aside(to), to]);
      }
    }
    for (const [from, to] of moves) {
      renameSync(from, to);
      undo.push([to, from]);
    }
  } catch (e) {
    for (const [now, back] of undo.reverse()) {
      try {
        renameSync(now, back);
      } catch (u) {
        console.error(`release: could not move ${now} back to ${back}: ${u.message}`);
      }
    }
    throw e;
  }
  for (const [, to] of moves) rmSync(aside(to), { recursive: true, force: true });
}

const scratch = mkdtempSync(join(SOURCE_DIR, '.release-'));
const pagesNew = `${PAGES}.new`;
try {
  const out = join(scratch, 'dist');
  const { catalogue, errors } = await build({ out, source: SOURCE_DIR, version: VERSION, minPerKind: CLI_MIN_PER_KIND });
  if (errors.length) {
    for (const e of errors) console.error(e);
    console.error(`release: ${errors.length} problem(s); dist/ and the Pages copy are unchanged`);
    process.exitCode = 1;
  } else {
    // Copy the Pages folder first (beside its old one), then swap both in.
    mkdirSync(resolve(PAGES, '..'), { recursive: true });
    rmSync(pagesNew, { recursive: true, force: true });
    cpSync(out, pagesNew, { recursive: true });
    try {
      swapIn([[out, DIST], [pagesNew, PAGES]]);
    } catch (e) {
      console.error(`release: the swap failed (${e.message}); dist/ and the Pages copy are the old ones`);
      process.exitCode = 1;
    }
    if (!process.exitCode) console.log(`release: ${catalogue.options.length} option(s), version ${VERSION}, in ${DIST} and ${PAGES}`);
  }
} finally {
  rmSync(pagesNew, { recursive: true, force: true });
  rmSync(scratch, { recursive: true, force: true });
}
