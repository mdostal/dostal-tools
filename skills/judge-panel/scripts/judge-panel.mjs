#!/usr/bin/env node
// A large judge panel: every group of items goes to every lens in one call, so each judge sees all the candidates in
// the group side by side plus the reference images (6 groups x 15 lenses = 90 trials; 7 x 15 = 105). Two lenses
// transcribe every word so tally.py can check spelling against the exact text each item must carry. Scores are advice;
// the human picks.
//
//   GEMINI_API_KEY_FILE=/path/to/key node judge-panel.mjs <manifest.json> <judging.json> [--model <id>] [--concurrency N]
//
// Optional env: ONLY=s02,s03 judges only those item ids (for a recheck; tally.py --redo merges it), LENSES=a,b limits
// the lenses. The model is resolved from the API (newest callable text model that accepts images), never hardcoded.
//
// manifest.json (paths relative to the manifest):
// {
//   "context": "You are judging t-shirt front prints for <shop>'s funny sayings lineup. A and B are illustrated prints, T is
//               text only. All are shown on a black shirt. Prints go 12 in wide on adults and 7 in on toddlers.",
//   "characters": "Reference characters (attached first): ...",            // optional
//   "refs": ["refs/character-a.png", "refs/character-b.png"],              // optional
//   "groups": {
//     "maker": [ { "id": "s01", "expect": "It's not a mess, it's a prototype.",
//                  "candidates": { "s01-A": "judge-in/s01-A.jpg", "s01-B": "judge-in/s01-B.jpg", "s01-T": "judge-in/s01-T.jpg" } } ]
//   },
//   "lenses": [["name", "brief"], ...]                                     // optional; default: LENSES below
//   "schema": "Return JSON only: ..."                                      // optional; default: SCHEMA below
// }
// A candidate can also be text instead of an image: { "text": "Option wording..." }, for panels on copy, names, plans or
// any decision that needs broad consensus. Give those panels their own lenses.
import fs from "node:fs";
import path from "node:path";
import { geminiKey, resolveModel, judgeJson, imagePart } from "../../design-lab/scripts/gemini.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const modelArg = flag("--model");
const concurrency = Number(flag("--concurrency") ?? 6);
const [manifestPath, outFile] = args;
if (!manifestPath || !outFile) {
  console.error("usage: judge-panel.mjs <manifest.json> <judging.json> [--model <id>] [--concurrency N]");
  process.exit(2);
}
const M = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const here = path.dirname(path.resolve(manifestPath));
const rel = (p) => path.resolve(here, p);

// Default lenses, from a 30-saying shirt lineup. Two of them transcribe (text-accuracy, proofreader); one asks whether
// the print survives at toddler size. Replace "brand-likeness", "target-fan" and "social-merch" with your own audience.
export const LENSES = [
  ["text-accuracy", "You check every visible word: spelling, garbled or invented letters, missing or extra words, wrong punctuation, any text that is not in the expected wording. In text_read, transcribe exactly what is printed, letter for letter."],
  ["proofreader", "You are a professional proofreader. Read each design slowly, letter by letter. In text_read, transcribe exactly what is printed, including punctuation and apostrophes; flag any letter that differs from the expected wording."],
  ["toddler-legibility", "This print goes about 7 inches wide on a toddler tee (2T-5T). Imagine the image shrunk to that size: can a parent read the words from 4 feet away? Are strokes and details thick enough to print and survive washing? Set toddler_ok accordingly."],
  ["adult-legibility", "This print goes 12 inches wide on an adult tee. Is it readable from 6 feet away and in a small phone thumbnail on a social feed?"],
  ["print-production", "You are a DTG print production lead. Check clean edges, no stray artifacts, glitches, cut-off elements, muddy gradients, or a background that will print as a box on the shirt."],
  ["brand-likeness", "You check character likeness against the references: colors, faces, markings, outfits and props. Variations the brand owner accepts (listed in the context) are NOT defects. Text-only designs have no characters; judge them as type."],
  ["parent", "You are a parent buying for a kid who loves these characters and building things. Would you buy this? Is it cute, friendly, not scary?"],
  ["kid", "You are a seven-year-old. Is this shirt cool or funny to you? Would you want to wear it to school?"],
  ["target-fan", "You are the shop's core customer (for example a software engineer and 3D-printing hobbyist). Does the joke land for real fans, and does it feel clever, not generic?"],
  ["humor", "You are a comedy writer. Does the art make the joke funnier, or fight it? Is the saying the hero?"],
  ["art-director", "You are an illustration art director. Judge composition, type and image hierarchy, color harmony with the brand colors, and polish."],
  ["streetwear", "You run a streetwear brand. Is this bold and wearable, or cluttered clip art?"],
  ["social-merch", "You sell funny shirts through short-video social shops. Which of these stops the scroll and sells, which sits?"],
  ["skeptic", "You are a harsh critic of craft. Reward only work that is actually excellent."],
  ["consistency", "You check whether these feel like one product line from the same shop, and flag any that look off-brand."],
];
export const SCHEMA =
  'Return JSON only: {"scores":[{"file":"<candidate id>","score":<1-10>,"keep":<true|false>,"toddler_ok":<true|false>,"text_read":"<exact words you can read>","defects":["..."]}]}. One entry per candidate. keep=true if it could go in front of customers after at most small fixes. A misspelled or garbled word means keep=false.';

const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const LIMIT = process.env.LENSES ? process.env.LENSES.split(",") : null;
const lenses = (M.lenses ?? LENSES).filter((l) => !LIMIT || LIMIT.includes(l[0]));
const refs = (M.refs ?? []).map(rel);
const jobs = [];
for (const [group, items] of Object.entries(M.groups)) {
  const list = items.filter((it) => !ONLY || ONLY.includes(it.id));
  if (list.length) for (const lens of lenses) jobs.push({ group, list, lens });
}

const key = geminiKey();
const model = modelArg ?? (await resolveModel(key, "judge"));
console.log("judge model", model, "trials", jobs.length);

const results = [];
let failed = 0;
const queue = [...jobs];
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const { group, list, lens } = queue.shift();
      const parts = [{ text: `${M.characters ?? ""} ${M.context} Group: ${group}. Your lens: ${lens[1]}`.trim() }, ...refs.map(imagePart)];
      for (const it of list) {
        parts.push({ text: it.expect ? `Item ${it.id}, which must read exactly: ${it.expect}` : `Item ${it.id}:` });
        for (const [cid, c] of Object.entries(it.candidates)) {
          if (typeof c === "string") {
            if (fs.existsSync(rel(c))) parts.push({ text: `Candidate ${cid}:` }, imagePart(rel(c)));
          } else if (c && c.text) parts.push({ text: `Candidate ${cid}: ${c.text}` });
        }
      }
      parts.push({ text: M.schema ?? SCHEMA });
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          results.push({ group, lens: lens[0], ...(await judgeJson(key, model, parts)) });
          break;
        } catch (e) {
          if (attempt === 3) { failed++; console.log("fail", group, lens[0], String(e).slice(0, 160)); }
          await new Promise((r) => setTimeout(r, 4000 * attempt));
        }
      }
    }
  }),
);
fs.writeFileSync(outFile, JSON.stringify({ model, trials: results.length, failed, results }, null, 1));
console.log("trials", results.length, "failed", failed);
process.exit(failed ? 1 : 0);
