// Smoke: the step-timeline math assemble.mjs relies on, without ffmpeg or a browser.
import assert from "node:assert/strict";
const steps = [{ lineId: "a", start: 0, end: 5.2, voice: 4.1 }, { lineId: "b", start: 5.2, end: 12.0, voice: 6.0 }];
for (const s of steps) assert.ok(s.end - s.start >= s.voice + 0.5, `step ${s.lineId} shorter than its narration`);
const total = steps.at(-1).end + 1.2; assert.equal(Math.round(total * 10), 132);
console.log("walkthrough-video smoke ok");
