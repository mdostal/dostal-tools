// Lay narration onto a recorded scene and produce the deliverable MP4s + a chapters JSON.
// Usage: node assemble.mjs out/<videoId> tts/<videoId> "Title" [--chapters chapters.json]
//   chapters.json (optional): [{ "lineId": "nav-01", "title": "The top bar", "note": "..." }, ...] -> emitted with real timestamps.
// Output: out/<videoId>/<videoId>.mp4 (1080p-ish, h264+aac), <videoId>-720p.mp4, chapters.json, poster.jpg
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { basename } from "node:path";

const [sceneDir, ttsDir, title = ""] = process.argv.slice(2);
const chaptersIdx = process.argv.indexOf("--chapters");
const chapterDefs = chaptersIdx > -1 ? JSON.parse(readFileSync(process.argv[chaptersIdx + 1], "utf8")) : [];
const meta = JSON.parse(readFileSync(`${sceneDir}/steps.json`, "utf8"));
const id = meta.id;
const lead = Math.max(0, meta.steps[0].start - 0.6); // trim anything before the first narrated step (quiet logins etc.)
const total = meta.steps.at(-1).end + 1.2 - lead;

// Build the audio timeline: each narration starts at its step's start (+ lead). Input 0 is the scene video, so WAV k is ffmpeg input k+1.
const inputs = []; const filters = []; const labels = [];
meta.steps.forEach((s, i) => {
  const wav = `${ttsDir}/${s.lineId}.wav`;
  if (!existsSync(wav)) return;
  inputs.push("-i", wav);
  const delayMs = Math.round((s.start - lead + 0.35) * 1000);
  filters.push(`[${inputs.length / 2}:a]adelay=${delayMs}|${delayMs}[a${i}]`);
  labels.push(`[a${i}]`);
});
filters.push(`${labels.join("")}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(2)}[aout]`);
const run = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });

const w = meta.size.width, h = meta.size.height;
const even = (n) => n % 2 ? n - 1 : n;
const common = ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "128k", "-t", total.toFixed(2), "-shortest"];
const main = `${sceneDir}/${id}.mp4`;
run(["-ss", lead.toFixed(2), "-i", `${sceneDir}/scene.webm`, ...inputs, "-filter_complex", filters.join(";"), "-map", "0:v", "-map", "[aout]", "-vf", `scale=${even(w)}:${even(h)},fps=30`, ...common, main]);
const scale720 = h > w ? "scale=-2:1280" : "scale=-2:720";
run(["-i", main, "-vf", scale720, "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-c:a", "copy", `${sceneDir}/${id}-720p.mp4`]);
run(["-ss", "1.5", "-i", main, "-frames:v", "1", "-q:v", "3", `${sceneDir}/poster.jpg`]);

const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const chapters = chapterDefs.map((c) => { const s = meta.steps.find((x) => x.lineId === c.lineId); const st = Math.max(0, (s?.start ?? lead) - lead); return { ...c, t: Math.round(st), label: fmt(st) }; });
writeFileSync(`${sceneDir}/chapters.json`, JSON.stringify({ id, title, duration: Math.round(total), durationLabel: fmt(total), lead, chapters, steps: meta.steps.map(x => ({ ...x, start: +(x.start - lead).toFixed(2), end: +(x.end - lead).toFixed(2) })) }, null, 2));
console.log(`assembled ${main} (${fmt(total)}), 720p + poster + chapters.json`);
