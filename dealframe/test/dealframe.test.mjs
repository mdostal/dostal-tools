// Offline tests for dealframe/client.mjs, dealframe/icp.mjs, and dealframe/dealframe.mjs.
// Uses a local fake HTTP server: no network, no API key, 0 actions spent.
//   node --test dealframe/test/dealframe.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  DealFrameClient,
  DealFrameGuardError,
  classifyTool,
  estimateActionCost,
  keyFromFile,
} from "../client.mjs";
import {
  qualifyCandidates,
  toCompanySearchFilters,
  toDealFrameIcpPayloads,
  validateIcp,
} from "../icp.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, "..", "dealframe.mjs");
const TEMPLATE_PATH = path.join(HERE, "..", "icp-template.json");
const FAKE_KEY = "df_live_test_fixture_not_a_real_key_0001";

let server;
let baseUrl;
let recordedCalls = [];
let fakeBalance = 15.2;
let fakeIcps = [{ id: "icp-existing-1", name: "Existing Persona", jobTitles: ["CTO"] }];

function mcpOk(id, payload) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [{ type: "text", text: JSON.stringify(payload) }],
    },
  };
}

before(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const send = (code, obj) => {
        res.writeHead(code, { "content-type": "application/json" });
        res.end(JSON.stringify(obj));
      };
      if (req.headers.authorization !== `Bearer ${FAKE_KEY}`) {
        return send(401, { error: "unauthorized" });
      }
      if (req.url.startsWith("/public-api/v1/accounts")) {
        recordedCalls.push({ kind: "rest", url: req.url });
        return send(200, { data: [{ id: "acc-1", name: "Acme Corp" }], meta: { page: 1, total: 1 } });
      }
      if (req.url === "/mcp-server" && req.method === "POST") {
        const rpc = JSON.parse(body);
        recordedCalls.push({ kind: "mcp", method: rpc.method, params: rpc.params });
        if (rpc.method === "tools/list") {
          return send(200, {
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              tools: [
                { name: "whoami", description: "Who these tools act as." },
                { name: "search_companies", description: "Costs actions. Search companies." },
                { name: "send_sequence_now", description: "Send email now." },
                { name: "brand_new_paid_tool", description: "Costs actions. Hypothetical new tool." },
              ],
            },
          });
        }
        if (rpc.method === "tools/call") {
          const { name, arguments: args } = rpc.params;
          if (name === "whoami") {
            return send(
              200,
              mcpOk(rpc.id, {
                data: {
                  user: { name: "Test User", email: "test@example.com" },
                  workspace: { name: "Example Org" },
                  key: { mode: "full_access", daily_action_cap: 25 },
                  actions: { balance: fakeBalance },
                },
              }),
            );
          }
          if (name === "get_action_balance") {
            return send(
              200,
              mcpOk(rpc.id, {
                data: {
                  balance: fakeBalance,
                  rate_card: [
                    { key: "leads.company_search", cost: 0.05, unit: "per company" },
                    { key: "icp.search", cost: 0.1, unit: "per person" },
                  ],
                },
              }),
            );
          }
          if (name === "list_icps") return send(200, mcpOk(rpc.id, { data: fakeIcps }));
          if (name === "create_icp") return send(200, mcpOk(rpc.id, { data: { id: "icp-new-1", ...args } }));
          if (name === "update_icp") return send(200, mcpOk(rpc.id, { data: { updated: true, ...args } }));
          if (name === "get_company_search_filters") {
            return send(200, mcpOk(rpc.id, { data: ["Software Development", "Computer Software"] }));
          }
          if (name === "search_people") {
            return send(
              200,
              mcpOk(rpc.id, {
                dry_run: Boolean(args.dry_run),
                estimated_cost: 0.3,
                data: args.dry_run ? [] : [{ name: "Pat Lead", title: "Head of Platform Engineering" }],
              }),
            );
          }
          if (name === "search_companies") {
            return send(
              200,
              mcpOk(rpc.id, {
                data: [{ name: "Northwind", website: "https://northwind.example" }],
              }),
            );
          }
          return send(200, mcpOk(rpc.id, { echoed: { name, args } }));
        }
      }
      return send(404, { error: "not found" });
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

function runCli(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      env: {
        PATH: process.env.PATH,
        DEALFRAME_MCP_URL: `${baseUrl}/mcp-server`,
        DEALFRAME_REST_URL: `${baseUrl}/public-api`,
        DEALFRAME_API_KEY: FAKE_KEY,
        ...env,
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

function makeTempDir() {
  return fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "df-test-"));
}

test("keyFromFile reads bare key and KEY=value lines while ignoring comments", () => {
  const dir = makeTempDir();
  try {
    const bare = path.join(dir, "bare.key");
    fs.writeFileSync(bare, "# comment\n\n  df_live_bare_123  \n");
    assert.equal(keyFromFile(bare), "df_live_bare_123");

    const kv = path.join(dir, "env.key");
    fs.writeFileSync(kv, 'export DEALFRAME_API_KEY="df_live_kv_456"\n');
    assert.equal(keyFromFile(kv), "df_live_kv_456");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("classifyTool separates free, paid, outbound, and unknown tools safely", () => {
  assert.equal(classifyTool("whoami"), "free");
  assert.equal(classifyTool("count_icp_matches"), "free");
  assert.equal(classifyTool("search_companies"), "paid");
  assert.equal(classifyTool("send_sequence_now"), "outbound");
  assert.equal(classifyTool("delete_account"), "outbound");
  assert.equal(classifyTool("brand_new_paid_tool", "Costs actions. Something new."), "paid");
  assert.equal(classifyTool("unrecognized_future_tool", ""), "unknown");
});

test("estimateActionCost computes company and people costs and returns 0 on dry_run", () => {
  assert.equal(estimateActionCost("search_companies", { limit: 20 }), 1);
  assert.equal(estimateActionCost("run_lead_list_search", { count: 20 }), 1.5);
  assert.equal(estimateActionCost("search_people", { limit: 5 }), 0.5);
  assert.equal(estimateActionCost("search_people", { limit: 5, dry_run: true }), 0);
});

test("client blocks outbound tools and paid tools unless explicitly enabled", async () => {
  recordedCalls = [];
  const client = new DealFrameClient({
    apiKey: FAKE_KEY,
    mcpUrl: `${baseUrl}/mcp-server`,
    restUrl: `${baseUrl}/public-api`,
  });

  await assert.rejects(
    () => client.mcpCall("send_sequence_now", { sequence_id: "seq-1" }),
    (err) => err instanceof DealFrameGuardError && err.code === "OUTBOUND_BLOCKED",
  );
  await assert.rejects(
    () => client.mcpCall("search_companies", { filters: {}, limit: 10 }),
    (err) => err instanceof DealFrameGuardError && err.code === "SPEND_BLOCKED",
  );
  assert.equal(recordedCalls.length, 0);

  // REST GET works with the same key.
  const rest = await client.restGet("/v1/accounts");
  assert.equal(rest.data.length, 1);
});

test("CLI whoami, tools, and filters work against fake MCP server", async () => {
  recordedCalls = [];
  const w = await runCli(["whoami"]);
  assert.equal(w.status, 0, w.stderr);
  assert.equal(JSON.parse(w.stdout).data.workspace.name, "Example Org");
  assert.ok(!w.stdout.includes(FAKE_KEY));

  const t = await runCli(["tools", "--tier", "paid"]);
  assert.equal(t.status, 0, t.stderr);
  const toolsJson = JSON.parse(t.stdout);
  assert.deepEqual(
    toolsJson.tools.map((x) => x.name),
    ["search_companies", "brand_new_paid_tool"],
  );

  const f = await runCli(["filters", "industry", "soft"]);
  assert.equal(f.status, 0, f.stderr);
  assert.deepEqual(JSON.parse(f.stdout).data, ["Software Development", "Computer Software"]);
});

test("CLI search-people defaults to dry_run=true and enforces --max-actions on --spend", async () => {
  recordedCalls = [];
  const dry = await runCli(["search-people", "--domain", "example.com", "--titles", "Head of Platform Engineering", "--limit", "5"]);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(JSON.parse(dry.stdout).dry_run, true);

  const capped = await runCli([
    "search-people",
    "--domain",
    "example.com",
    "--titles",
    "Head of Platform Engineering",
    "--limit",
    "10",
    "--spend",
    "--max-actions",
    "0.5",
  ]);
  assert.equal(capped.status, 2);
  assert.match(capped.stderr, /BUDGET_EXCEEDED/);

  const spent = await runCli([
    "search-people",
    "--domain",
    "example.com",
    "--titles",
    "Head of Platform Engineering",
    "--limit",
    "5",
    "--spend",
    "--max-actions",
    "1",
  ]);
  assert.equal(spent.status, 0, spent.stderr);
  assert.equal(JSON.parse(spent.stdout).dry_run, false);
});

test("CLI search-companies previews cost by default and runs with --spend", async () => {
  recordedCalls = [];
  const preview = await runCli(["search-companies", "--icp", TEMPLATE_PATH, "--limit", "20"]);
  assert.equal(preview.status, 0, preview.stderr);
  const p = JSON.parse(preview.stdout);
  assert.equal(p.dry_run, true);
  assert.equal(p.estimated_actions, 1);
  assert.equal(
    recordedCalls.some((c) => c.params?.name === "search_companies"),
    false,
  );

  const live = await runCli(["search-companies", "--icp", TEMPLATE_PATH, "--limit", "10", "--spend", "--max-actions", "1"]);
  assert.equal(live.status, 0, live.stderr);
  assert.equal(JSON.parse(live.stdout).data[0].name, "Northwind");
});

test("CLI icps push previews diff by default and creates only with --apply", async () => {
  recordedCalls = [];
  const preview = await runCli(["icps", "push", TEMPLATE_PATH]);
  assert.equal(preview.status, 0, preview.stderr);
  const p = JSON.parse(preview.stdout);
  assert.equal(p.dry_run, true);
  assert.equal(p.plan[0].action, "create");
  assert.equal(
    recordedCalls.some((c) => c.params?.name === "create_icp"),
    false,
  );

  const apply = await runCli(["icps", "push", TEMPLATE_PATH, "--apply"]);
  assert.equal(apply.status, 0, apply.stderr);
  const a = JSON.parse(apply.stdout);
  assert.equal(a.dry_run, false);
  assert.equal(a.applied[0].action, "create");
});

test("CLI call refuses outbound tools with exit code 2", async () => {
  const res = await runCli(["call", "activate_nurture_sequence", "--args", '{"id":"seq-1"}', "--spend"]);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /OUTBOUND_BLOCKED/);
});

test("ICP template validates, maps to DealFrame payloads/filters, and filters noise cleanly", () => {
  const spec = JSON.parse(fs.readFileSync(TEMPLATE_PATH, "utf8"));
  const v = validateIcp(spec);
  assert.equal(v.valid, true, v.errors.join("; "));

  const payloads = toDealFrameIcpPayloads(spec);
  assert.equal(payloads.length, 1);
  assert.ok(payloads[0].excludedTitles.includes("recruiter"));

  const filters = toCompanySearchFilters(spec);
  assert.equal(filters.employeeCount, undefined);
  assert.deepEqual(filters.size, ["201-500", "501-1000"]);

  const candidates = [
    {
      id: "c1",
      name: "Jordan Rivera",
      title: "Head of Platform Engineering",
      seniority: "head",
      company: "Northwind Bank",
      domain: "northwind.example",
      industry: "Financial Services",
      employeeCount: 450,
      techStack: ["GitHub Enterprise"],
      signals: ["Hiring DevEx engineers"],
    },
    {
      id: "c2",
      name: "Alex Recruiter",
      title: "Senior Technical Recruiter",
      company: "TalentCo",
      domain: "talentco.example",
      industry: "Staffing and Recruiting",
    },
    {
      id: "c3",
      name: "Sam Scam",
      title: "Head of Platform Engineering",
      company: "Shady LLC",
      status: "scam",
    },
    {
      id: "c4",
      name: "Casey Hiring",
      title: "VP of Platform Engineering",
      company: "Dream Employer Inc",
      relationship: "prospective_employer",
    },
    {
      id: "c5",
      name: "Morgan Loose",
      title: "Office Manager",
      company: "Random Bakery",
      industry: "Food & Beverage",
      notes: "uses software",
    },
  ];

  const report = qualifyCandidates(spec, candidates);
  assert.equal(report.verdict, "ok");
  assert.equal(report.matched.length, 1);
  assert.equal(report.matched[0].id, "c1");
  assert.ok(report.matched[0].score >= 80);
  assert.equal(report.rejected.length, 4);

  const byId = Object.fromEntries(report.rejected.map((r) => [r.id, r.reasons]));
  assert.ok(byId.c2.includes("recruiter_or_noise_title"));
  assert.ok(byId.c3.includes("flagged_scam_or_do_not_contact"));
  assert.ok(byId.c4.includes("prospective_employer_or_job_contact"));
  assert.ok(byId.c5.includes("below_min_score"));
});

test("qualify returns explicit nothing_fits verdict when all candidates fail (CLI --strict exits 3)", async () => {
  const dir = makeTempDir();
  try {
    const input = path.join(dir, "noise.json");
    fs.writeFileSync(
      input,
      JSON.stringify([
        { id: "r1", name: "Pat Sourcer", title: "Talent Acquisition Partner", company: "StaffCo" },
        { id: "r2", name: "Taylor Loose", title: "Account Executive", company: "OtherCo", industry: "Software Development" },
      ]),
    );
    const nonStrict = await runCli(["qualify", TEMPLATE_PATH, "--input", input], { DEALFRAME_API_KEY: "" });
    assert.equal(nonStrict.status, 0, nonStrict.stderr);
    const parsed = JSON.parse(nonStrict.stdout);
    assert.equal(parsed.verdict, "nothing_fits");
    assert.equal(parsed.matched.length, 0);

    const strict = await runCli(["qualify", TEMPLATE_PATH, "--input", input, "--strict"], { DEALFRAME_API_KEY: "" });
    assert.equal(strict.status, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("qualify rejects a company whose employee band is outside the ICP", () => {
  const spec = JSON.parse(fs.readFileSync(TEMPLATE_PATH, "utf8"));
  const row = { title: "Head of Platform Engineering", industry: "Financial Services", company: "Example", domain: "a.example" };
  const reasonsFor = (employeeRange) => JSON.stringify(qualifyCandidates(spec, [{ ...row, employeeRange }]));
  assert.match(reasonsFor("1-10"), /company_too_small/);
  assert.match(reasonsFor("10001+"), /company_too_large/);
  assert.doesNotMatch(reasonsFor("201-500"), /company_too_(small|large)/);
});

test("lead-list runs get a longer time limit than other tools", async () => {
  const delays = [];
  const realSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...rest) => (delays.push(ms), realSetTimeout(fn, ms, ...rest));
  try {
    const fetchImpl = async () => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} }));
    const client = new DealFrameClient({ apiKey: "test", fetchImpl });
    await client.mcpCall("get_lead_list", {});
    await client.mcpCall("run_lead_list_search", { count: 1 }, { spend: true, maxActions: 1 });
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  assert.ok(delays.includes(30000) && delays.includes(180000), String(delays));
});
