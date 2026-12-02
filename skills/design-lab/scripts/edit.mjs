#!/usr/bin/env node
// Design lab: fix one detail in an approved design (wrong year, a typo, a stray object) without redrawing it. The image
// model gets the existing image plus a narrow instruction and is told to keep everything else identical.
//
//   GEMINI_API_KEY_FILE=/path/to/key node edit.mjs <in.png> <out.png> "<instruction>" [--model <id>] [--takes N] [--ratio 16:9]
//
// Writes <out>-0.png ... <out>-(N-1).png when --takes > 1 so the best fix can be picked; always look at the result
// before it replaces the original.
import fs from "node:fs";
import { geminiKey, resolveModel, generateImage } from "./gemini.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const modelArg = flag("--model");
const takes = Number(flag("--takes") ?? 1);
const ratio = flag("--ratio"); // e.g. 16:9 for a scene; keep the original's shape
const [input, output, instruction] = args;
if (!input || !output || !instruction) {
  console.error('usage: edit.mjs <in.png> <out.png> "<instruction>" [--model <id>] [--takes N]');
  process.exit(2);
}
if (!fs.existsSync(input)) throw new Error(`no such image: ${input}`);
const key = geminiKey();
const model = modelArg ?? (await resolveModel(key, "image"));
console.log("model", model);

const prompt = `Edit the attached image. ${instruction} Keep everything else exactly as it is: same composition, characters, colors, lighting, style and size. Change nothing that the instruction does not ask for.`;
const outs = takes > 1 ? Array.from({ length: takes }, (_, i) => output.replace(/(\.\w+)$/, `-${i}$1`)) : [output];
for (const out of outs) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await generateImage(key, model, prompt, [input], { imageSize: "2K", ...(ratio ? { aspectRatio: ratio } : {}) }, out);
      console.log("ok", out);
      break;
    } catch (e) {
      console.log("retry", attempt, String(e).slice(0, 160));
      if (attempt === 3) process.exitCode = 1;
      await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  }
}
