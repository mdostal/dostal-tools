// Shared Gemini calls for the design lab. The key comes from GEMINI_API_KEY_FILE (a temp file written from your secrets
// manager and deleted after the run) or GEMINI_API_KEY; it is never printed.
import fs from "node:fs";

const API = "https://generativelanguage.googleapis.com/v1beta";

export function geminiKey() {
  if (process.env.GEMINI_API_KEY_FILE) return fs.readFileSync(process.env.GEMINI_API_KEY_FILE, "utf8").trim();
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  throw new Error("set GEMINI_API_KEY_FILE (a key file from your secrets manager) or GEMINI_API_KEY");
}

async function call(key, model, body) {
  const r = await fetch(`${API}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let j = {};
  try { j = JSON.parse(text); } catch { /* empty body, e.g. a 404 on a gated model */ }
  if (!r.ok) throw new Error(`${model} ${r.status} ${(j.error?.message || text).slice(0, 200)}`);
  return j;
}

// Sort key: a newer major generation first (gemini-4 before gemini-3.x); within a generation, pro before flash before
// lite, and stable names before preview. Approved art came from a pro image model, so a newer flash point release must
// not quietly replace it.
function rank(name) {
  const v = Number((name.match(/^gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const tier = /pro/.test(name) ? 6 : /lite/.test(name) ? 0 : 3;
  return Math.floor(v) * 100 + tier * 10 + (v % 1) * 10 - (/preview|exp/.test(name) ? 1 : 0);
}

/**
 * Ask the API which models this key lists, then probe them newest first and return the first that actually works
 * for the job: "image" = returns an image part; "judge" = returns text for an image input. Listed is not callable
 * (models have shown up in the list and still returned 404, or answered with text only), so every candidate is probed.
 */
export async function resolveModel(key, job) {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  const names = ((await r.json()).models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => m.name.split("/").pop())
    .filter((n) => n.startsWith("gemini-"));
  const pool = names
    .filter((n) => (job === "image" ? /image/.test(n) || /^gemini-[4-9]/.test(n) : !/image/.test(n)))
    .sort((a, b) => rank(b) - rank(a));
  const tiny = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
  for (const model of pool) {
    try {
      if (job === "image") {
        const j = await call(key, model, { contents: [{ parts: [{ text: "Draw a small orange circle on white." }] }], generationConfig: { responseModalities: ["IMAGE"] } });
        if (j.candidates?.[0]?.content?.parts?.some((p) => p.inlineData)) return model;
      } else {
        const j = await call(key, model, { contents: [{ parts: [{ text: "Reply with the word ok." }, { inlineData: { mimeType: "image/png", data: tiny } }] }] });
        if (j.candidates?.[0]?.content?.parts?.some((p) => p.text)) return model;
      }
    } catch { /* not callable with this key; try the next */ }
  }
  throw new Error(`no ${job} model callable with this key (tried ${pool.join(", ")})`);
}

export async function generateImage(key, model, prompt, refs, imageConfig, out) {
  const parts = [{ text: prompt }, ...refs.map((p) => ({ inlineData: { mimeType: "image/png", data: fs.readFileSync(p).toString("base64") } }))];
  const j = await call(key, model, { contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE"], imageConfig } });
  const img = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!img) throw new Error("no image: " + (j.candidates?.[0]?.finishReason || "empty"));
  fs.writeFileSync(out, Buffer.from(img.inlineData.data, "base64"));
}

export async function judgeJson(key, model, parts) {
  const j = await call(key, model, { contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } });
  const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  return JSON.parse(text);
}

export function imagePart(file) {
  const mime = file.endsWith(".jpg") || file.endsWith(".jpeg") ? "image/jpeg" : "image/png";
  return { inlineData: { mimeType: mime, data: fs.readFileSync(file).toString("base64") } };
}
