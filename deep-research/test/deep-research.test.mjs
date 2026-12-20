// Offline tests: a local fake of the Interactions API and of Google's grounding redirects. No network, no key, $0.
//   node --test deep-research/test/
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { reportText, usageLine, resolveRedirects, keyFromFile, AGENTS } from "../gemini-deep-research.mjs";

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "gemini-deep-research.mjs");
const KEY = "test-key-SECRET-123456";
let server, base, requests, polls, shape, failRun;

before(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      requests.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
      const send = (code, obj, headers = {}) => { res.writeHead(code, { "content-type": "application/json", ...headers }); res.end(JSON.stringify(obj)); };
      if (req.url.startsWith("/grounding-api-redirect/")) {
        const id = req.url.split("/").pop();
        if (id === "dead") return send(200, {});
        res.writeHead(302, { location: `https://primary.example.org/page-${id}` });
        return res.end();
      }
      if (req.headers["x-goog-api-key"] !== KEY) return send(401, { error: { message: `bad key ${req.headers["x-goog-api-key"]}` } });
      if (req.method === "POST" && req.url === "/v1beta/interactions") {
        const b = JSON.parse(body);
        if (b.previous_interaction_id) return send(200, { id: "f1", status: "completed", output_text: `Answer about ${b.previous_interaction_id}` });
        return send(200, { id: "int-1", status: "in_progress" });
      }
      if (req.method === "GET" && req.url === "/v1beta/interactions/int-1") {
        polls++;
        if (polls < 3) return send(200, { id: "int-1", status: "in_progress" });
        if (failRun) return send(200, { id: "int-1", status: "failed", error: "boom" });
        const text = `# Report\n\nClaim one [cite: 1].\n\n**Sources:**\n1. [a](${base}/grounding-api-redirect/aaa)\n2. [b](${base}/grounding-api-redirect/dead)\n`;
        const done = { id: "int-1", status: "completed", created: "2026-12-19T10:00:00Z", updated: "2026-12-19T10:12:00Z",
          usage: { total_input_tokens: 1000, total_output_tokens: 200, total_thought_tokens: 50, grounding_tool_count: [{ type: "google_search", count: 7, search_query_count: 7 }] } };
        if (shape === "old") done.steps = [{ type: "user_input", content: [{ text: "brief" }] }, { content: [{ text }] }];
        else done.steps = [{ type: "user_input", content: [{ type: "text", text: "brief" }] }, { type: "thought", content: [{ type: "text", text: "thinking" }] }, { type: "model_output", content: [{ type: "text", text }] }];
        return send(200, done);
      }
      send(404, { error: { message: "not found" } });
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

// Async on purpose: the fake API lives in this process, so a blocking spawn would deadlock it.
function runCli(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      env: { PATH: process.env.PATH, GEMINI_API_BASE: `${base}/v1beta`, GEMINI_API_KEY: KEY, ...env },
    });
    let stdout = "", stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}
const tmp = () => fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "dr-test-"));
function brief(dir) { const f = path.join(dir, "brief-in.md"); fs.writeFileSync(f, "# Best widgets in 2026\n\nResearch widgets."); return f; }
function reset(s = "new", fail = false) { requests = []; polls = 0; shape = s; failRun = fail; }

for (const s of ["new", "old"]) {
  test(`run: start, poll, report with resolved sources (${s} response shape)`, async () => {
    reset(s);
    const dir = tmp(), out = path.join(dir, "out");
    const r = await runCli(["run", "--brief", brief(dir), "--out", out, "--poll", "0.05"]);
    assert.equal(r.status, 0, r.stderr);
    const start = requests.find((q) => q.method === "POST");
    assert.equal(start.body.agent, AGENTS.standard);
    assert.equal(start.body.background, true);
    assert.equal(start.body.agent_config.visualization, "off");
    assert.equal(start.headers["api-revision"], "2026-05-20");
    const md = fs.readFileSync(path.join(out, "report.md"), "utf8");
    assert.match(md, /^# Gemini Deep Research: Best widgets in 2026/);
    assert.match(md, /https:\/\/primary\.example\.org\/page-aaa/);
    assert.match(md, /grounding-api-redirect\/dead/, "an unresolved link stays as it was");
    assert.match(md, /1,000 input, 200 output and 50 thought tokens; 7 Google searches/);
    assert.match(md, /2 grounding links, 1 resolved/);
    assert.match(md, /12 min of agent time/);
    assert.doesNotMatch(md, /thinking/, "thought steps are not report text");
    for (const f of fs.readdirSync(out)) assert.ok(!fs.readFileSync(path.join(out, f), "utf8").includes(KEY), `${f} holds the key`);
    assert.ok(!r.stdout.includes(KEY) && !r.stderr.includes(KEY));
  });
}

test("--max picks the Max agent; --charts turns visualization on", async () => {
  reset();
  const dir = tmp();
  const r = await runCli(["start", "--brief", brief(dir), "--out", path.join(dir, "o"), "--max", "--charts"]);
  assert.equal(r.status, 0, r.stderr);
  const b = requests.find((q) => q.method === "POST").body;
  assert.equal(b.agent, AGENTS.max);
  assert.equal(b.agent_config.visualization, "auto");
});

test("a failed run exits 3 and keeps the raw answer", async () => {
  reset("new", true);
  const dir = tmp(), out = path.join(dir, "o");
  const r = await runCli(["run", "--brief", brief(dir), "--out", out, "--poll", "0.05"]);
  assert.equal(r.status, 3);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, "interaction.json"), "utf8")).status, "failed");
  assert.ok(!fs.existsSync(path.join(out, "report.md")));
});

test("an API error never prints the key, even when the server echoes it", async () => {
  reset();
  const dir = tmp();
  const r = await runCli(["start", "--brief", brief(dir), "--out", path.join(dir, "o")], { GEMINI_API_KEY: "wrong-key-ECHOED-999" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /401/);
  assert.ok(!r.stderr.includes("wrong-key-ECHOED-999"));
});

test("the key can come from a file; no key is a clear error", async () => {
  reset();
  const dir = tmp(), kf = path.join(dir, "k");
  fs.writeFileSync(kf, `# written by a secrets manager\nGEMINI_API_KEY="${KEY}"\n`);
  assert.equal((await runCli(["start", "--brief", brief(dir), "--out", path.join(dir, "o")], { GEMINI_API_KEY: "", GEMINI_API_KEY_FILE: kf })).status, 0);
  const none = await runCli(["start", "--brief", brief(dir)], { GEMINI_API_KEY: "" });
  assert.equal(none.status, 1);
  assert.match(none.stderr, /GEMINI_API_KEY_FILE/);
});

test("ask sends a follow-up on the finished interaction", async () => {
  reset();
  const dir = tmp(), out = path.join(dir, "o");
  assert.equal((await runCli(["run", "--brief", brief(dir), "--out", out, "--poll", "0.05"])).status, 0);
  const r = await runCli(["ask", out, "Which widget is cheapest?"]);
  assert.equal(r.status, 0, r.stderr);
  const q = requests.filter((x) => x.method === "POST").pop().body;
  assert.equal(q.previous_interaction_id, "int-1");
  assert.ok(q.model && !q.agent);
  assert.match(fs.readFileSync(path.join(out, "followup-1.md"), "utf8"), /Answer about int-1/);
});

test("helpers: text extraction, usage line, redirect resolver", async () => {
  assert.equal(reportText({ output_text: "x" }), "x");
  assert.equal(keyFromFile("abc123\n"), "abc123");
  assert.equal(keyFromFile("# from vault\nGEMINI_API_KEY='abc123'\n"), "abc123");
  assert.equal(keyFromFile('export GEMINI_API_KEY="abc123"'), "abc123");
  assert.equal(reportText({ steps: [{ type: "model_output", content: [{ type: "text", text: "a" }, { type: "image", data: "zz" }] }] }), "a");
  assert.equal(usageLine({}), "0 input, 0 output and 0 thought tokens; 0 Google searches");
  const m = await resolveRedirects([`${base}/grounding-api-redirect/x1`, `${base}/grounding-api-redirect/dead`, "http://127.0.0.1:1/nothing"]);
  assert.equal(m[`${base}/grounding-api-redirect/x1`], "https://primary.example.org/page-x1");
  assert.equal(m[`${base}/grounding-api-redirect/dead`], null);
  assert.equal(m["http://127.0.0.1:1/nothing"], null);
});

test("help prints usage without needing a key", async () => {
  const r = await runCli(["help"], { GEMINI_API_KEY: "" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /run\s+--brief/);
});
