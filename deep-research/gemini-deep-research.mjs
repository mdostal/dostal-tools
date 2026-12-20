#!/usr/bin/env node
// Gemini Deep Research from the command line: start a run from a brief, wait for it, and write a report whose
// citations point at the real pages instead of Google's grounding redirects. No dependencies (Node 20+).
//
// The key comes from GEMINI_API_KEY_FILE (a temp file written by your secrets manager) or GEMINI_API_KEY. It is never
// printed or written to disk, and it is scrubbed from any error text. Docs: https://ai.google.dev/gemini-api/docs/deep-research
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const AGENTS = { standard: "deep-research-preview-04-2026", max: "deep-research-max-preview-04-2026" };
export const API_REVISION = "2026-05-20";
const FOLLOWUP_MODEL = "gemini-4-carbon"; // the model Google's follow-up example uses (docs read 2026-12-19)
const REDIRECT = /https?:\/\/[^\s)\]>"']+\/grounding-api-redirect\/[^\s)\]>"']+/g;

const apiBase = () => (process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");

/** A key file holds the bare key, or an env-style line `GEMINI_API_KEY=...` (what secrets managers often write). */
export function keyFromFile(text) {
  const line = text.match(/^\s*(?:export\s+)?GEMINI_API_KEY\s*=\s*(.*)$/m);
  return (line ? line[1].trim().replace(/^(["'])(.*)\1$/, "$2") : text).trim();
}

export function apiKey() {
  const file = process.env.GEMINI_API_KEY_FILE;
  const key = file ? keyFromFile(fs.readFileSync(file, "utf8")) : (process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("set GEMINI_API_KEY_FILE (a key file from your secrets manager) or GEMINI_API_KEY");
  return key;
}

const scrub = (text, key) => (key ? String(text).split(key).join("[key]") : String(text));

async function api(method, route, body, { key, revision = API_REVISION } = {}) {
  const res = await fetch(apiBase() + route, {
    method,
    headers: { "x-goog-api-key": key, "Api-Revision": revision, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON error page */ }
  if (!res.ok) throw new Error(scrub(`${method} ${route} ${res.status}: ${(json?.error?.message || text).slice(0, 400)}`, key));
  return json;
}

/** The report text, for both response shapes seen so far: `output_text`, or text parts of the model_output steps. */
export function reportText(it) {
  if (typeof it.output_text === "string" && it.output_text.trim()) return it.output_text;
  const steps = it.steps || it.outputs || [];
  const outputs = steps.filter((s) => s.type === "model_output");
  const picked = outputs.length ? outputs : steps.slice(-1);
  return picked.flatMap((s) => (s.content || []).filter((c) => !c.type || c.type === "text").map((c) => c.text || "")).join("");
}

/** Generated chart images, when the run was started with --charts. */
export function images(it) {
  return (it.steps || []).flatMap((s) => (s.content || []).filter((c) => c.type === "image" && c.data));
}

export const usageLine = (u = {}) => {
  const searches = (u.grounding_tool_count || []).reduce((n, g) => n + (g.search_query_count ?? g.count ?? 0), 0);
  const fmt = (n) => (n ?? 0).toLocaleString("en-US");
  return `${fmt(u.total_input_tokens)} input, ${fmt(u.total_output_tokens)} output and ${fmt(u.total_thought_tokens)} thought tokens; ${searches} Google searches`;
};

/** Follow each grounding redirect once (no body read) and return {redirect: real URL}. Failures keep the redirect. */
export async function resolveRedirects(urls, { concurrency = 8, timeoutMs = 15000 } = {}) {
  const out = {};
  const queue = [...new Set(urls)];
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    while (queue.length) {
      const url = queue.shift();
      try {
        const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
        const loc = res.headers.get("location");
        out[url] = loc && /^https?:\/\//.test(loc) ? loc : null;
        res.body?.cancel().catch(() => {});
      } catch { out[url] = null; }
    }
  }));
  return out;
}

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "?"; } };
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + "\n");
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "research";
const titleOf = (brief) => (brief.match(/^#\s+(.+)$/m)?.[1] || brief.split("\n").find((l) => l.trim()) || "research").trim();

export async function start({ brief, out, agent = AGENTS.standard, charts = false, key }) {
  const text = fs.readFileSync(brief, "utf8");
  out ||= `deep-research-${slug(titleOf(text))}-${new Date().toISOString().slice(0, 10)}`;
  fs.mkdirSync(out, { recursive: true });
  const it = await api("POST", "/interactions", {
    input: text, agent, background: true, store: true,
    agent_config: { type: "deep-research", visualization: charts ? "auto" : "off" },
  }, { key });
  fs.writeFileSync(path.join(out, "brief.md"), text);
  writeJson(path.join(out, "state.json"), {
    id: it.id, agent, api_revision: API_REVISION, started_at: new Date().toISOString(),
    brief_sha256: crypto.createHash("sha256").update(text).digest("hex"), title: titleOf(text),
  });
  return { out, id: it.id, status: it.status };
}

export async function wait(out, { key, pollSeconds = 15, timeoutMinutes = 70, log = () => {} } = {}) {
  const state = readJson(path.join(out, "state.json"));
  const deadline = Date.now() + timeoutMinutes * 60_000;
  for (;;) {
    const it = await api("GET", `/interactions/${encodeURIComponent(state.id)}`, null, { key });
    if (["completed", "failed", "cancelled"].includes(it.status)) {
      writeJson(path.join(out, "interaction.json"), it);
      return it.status;
    }
    if (Date.now() > deadline) return "timeout";
    log(`${new Date().toISOString().slice(11, 19)} ${it.status}`);
    await new Promise((r) => setTimeout(r, pollSeconds * 1000));
  }
}

export async function report(out, { resolve = resolveRedirects } = {}) {
  const state = readJson(path.join(out, "state.json"));
  const it = readJson(path.join(out, "interaction.json"));
  if (it.status !== "completed") throw new Error(`interaction ${state.id} is ${it.status}; see ${out}/interaction.json`);
  let body = reportText(it);
  const redirects = [...new Set([...(body.match(REDIRECT) || []), ...(JSON.stringify(it).match(REDIRECT) || [])])];
  const real = await resolve(redirects);
  for (const [from, to] of Object.entries(real)) if (to) body = body.split(from).join(to);
  const sources = redirects.map((r) => ({ redirect: r, url: real[r] || null, host: real[r] ? host(real[r]) : null }));
  writeJson(path.join(out, "sources.json"), sources);
  images(it).forEach((img, i) => {
    const ext = (img.mime_type || "image/png").split("/")[1] || "png";
    fs.writeFileSync(path.join(out, `chart-${i + 1}.${ext}`), Buffer.from(img.data, "base64"));
  });
  const hosts = Object.entries(sources.reduce((m, s) => (s.host && (m[s.host] = (m[s.host] || 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([h, n]) => `${h} (${n})`).join(", ");
  const mins = it.created && it.updated && it.updated !== it.created ? Math.round((Date.parse(it.updated) - Date.parse(it.created)) / 60000) : null;
  const resolved = sources.filter((s) => s.url).length;
  const header = [
    `# Gemini Deep Research: ${state.title}`,
    "",
    "> Raw report from Google's Gemini Deep Research agent. It cites blogs and aggregators as readily as primary pages, " +
      "so check any claim you will act on at a primary source first.",
    "",
    `- **Agent:** \`${state.agent}\` (Interactions API, Api-Revision ${state.api_revision})`,
    `- **Interaction id:** \`${state.id}\``,
    `- **Started:** ${state.started_at}${mins !== null ? ` (${mins} min of agent time)` : ""}`,
    `- **Usage:** ${usageLine(it.usage)}`,
    `- **Sources:** ${sources.length} grounding links, ${resolved} resolved to the real page on ${new Date().toISOString().slice(0, 10)}${hosts ? `; top hosts: ${hosts}` : ""}` +
      (sources.length && resolved < sources.length ? ". Google's redirect links expire, so the unresolved ones may no longer open" : ""),
    "- **Files:** `brief.md` (the input), `interaction.json` (raw API answer), `sources.json` (link map)",
    "",
    "---",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(out, "report.md"), header + body.trim() + "\n");
  return { file: path.join(out, "report.md"), sources: sources.length, resolved };
}

export async function ask(out, question, { key, model = FOLLOWUP_MODEL } = {}) {
  const state = readJson(path.join(out, "state.json"));
  const it = await api("POST", "/interactions", { input: question, model, previous_interaction_id: state.id }, { key });
  const n = fs.readdirSync(out).filter((f) => /^followup-\d+\.md$/.test(f)).length + 1;
  const file = path.join(out, `followup-${n}.md`);
  fs.writeFileSync(file, `# Follow-up ${n} (${model})\n\n**Question:** ${question}\n\n---\n\n${reportText(it).trim()}\n`);
  return file;
}

function parseArgs(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (!t.startsWith("--")) { a._.push(t); continue; }
    const k = t.slice(2);
    if (["max", "charts", "no-resolve"].includes(k)) a[k] = true; else a[k] = argv[++i];
  }
  return a;
}

const USAGE = `gemini-deep-research: run Google's Deep Research agent from a brief and get a cited markdown report.

  run    --brief <file> [--out <dir>] [--max | --agent <name>] [--charts] [--poll <s>] [--timeout <min>]
  start  --brief <file> [--out <dir>] [--max | --agent <name>] [--charts]
  wait   <dir> [--poll <s>] [--timeout <min>]
  report <dir>
  status <dir>
  ask    <dir> "<follow-up question>" [--model <name>]

Key: GEMINI_API_KEY_FILE or GEMINI_API_KEY. Standard agent ~$1-3 a run, --max ~$3-7 (Google's preview estimates).
Exit codes: 0 done, 1 usage or API error, 3 run failed or cancelled, 4 still running at --timeout.`;

async function main(argv) {
  const a = parseArgs(argv);
  const cmd = a._[0];
  if (!cmd || cmd === "help" || a.help !== undefined) { console.log(USAGE); return 0; }
  const key = cmd === "report" ? null : apiKey();
  const log = (m) => console.error(m);
  const agent = a.agent || (a.max ? AGENTS.max : AGENTS.standard);
  const waitOpts = { key, log, pollSeconds: Number(a.poll ?? 15), timeoutMinutes: Number(a.timeout ?? 70) };
  const finish = async (out, status) => {
    if (status === "timeout") { console.error(`still running; resume with: wait ${out}`); return 4; }
    if (status !== "completed") { console.error(`run ${status}; see ${out}/interaction.json`); return 3; }
    const r = await report(out);
    console.log(`${r.file} (${r.resolved}/${r.sources} sources resolved)`);
    return 0;
  };
  try {
    if (cmd === "start" || cmd === "run") {
      if (!a.brief) throw new Error("--brief <file> is required");
      const s = await start({ brief: a.brief, out: a.out, agent, charts: !!a.charts, key });
      console.error(`started ${s.id} (${agent}) -> ${s.out}`);
      if (cmd === "start") { console.log(s.out); return 0; }
      return finish(s.out, await wait(s.out, waitOpts));
    }
    const dir = a._[1];
    if (!dir) throw new Error(`${cmd} needs the run directory`);
    if (cmd === "wait") return finish(dir, await wait(dir, waitOpts));
    if (cmd === "report") return finish(dir, "completed");
    if (cmd === "status") {
      const st = readJson(path.join(dir, "state.json"));
      const it = await api("GET", `/interactions/${encodeURIComponent(st.id)}`, null, { key });
      console.log(`${st.id} ${it.status}`);
      return 0;
    }
    if (cmd === "ask") {
      if (!a._[2]) throw new Error('ask needs a question: ask <dir> "..."');
      console.log(await ask(dir, a._[2], { key, model: a.model }));
      return 0;
    }
    throw new Error(`unknown command ${cmd}`);
  } catch (e) {
    console.error(scrub(e.message, key));
    return 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  process.exitCode = await main(process.argv.slice(2));
}
export { main };
