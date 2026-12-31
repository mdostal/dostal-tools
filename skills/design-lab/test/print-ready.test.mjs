import assert from "node:assert/strict";
import test from "node:test";
import { parseSpec } from "../scripts/print-ready.mjs";

test("scene spec uses 16:9 and no key-color suffix", () => {
  const s = parseSpec("christmas/scene-0");
  assert.equal(s.id, "christmas/scene-0");
  assert.equal(s.outName, "christmas--scene-0.png");
  assert.equal(s.config.aspectRatio, "16:9");
  assert.equal(s.config.imageSize, "4K");
  assert.equal(s.isScene, true);
});

test("print spec defaults to green suffix and 1:1 or PR_RATIO", () => {
  const s = parseSpec("christmas/print-1");
  assert.equal(s.outName, "christmas--print-1-green.png");
  assert.equal(s.config.aspectRatio, "1:1");

  const tall = parseSpec("christmas/print-1", "4:5");
  assert.equal(tall.config.aspectRatio, "4:5");
});

test("magenta backdrop suffix works for print and non-scene formats", () => {
  const s = parseSpec("kwanzaa/print-2:magenta");
  assert.equal(s.outName, "kwanzaa--print-2-magenta.png");
  assert.match(s.prompt, /magenta \(#FF00FF\)/);
});

test("non-scene format (e.g. back) is treated as shirt print and supports @ratio", () => {
  const s = parseSpec("type-only/back-0@16:9");
  assert.equal(s.id, "type-only/back-0");
  assert.equal(s.outName, "type-only--back-0-green.png");
  assert.equal(s.config.aspectRatio, "16:9");
  assert.equal(s.isScene, false);

  const mag = parseSpec("type-only/back-1:magenta@4:5", "1:1");
  assert.equal(mag.outName, "type-only--back-1-magenta.png");
  assert.equal(mag.config.aspectRatio, "4:5");
});
