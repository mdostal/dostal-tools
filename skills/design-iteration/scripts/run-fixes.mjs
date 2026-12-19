#!/usr/bin/env node
// Second pass, image step: run the per-item plan in fixes.json.
//   edit  = the pass-1 image plus the character refs and one narrow instruction; everything else must stay identical
//   regen = the pass-1 prompt recipe (brief + likeness + corrected idea + format tail) with the refs, N takes
// Slots not listed in edit or regen are kept as they are.
//
//   GEMINI_API_KEY_FILE=/path/to/key node run-fixes.mjs <fixes.json> <config.json> <workDir> [--format print] [--ratio 4:5] [--takes 2]
//
// config.json is the config.json generate.mjs wrote beside pass 1 (brief, likeness, refs, formats). Writes
// <workDir>/<slot>-e.png (edit) or <slot>-r0.png, -r1.png ... (regen) and <workDir>/prompts.json. Existing files are kept,
// so a rerun only fills gaps. ONLY=slot1,slot2 limits the run. The model is resolved from the API, never hardcoded.
//
// fixes.json (paths relative to it):
// {
//   "_note": "Pass 2 (date): one action per slot from the pass-1 judge notes.",
//   "slots": { "s01-A": "pass1/full/s01/print-0.png", "s01-B": "pass1/full/s01/print-1.png", ... },   // every slot, kept or not
//   "edit":  { "s01-B": "Add the missing period after 'PROTOTYPE' so the words read exactly ..." },
//   "regen": { "s04-B": "a bold, simple badge-style apparel graphic built around the words \"...\", with ..." }
// }
import fs from "node:fs";
import path from "node:path";
import { geminiKey, resolveModel, generateImage } from "../../design-lab/scripts/gemini.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const fmt = flag("--format") ?? "print";
const takes = Number(flag("--takes") ?? 2);
const ratioArg = flag("--ratio");
const [fixesPath, configPath, W] = args;
if (!fixesPath || !configPath || !W) {
  console.error("usage: run-fixes.mjs <fixes.json> <config.json> <workDir> [--format print] [--ratio 4:5] [--takes 2]");
  process.exit(2);
}
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const fixes = JSON.parse(fs.readFileSync(fixesPath, "utf8"));
const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const fdir = path.dirname(path.resolve(fixesPath));
const refs = (config.refs ?? []).map((r) => path.resolve(path.dirname(path.resolve(configPath)), r));
const spec = config.formats?.[fmt] ?? {};
const tail = spec.tail ?? "";
const ratio = ratioArg ?? spec.ratio ?? "4:5";
fs.mkdirSync(W, { recursive: true });

const jobs = [];
for (const [slot, ins] of Object.entries(fixes.edit ?? {})) {
  if (ONLY && !ONLY.includes(slot)) continue;
  const src = fixes.slots?.[slot];
  if (!src) throw new Error(`edit ${slot}: no source image in "slots"`);
  const prompt = `Edit the first attached image, a ${spec.label ?? "design"}. ${ins} Keep everything else exactly as it is: same composition, lettering, characters, colors, style, background and size.${refs.length ? " The other attached images are the character references; use them only for likeness." : ""} Spell every word exactly as in the original image and add no new text.`;
  jobs.push({ slot, out: path.join(W, `${slot}-e.png`), prompt, imgs: [path.resolve(fdir, src), ...refs] });
}
for (const [slot, idea] of Object.entries(fixes.regen ?? {})) {
  if (ONLY && !ONLY.includes(slot)) continue;
  const prompt = [config.brief, refs.length ? config.likeness : "", `Make: ${idea}.`, tail].filter(Boolean).join(" ");
  for (let t = 0; t < takes; t++) jobs.push({ slot, out: path.join(W, `${slot}-r${t}.png`), prompt, imgs: refs });
}
fs.writeFileSync(path.join(W, "prompts.json"), JSON.stringify(jobs.map(({ slot, out, prompt }) => ({ slot, out: path.basename(out), prompt })), null, 1));

const key = geminiKey();
const model = await resolveModel(key, "image");
console.log("model", model);
const failed = [];
const queue = jobs.filter((j) => !fs.existsSync(j.out));
console.log("jobs", queue.length);
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (queue.length) {
      const j = queue.shift();
      for (let a = 1; a <= 3; a++) {
        try {
          await generateImage(key, model, j.prompt, j.imgs, { aspectRatio: ratio, imageSize: "2K" }, j.out);
          console.log("ok", path.basename(j.out));
          break;
        } catch (e) {
          console.log("retry", path.basename(j.out), a, String(e).slice(0, 140));
          if (a === 3) failed.push(j.out);
          await new Promise((r) => setTimeout(r, 5000 * a));
        }
      }
    }
  }),
);
console.log("DONE failed:", JSON.stringify(failed.map((f) => path.basename(f))));
process.exit(failed.length ? 1 : 0);
