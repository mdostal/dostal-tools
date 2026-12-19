#!/usr/bin/env node
// Design lab, step 1: draw candidate designs with the Gemini image API, the approved characters attached as likeness
// references. Never draw designs in code; this is the only way art gets made (see ../SKILL.md).
//
//   GEMINI_API_KEY_FILE=/path/to/key node generate.mjs <config.json> <outDir> [--model <id>] [--takes N]
//
// The config lists themes; each theme has prompts per format (scene, print, patch, ...). Every prompt becomes one
// image at <outDir>/<theme>/<format>-<i>.png, and prompts.md records exactly what was asked. Existing files are kept,
// so a rerun only fills gaps. With no --model, the newest image-output model the key can call is picked by asking the
// API, never by a name written here.
import fs from "node:fs";
import path from "node:path";
import { geminiKey, resolveModel, generateImage } from "./gemini.mjs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const modelArg = flag("--model");
const concurrency = Number(flag("--concurrency") ?? 5);
const [configPath, outDir] = args;
if (!configPath || !outDir) {
  console.error("usage: generate.mjs <config.json> <outDir> [--model <id>] [--concurrency N]");
  process.exit(2);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
// refs are resolved against config.root (relative to the config file), or the config file's own folder.
const root = path.resolve(path.dirname(configPath), config.root ?? ".");
const refs = (config.refs ?? []).map((r) => path.resolve(root, r));
const key = geminiKey();
const model = modelArg ?? (await resolveModel(key, "image"));
console.log("model", model);

const jobs = [];
const prov = [`# ${config.title}\n\nModel: ${model}\n\nReferences: ${refs.map((r) => path.basename(r)).join(", ") || "none"}\n`];
for (const [theme, formats] of Object.entries(config.themes)) {
  fs.mkdirSync(path.join(outDir, theme), { recursive: true });
  for (const [fmt, prompts] of Object.entries(formats)) {
    const spec = config.formats[fmt];
    if (!spec) throw new Error(`theme ${theme}: unknown format ${fmt}`);
    prompts.forEach((p, i) => {
      const prompt = [config.brief, refs.length ? config.likeness : "", `Make: ${p}.`, spec.tail].filter(Boolean).join(" ");
      const id = `${theme}/${fmt}-${i}`;
      prov.push(`## ${id}\n\n${prompt}\n`);
      jobs.push({ id, out: path.join(outDir, `${id}.png`), prompt, ratio: spec.ratio, size: spec.size ?? config.size ?? "2K" });
    });
  }
}
fs.writeFileSync(path.join(outDir, "prompts.md"), prov.join("\n"));
// The copy beside the images carries absolute reference paths, so judge.mjs finds them from any folder.
fs.writeFileSync(path.join(outDir, "config.json"), JSON.stringify({ ...config, root: undefined, refs, model }, null, 2));

const failed = [];
const queue = [...jobs];
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const job = queue.shift();
      if (fs.existsSync(job.out)) continue;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          await generateImage(key, model, job.prompt, refs, { aspectRatio: job.ratio, imageSize: job.size }, job.out);
          console.log("ok", job.id);
          break;
        } catch (e) {
          console.log("retry", job.id, attempt, String(e).slice(0, 160));
          if (attempt === 3) failed.push(job.id);
          await new Promise((r) => setTimeout(r, 5000 * attempt));
        }
      }
    }
  }),
);
console.log("DONE", jobs.length - failed.length, "of", jobs.length, "failed:", JSON.stringify(failed));
process.exit(failed.length ? 1 : 0);
