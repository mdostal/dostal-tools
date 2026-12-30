#!/usr/bin/env node
// release.mjs: the release build (npm run catalogue:release). MIT, (c) 2026 Mathew Dostal.
//
//   node catalogue/release.mjs
//
// Builds the catalogue at version 1.0.0 into a scratch folder beside dist/ (catalogue/.release-<random>/), and only
// when the build succeeds swaps it in as catalogue/dist/ and as its Pages copy, docs/motion-kit/catalogue/dist/.
// A failed build leaves both copies as they were and removes the scratch folder.

import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CLI_MIN_PER_KIND, KIT, SOURCE_DIR } from './validate.mjs';
import { build } from './build.mjs';

const VERSION = '1.0.0';
const DIST = join(SOURCE_DIR, 'dist');
const PAGES = resolve(KIT, '..', 'docs', 'motion-kit', 'catalogue', 'dist');

const scratch = mkdtempSync(join(SOURCE_DIR, '.release-'));
try {
  const out = join(scratch, 'dist');
  const { catalogue, errors } = await build({ out, source: SOURCE_DIR, version: VERSION, minPerKind: CLI_MIN_PER_KIND });
  if (errors.length) {
    for (const e of errors) console.error(e);
    console.error(`release: ${errors.length} problem(s); dist/ and the Pages copy are unchanged`);
    process.exitCode = 1;
  } else {
    // Copy the Pages folder first (beside its old one), then swap each with a rename.
    mkdirSync(resolve(PAGES, '..'), { recursive: true });
    const pagesNew = `${PAGES}.new`;
    rmSync(pagesNew, { recursive: true, force: true });
    cpSync(out, pagesNew, { recursive: true });
    for (const [from, to] of [[out, DIST], [pagesNew, PAGES]]) {
      if (existsSync(to)) rmSync(to, { recursive: true, force: true });
      renameSync(from, to);
    }
    console.log(`release: ${catalogue.options.length} option(s), version ${VERSION}, in ${DIST} and ${PAGES}`);
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
