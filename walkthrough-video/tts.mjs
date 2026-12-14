// Narration via Gemini TTS through the Vercel AI Gateway (AI SDK).
// Usage: AI_GATEWAY_API_KEY="$(cat "$TMP")" node tts.mjs lines.json outdir
//   lines.json: [{ "id": "nav-01", "text": "..." }, ...]  -> outdir/<id>.wav (skips ids that already exist)
// Key: Portunus ref `vercel-ai-gateway-key` (resolve to a tempfile, read into the env var in the same shell, delete it).
import { generateSpeech } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";

const [linesPath, outDir] = process.argv.slice(2);
if (!process.env.AI_GATEWAY_API_KEY) throw new Error("AI_GATEWAY_API_KEY not set");
mkdirSync(outDir, { recursive: true });
const lines = JSON.parse(readFileSync(linesPath, "utf8"));
const VOICE = process.env.TTS_VOICE ?? "Sulafat";
const MODEL = process.env.TTS_MODEL ?? "google/gemini-3.8-flash-tts";
const STYLE = "Warm, clear, unhurried product walkthrough narrator. Natural pacing, no sales energy.";

for (const line of lines) {
  const out = `${outDir}/${line.id}.wav`;
  if (existsSync(out)) { console.log("skip", line.id); continue; }
  const r = await generateSpeech({ model: gateway.speechModel(MODEL), text: line.text, voice: VOICE, instructions: STYLE });
  const raw = `${outDir}/${line.id}.raw`;
  writeFileSync(raw, Buffer.from(r.audio.uint8Array));
  const mt = r.audio.mediaType || "";
  // Gemini returns raw PCM (audio/L16;rate=24000) or a container; normalise everything to 48k mono WAV for ffmpeg.
  const args = mt.includes("L16") || mt.includes("pcm")
    ? ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String((mt.match(/rate=(\d+)/) || [,"24000"])[1]), "-ac", "1", "-i", raw, "-ar", "48000", out]
    : ["-y", "-loglevel", "error", "-i", raw, "-ar", "48000", "-ac", "1", out];
  execFileSync("ffmpeg", args);
  execFileSync("rm", ["-f", raw]);
  const dur = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString().trim();
  console.log("ok", line.id, mt, `${Number(dur).toFixed(1)}s`);
}
