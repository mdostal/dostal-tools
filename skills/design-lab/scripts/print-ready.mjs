#!/usr/bin/env node
// Design lab, step 3: turn approved candidates into print-ready art.
//   scene  -> the same illustration re-rendered at 4K (a desk-mat master, 16:9, about 5500 x 3100 px)
//   print  -> the same design on a flat chroma-green background at 4K (add ":magenta" for designs containing green);
//             key-green.py then makes it transparent
// The image model is told to change nothing but resolution (scene) or the background (print). Always compare the result
// with the approved candidate before it ships.
//
//   GEMINI_API_KEY_FILE=/path/to/key node print-ready.mjs <candidatesDir> <outDir> <theme/format-n> [...]
//   e.g. ... print-ready.mjs out/holiday out/print-ready christmas/scene-0 christmas/print-1 holiday/print-2:magenta
// Any format other than scene (print, back, ...) is a shirt print. Append "@<ratio>" to keep a design's shape instead of
// the 1:1 default: "type-only/back-0@16:9" (crop the candidate to the same ratio first, so the model keeps the layout).
//
// Optional env: PR_MODEL pins a model id you resolved yourself (default: resolved from the API), PR_RATIO sets the
// print aspect ratio (default 1:1; use 4:5 for tall shirt prints), PR_CONC sets concurrency (default 4).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { geminiKey, resolveModel, generateImage } from "./gemini.mjs";

const SCENE = "Recreate this exact illustration at the highest resolution and sharpness you can: identical composition, characters, colors, text and every detail. Change nothing; only make it crisp enough to print on a 36 inch desk mat.";
const PRINT = (key) => `Keep this exact design, characters, colors, text and every detail unchanged, but replace the entire background, including any dark backdrop, glow or vignette behind the design, with one perfectly flat, uniform solid pure ${key} and nothing else: no texture, no gradient, no blotches. No ${key.split(" (")[0]} on the design itself, no shadow on the background, crisp edges, the design centered with a small margin. Render it as sharp as possible for a shirt print.`;
const GREEN = "chroma green (#00FF00)";
const MAGENTA = "magenta (#FF00FF)";

export function parseSpec(spec, envRatio) {
  // "theme/print-0:magenta" keys on magenta, for designs that contain green (green candles, trees, circuit boards).
  // Append "@<ratio>" (e.g. "type-only/back-0@16:9") to override the aspect ratio for a single item.
  const [main, ratio] = spec.split("@");
  const [id, backdrop] = main.split(":");
  const [theme, file] = id.split("/");
  const fmt = file.split("-")[0];
  const isScene = fmt === "scene";
  const suffix = isScene ? "" : backdrop === "magenta" ? "-magenta" : "-green";
  const aspectRatio = ratio ?? (isScene ? "16:9" : envRatio || "1:1");
  return {
    id,
    theme,
    file,
    fmt,
    backdrop: backdrop ?? null,
    isScene,
    outName: `${theme}--${file}${suffix}.png`,
    prompt: isScene ? SCENE : PRINT(backdrop === "magenta" ? MAGENTA : GREEN),
    config: { imageSize: "4K", aspectRatio },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [srcDir, outDir, ...ids] = process.argv.slice(2);
  if (!srcDir || !outDir || !ids.length) {
    console.error("usage: print-ready.mjs <candidatesDir> <outDir> <theme/format-n> [...]");
    process.exit(2);
  }
  const key = geminiKey();
  const model = process.env.PR_MODEL || (await resolveModel(key, "image"));
  console.log("model", model);

  const fail = [];
  const queue = [...ids];
  await Promise.all(
    Array.from({ length: Number(process.env.PR_CONC || 4) }, async () => {
      while (queue.length) {
        const spec = queue.shift();
        const { id, theme, file, outName, prompt, config } = parseSpec(spec, process.env.PR_RATIO);
        const input = path.join(srcDir, theme, `${file}.png`);
        const out = path.join(outDir, outName);
        if (fs.existsSync(out)) continue;
        fs.mkdirSync(outDir, { recursive: true });
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            await generateImage(key, model, prompt, [input], config, out);
            console.log("ok", id);
            break;
          } catch (e) {
            console.log("retry", id, attempt, String(e).slice(0, 160));
            if (attempt === 3) fail.push(id);
            await new Promise((r) => setTimeout(r, 6000 * attempt));
          }
        }
      }
    }),
  );
  console.log("DONE", ids.length - fail.length, "of", ids.length, "failed:", JSON.stringify(fail));
  process.exit(fail.length ? 1 : 0);
}
