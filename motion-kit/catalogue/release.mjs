#!/usr/bin/env node
// release.mjs: the release build (npm run catalogue:release). MIT, (c) 2026 Mathew Dostal.
//
//   node catalogue/release.mjs
//
// Builds the catalogue at version 1.0.0 into a scratch folder beside dist/ (catalogue/.release-<random>/), and only
// when the build succeeds swaps it in as catalogue/dist/ and as its Pages copy, docs/motion-kit/catalogue/dist/.
// The swap moves both old folders aside (<folder>.old), renames both new ones in, and only then deletes the old
// ones; if a move fails, every move made is undone in reverse, so both copies are the old ones again. If only the
// deleting of an old folder fails, the new build is in place and the message says which folder to delete.
// A failed build leaves both copies as they were and removes the scratch folder.

import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLI_MIN_PER_KIND, KIT, SOURCE_DIR } from './validate.mjs';
import { build } from './build.mjs';

const VERSION = '1.0.0';
const DIST = join(SOURCE_DIR, 'dist');
const PAGES = resolve(KIT, '..', 'docs', 'motion-kit', 'catalogue', 'dist');

/**
 * Put each `from` folder at its `to`, all or none: move every existing `to` aside to `<to>.old`, rename every
 * `from` in, then delete the `.old` folders. Throws an Error whose `stage` says what happened:
 *  - 'swap': a move failed; the moves already made were undone (newest first), so every `to` is as it was and
 *    every `from` is back (`restored` is true), or some could not be put back (`restored` false, listed);
 *  - 'cleanup': every `from` is in place (the swap is done), but a `.old` folder could not be removed.
 * `fs` stands in for node:fs (renameSync, rmSync, existsSync), so a test can make a step fail.
 */
export function swapIn(moves, fs = { renameSync, rmSync, existsSync }) {
  const aside = (to) => `${to}.old`;
  const undo = [];
  try {
    for (const [, to] of moves) {
      fs.rmSync(aside(to), { recursive: true, force: true });
      if (fs.existsSync(to)) {
        fs.renameSync(to, aside(to));
        undo.push([aside(to), to]);
      }
    }
    for (const [from, to] of moves) {
      fs.renameSync(from, to);
      undo.push([to, from]);
    }
  } catch (e) {
    const stuck = [];
    for (const [now, back] of undo.reverse()) {
      try {
        fs.renameSync(now, back);
      } catch (u) {
        stuck.push(`${now} (should be ${back}): ${u.message}`);
      }
    }
    const err = new Error(stuck.length
      ? `the swap failed (${e.message}) and could not be fully undone: ${stuck.join('; ')}`
      : `the swap failed (${e.message}); every folder is as it was`, { cause: e });
    throw Object.assign(err, { stage: 'swap', restored: stuck.length === 0 });
  }
  try {
    for (const [, to] of moves) fs.rmSync(aside(to), { recursive: true, force: true });
  } catch (e) {
    throw Object.assign(new Error(`the new folders are in place, but an old one could not be removed (${e.message}); delete the *.old folder by hand`, { cause: e }), { stage: 'cleanup' });
  }
}

async function release() {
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
        // 'swap': dist/ and the Pages copy are the old ones (or the message lists what is not); 'cleanup': both are
        // the new build and only a leftover *.old folder remains.
        console.error(`release: ${e.message}`);
        process.exitCode = 1;
      }
      if (!process.exitCode) console.log(`release: ${catalogue.options.length} option(s), version ${VERSION}, in ${DIST} and ${PAGES}`);
    }
  } finally {
    rmSync(pagesNew, { recursive: true, force: true });
    rmSync(scratch, { recursive: true, force: true });
  }
}

// Run only as a command (npm run catalogue:release), not when a test imports swapIn.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await release();
