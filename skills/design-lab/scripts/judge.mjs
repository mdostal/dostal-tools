#!/usr/bin/env node
// Design lab, step 2: a quick judge panel. Every theme's candidates go to each judge lens in one call (15 lenses x 7
// themes = 105 trials for a holiday round). Scores are advice for the human, not a gate: they pick (one approved
// favourite once scored 3.3 only because the judges punished a character trait the owner was happy with).
//
//   GEMINI_API_KEY_FILE=/path/to/key node judge.mjs <outDir> [--model <id>] [--concurrency N]
//
// Reads <outDir>/config.json (written by generate.mjs) and writes judging.json (every verdict) and tally.json (one row
// per image: mean score, keep votes, best-of-format votes, defects by lens), sorted best first.
import fs from "node:fs";
import path from "node:path";
import { geminiKey, resolveModel, judgeJson, imagePart } from "./gemini.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const modelArg = flag("--model");
const concurrency = Number(flag("--concurrency") ?? 8);
const [outDir] = args;
if (!outDir) {
  console.error("usage: judge.mjs <outDir> [--model <id>]");
  process.exit(2);
}
const config = JSON.parse(fs.readFileSync(path.join(outDir, "config.json"), "utf8"));
// generate.mjs writes absolute reference paths; a relative one is taken from the current folder (the repo root).
const refs = (config.refs ?? []).map((r) => path.resolve(r));
const key = geminiKey();
const model = modelArg ?? (await resolveModel(key, "judge"));
console.log("judge model", model);

// Default lenses for a quick panel over a generate.mjs folder. Put a "lenses" array of [name, brief] pairs in the config to
// replace them (for example a cultural-accuracy lens per holiday in a holiday round). The full panel with two transcribing
// lenses and a spelling verdict is ../../judge-panel/scripts/judge-panel.mjs.
export const LENSES = [
  ["brand-likeness", "You check character likeness against the references: faces, colors, markings, outfits and props. Only flag differences a fan of the characters would notice. Variations the brand owner has accepted (listed in the brief) are not defects."],
  ["print-production", "You are a DTG and DTF print production lead. You check clean edges, readable silhouette at 12 inches, no stray artifacts, glitches, white bars, cut-off elements, muddy detail or a background that will print as a box."],
  ["embroidery", "You are an embroidery digitizer. For patches, check whether it can be stitched on a hat: thread colors, minimum detail size, thick outlines. For other formats, judge as print."],
  ["text-accuracy", "You check every visible word and symbol: spelling, garbled letters, invented glyphs, extra text that was not asked for."],
  ["subject-accuracy", "You know the theme of this line well (its holiday, culture, hobby or trade). Check that its symbols and objects are correct and respectful, and that nothing is mixed up with a different theme."],
  ["gift-shopper", "You buy gifts for a nerdy partner. Would you buy this shirt, hat or desk mat at a normal merch price? Judge charm and giftability."],
  ["parent", "You are a parent buying for a kid who loves these characters. Is it fun, friendly, not scary, something a kid would wear?"],
  ["target-fan", "You are the shop's core customer. Does this feel clever and premium to you, or generic?"],
  ["art-director", "You are an illustration art director. Judge composition, color harmony with the brand colors in the brief, lighting, polish and whether it looks professionally made."],
  ["streetwear", "You run a streetwear brand. Is this graphic bold and wearable, or cluttered clip art?"],
  ["merch-buyer", "You buy merch for an indie shop. Which of these sells, which sits on the shelf?"],
  ["accessibility", "You check contrast and legibility from six feet away and in small thumbnails on a phone."],
  ["skeptic", "You are a harsh critic of craft: composition, rendering, glitches and print problems. Reward only work that is actually excellent."],
  ["consistency", "You check whether the images feel like one product line from the same shop, and flag any that look off-brand or made by a different artist."],
  ["proofreader", "You are a professional proofreader. Read every word slowly, letter by letter, and flag any misspelled, garbled, missing or extra word or punctuation mark."],
];

const SCHEMA =
  'Return JSON only: {"scores":[{"file":"<name>","score":<1-10>,"defects":["..."],"keep":<true|false>}],"best":{"<format>":"<name>"}}. Score each image on its own merits for its format; keep=true if it could go in front of customers as a vote sample after at most small fixes.';

const themes = fs.readdirSync(outDir).filter((d) => fs.statSync(path.join(outDir, d)).isDirectory());
const jobs = [];
for (const theme of themes) {
  const files = fs.readdirSync(path.join(outDir, theme)).filter((f) => f.endsWith(".png")).sort();
  if (files.length) for (const lens of config.lenses ?? LENSES) jobs.push({ theme, files, lens });
}

const results = [];
let failed = 0;
const queue = [...jobs];
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const { theme, files, lens } = queue.shift();
      const parts = [
        { text: `${config.characters ?? ""} You are judging candidate designs for ${config.shop ?? "the shop"}'s "${theme}" line. Formats: ${Object.entries(config.formats).map(([f, s]) => `${f} = ${s.label ?? f}`).join("; ")}. Your lens: ${lens[1]}` },
        ...refs.map(imagePart),
      ];
      for (const f of files) parts.push({ text: `Candidate ${f}:` }, imagePart(path.join(outDir, theme, f)));
      parts.push({ text: SCHEMA });
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          results.push({ theme, lens: lens[0], ...(await judgeJson(key, model, parts)) });
          break;
        } catch (e) {
          if (attempt === 3) { failed++; console.log("fail", theme, lens[0], String(e).slice(0, 140)); }
          await new Promise((r) => setTimeout(r, 3000 * attempt));
        }
      }
    }
  }),
);
fs.writeFileSync(path.join(outDir, "judging.json"), JSON.stringify({ model, results }, null, 1));

const tally = {};
const row = (k) => (tally[k] ??= { scores: [], keep: 0, best: 0, defects: [] });
for (const r of results) {
  for (const s of r.scores || []) {
    const t = row(`${r.theme}/${s.file}`);
    t.scores.push(Number(s.score) || 0);
    if (s.keep) t.keep++;
    for (const d of s.defects || []) t.defects.push({ lens: r.lens, text: String(d) });
  }
  for (const f of Object.values(r.best || {})) if (f) row(`${r.theme}/${f}`).best++;
}
const rows = Object.entries(tally)
  .map(([id, v]) => ({ id, mean: v.scores.reduce((a, b) => a + b, 0) / (v.scores.length || 1), judges: v.scores.length, keep: v.keep, best: v.best, defects: v.defects }))
  .sort((a, b) => b.mean - a.mean);
fs.writeFileSync(path.join(outDir, "tally.json"), JSON.stringify(rows, null, 1));
console.log("trials", results.length, "failed", failed);
for (const r of rows) console.log(r.id.padEnd(34), r.mean.toFixed(2), `keep ${r.keep}/${r.judges}`, `best ${r.best}`);
