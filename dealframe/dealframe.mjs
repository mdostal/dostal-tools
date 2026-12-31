#!/usr/bin/env node
// DealFrame CLI for ICP prospecting & buyer qualification (zero dependencies, Node 20+).
// Paid tools preview by default; outbound sends and destructive deletes are blocked.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DealFrameClient, DealFrameGuardError, resolveApiKey } from "./client.mjs";
import { qualifyCandidates, toCompanySearchFilters, toDealFrameIcpPayloads, validateIcp } from "./icp.mjs";

const USAGE = `Usage: node dealframe/dealframe.mjs <command> [options]

Free inspection commands (0 actions):
  whoami                                       Show API key identity, workspace, cap, balance
  balance                                      Show workspace action balance and rate card
  summary                                      Show workspace counts (accounts, contacts, lists)
  tools [--filter <q>] [--tier free|paid|outbound]
                                               List live DealFrame MCP tools by safety tier
  filters <industry|city|region|topics|techStack> <query>
                                               Look up canonical company-search filter values
  accounts [--stage <s>] [--search <q>]        List workspace accounts
  contacts [--account <uuid>]                  List workspace contacts
  lists                                        List saved company lists
  list <list-id>                               Inspect one saved company list
  excluded                                     List excluded company domains

ICP commands:
  icps list                                    List workspace ICPs (free)
  icps validate <icp.json>                     Validate an ICP spec offline (free, no key)
  icps suggest-titles <role>                   Ask DealFrame for role title variants (free)
  icps push <icp.json> [--apply]               Preview (default) or sync ICP personas to DealFrame
  icps preview --account <uuid>                Count ICP matches at one account (free)

Offline qualification (free, no key):
  qualify <icp.json> --input <candidates.json> [--out <report.json>] [--strict]
                                               Filter noise and score candidates; emits "nothing_fits" if empty

Metered search (dry-run / preview by default; requires --spend to use actions):
  search-people --domain <dom> [--titles <a,b>] [--seniority <a,b>] [--limit 10] [--spend --max-actions <N>]
  search-companies --icp <icp.json> [--limit 20] [--spend --max-actions <N>]

Generic MCP escape hatch (still enforces paid/outbound guards):
  call <tool-name> [--args '<json>'] [--spend --max-actions <N>]

Auth: set DEALFRAME_API_KEY_FILE (preferred) or DEALFRAME_API_KEY.
`;

function parseFlags(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      pos.push(a);
      continue;
    }
    const key = a.slice(2);
    if (["spend", "apply", "strict", "help", "compact"].includes(key)) {
      flags[key] = true;
    } else if (i + 1 < argv.length) {
      flags[key] = argv[++i];
    } else {
      throw new Error(`Flag --${key} requires a value.`);
    }
  }
  return { pos, flags };
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function printJson(obj, compact = false) {
  process.stdout.write(`${JSON.stringify(obj, null, compact ? 0 : 2)}\n`);
}

function makeClient(flags) {
  const apiKey = resolveApiKey(process.env);
  return new DealFrameClient({
    apiKey,
    allowSpend: Boolean(flags.spend),
    maxActions: flags["max-actions"] ? Number(flags["max-actions"]) : 0,
  });
}

function extractCandidates(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.candidates)) return data.candidates;
  if (Array.isArray(data?.contacts)) return data.contacts;
  if (Array.isArray(data?.people)) return data.people;
  if (Array.isArray(data?.accounts)) return data.accounts;
  throw new Error("Input JSON must be an array or an object with a data/candidates/contacts/people/accounts array.");
}

export async function runCli(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    process.stdout.write(USAGE);
    return 0;
  }

  const { pos, flags } = parseFlags(argv);
  const cmd = pos[0];

  if (cmd === "icps" && pos[1] === "validate") {
    if (!pos[2]) throw new Error("Usage: icps validate <icp.json>");
    const spec = readJson(pos[2]);
    const result = validateIcp(spec);
    printJson(result, flags.compact);
    return result.valid ? 0 : 3;
  }

  if (cmd === "qualify") {
    if (!pos[1] || !flags.input) throw new Error("Usage: qualify <icp.json> --input <candidates.json> [--out <file>] [--strict]");
    const spec = readJson(pos[1]);
    const raw = readJson(flags.input);
    const report = qualifyCandidates(spec, extractCandidates(raw));
    if (flags.out) {
      fs.mkdirSync(path.dirname(path.resolve(flags.out)), { recursive: true });
      fs.writeFileSync(flags.out, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    }
    printJson(report, flags.compact);
    if (flags.strict && report.verdict !== "ok") return 3;
    return 0;
  }

  const client = makeClient(flags);

  if (cmd === "whoami") {
    printJson(await client.whoami(), flags.compact);
    return 0;
  }
  if (cmd === "balance") {
    printJson(await client.getActionBalance(), flags.compact);
    return 0;
  }
  if (cmd === "summary") {
    printJson(await client.getWorkspaceSummary(), flags.compact);
    return 0;
  }
  if (cmd === "tools") {
    let tools = await client.listTools();
    if (flags.tier) tools = tools.filter((t) => t.tier === flags.tier);
    if (flags.filter) {
      const q = flags.filter.toLowerCase();
      tools = tools.filter((t) => t.name.toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q));
    }
    printJson(
      {
        count: tools.length,
        tools: tools.map((t) => ({ name: t.name, tier: t.tier, description: (t.description || "").slice(0, 140) })),
      },
      flags.compact,
    );
    return 0;
  }
  if (cmd === "filters") {
    if (!pos[1] || !pos[2]) throw new Error("Usage: filters <industry|city|region|topics|techStack> <query>");
    printJson(await client.getCompanySearchFilters(pos[1], pos[2]), flags.compact);
    return 0;
  }
  if (cmd === "accounts") {
    const params = {};
    if (flags.stage) params.stage = flags.stage;
    if (flags.search) params.search = flags.search;
    if (flags["per-page"]) params.per_page = Number(flags["per-page"]);
    printJson(await client.listAccounts(params), flags.compact);
    return 0;
  }
  if (cmd === "contacts") {
    const params = {};
    if (flags.account) params.account_id = flags.account;
    if (flags["per-page"]) params.per_page = Number(flags["per-page"]);
    printJson(await client.listContacts(params), flags.compact);
    return 0;
  }
  if (cmd === "lists") {
    printJson(await client.listLeadLists({}), flags.compact);
    return 0;
  }
  if (cmd === "list") {
    if (!pos[1]) throw new Error("Usage: list <list-id>");
    printJson(await client.getLeadList(pos[1]), flags.compact);
    return 0;
  }
  if (cmd === "excluded") {
    printJson(await client.listExcludedCompanies(), flags.compact);
    return 0;
  }

  if (cmd === "icps") {
    const sub = pos[1];
    if (sub === "list") {
      printJson(await client.listIcps(), flags.compact);
      return 0;
    }
    if (sub === "suggest-titles") {
      if (!pos[2]) throw new Error("Usage: icps suggest-titles <role>");
      printJson(await client.suggestIcpTitles(pos.slice(2).join(" ")), flags.compact);
      return 0;
    }
    if (sub === "preview") {
      if (!flags.account) throw new Error("Usage: icps preview --account <account-uuid>");
      printJson(await client.countIcpMatches(flags.account), flags.compact);
      return 0;
    }
    if (sub === "push") {
      if (!pos[2]) throw new Error("Usage: icps push <icp.json> [--apply]");
      const spec = readJson(pos[2]);
      const payloads = toDealFrameIcpPayloads(spec);
      const existingResp = await client.listIcps();
      const existingList = Array.isArray(existingResp?.data) ? existingResp.data : Array.isArray(existingResp) ? existingResp : [];
      const byName = new Map(existingList.map((e) => [String(e.name || "").trim().toLowerCase(), e]));
      const plan = payloads.map((payload) => {
        const match = byName.get(payload.name.trim().toLowerCase());
        return { action: match ? "update" : "create", existingId: match?.id ?? null, payload };
      });
      if (!flags.apply) {
        printJson({ dry_run: true, plan, message: "Preview only. Pass --apply to sync ICPs to DealFrame." }, flags.compact);
        return 0;
      }
      const applied = [];
      for (const step of plan) {
        const res = step.action === "update"
          ? await client.updateIcp(step.existingId, step.payload)
          : await client.createIcp(step.payload);
        applied.push({ action: step.action, name: step.payload.name, result: res });
      }
      printJson({ dry_run: false, applied }, flags.compact);
      return 0;
    }
    throw new Error(`Unknown icps subcommand: ${sub || "(none)"}`);
  }

  if (cmd === "search-people") {
    if (!flags.domain) throw new Error("Usage: search-people --domain <domain> [--titles <a,b>] [--seniority <a,b>] [--limit 10] [--spend --max-actions <N>]");
    const params = { domain: flags.domain };
    if (flags.titles) params.titles = flags.titles.split(",").map((s) => s.trim()).filter(Boolean);
    if (flags.seniority) params.seniority = flags.seniority.split(",").map((s) => s.trim()).filter(Boolean);
    if (flags.limit) params.limit = Number(flags.limit);
    const res = await client.searchPeople(params, {
      spend: Boolean(flags.spend),
      maxActions: flags["max-actions"] ? Number(flags["max-actions"]) : undefined,
    });
    printJson(res, flags.compact);
    return 0;
  }

  if (cmd === "search-companies") {
    if (!flags.icp) throw new Error("Usage: search-companies --icp <icp.json> [--limit 20] [--spend --max-actions <N>]");
    const spec = readJson(flags.icp);
    const check = validateIcp(spec);
    if (!check.valid) throw new Error(`Invalid ICP spec: ${check.errors.join(" ")}`);
    const params = {
      filters: toCompanySearchFilters(spec),
      limit: flags.limit ? Number(flags.limit) : 20,
    };
    const res = await client.searchCompanies(params, {
      spend: Boolean(flags.spend),
      maxActions: flags["max-actions"] ? Number(flags["max-actions"]) : undefined,
    });
    printJson(res, flags.compact);
    return 0;
  }

  if (cmd === "call") {
    if (!pos[1]) throw new Error("Usage: call <tool-name> [--args '<json>'] [--spend --max-actions <N>]");
    const args = flags.args ? JSON.parse(flags.args) : {};
    const res = await client.mcpCall(pos[1], args, {
      spend: Boolean(flags.spend),
      maxActions: flags["max-actions"] ? Number(flags["max-actions"]) : undefined,
    });
    printJson(res, flags.compact);
    return 0;
  }

  throw new Error(`Unknown command: ${cmd}. Run with --help for usage.`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  runCli().then(
    (code) => process.exit(code),
    (err) => {
      if (err instanceof DealFrameGuardError) {
        process.stderr.write(`GUARD [${err.code}]: ${err.message}\n`);
        process.exit(2);
      }
      process.stderr.write(`ERROR: ${err.message}\n`);
      process.exit(1);
    },
  );
}
