// Zero-dependency DealFrame v2.4.0 client (MCP JSON-RPC 2.0 + REST API) with safety guardrails.
// Node 20+ (built-in fetch). Never logs or writes API keys.
import fs from "node:fs";

export const DEFAULT_MCP_URL = "https://api.dealframe.ai/functions/v1/mcp-server";
export const DEFAULT_REST_URL = "https://api.dealframe.ai/functions/v1/public-api";

export const OUTBOUND_OR_DESTRUCTIVE_TOOLS = new Set([
  "activate_nurture_sequence",
  "add_lead_people_to_cadence",
  "add_to_campaign",
  "close_deal",
  "delete_account",
  "delete_connection",
  "delete_contact",
  "delete_icp",
  "delete_interaction",
  "delete_lead_list",
  "delete_nurture_sequence",
  "delete_sequence_step",
  "enroll_in_cadence_template",
  "send_sequence_now",
  "send_slack_digest",
  "set_meeting",
  "start_call",
  "start_calling_list",
  "update_meeting_status",
  "update_org",
]);

export const PAID_TOOLS = new Set([
  "add_lead_companies_to_pipeline",
  "analyze_interaction",
  "build_org_map",
  "check_do_not_call",
  "enrich_contact",
  "enrich_lead_people",
  "fill_call_list_from_company_list",
  "find_lead_people",
  "generate_account_intelligence",
  "generate_account_signals",
  "generate_contact_signals",
  "generate_conversation_hooks",
  "generate_intel_digest",
  "generate_meeting_prep",
  "generate_nurture_sequence_ai",
  "pull_icp_contacts",
  "research_account",
  "run_lead_list_search",
  "search_companies",
  "search_local_businesses",
  "search_people",
]);

export const FREE_TOOLS = new Set([
  "ask_account",
  "ask_workspace",
  "cancel_nurture_sequence",
  "count_icp_matches",
  "create_account",
  "create_connection",
  "create_contact",
  "create_icp",
  "create_interaction",
  "create_nurture_sequence",
  "end_call",
  "exclude_company",
  "find_lookalike_companies",
  "get_account",
  "get_account_intelligence",
  "get_account_monitoring",
  "get_account_signals",
  "get_action_balance",
  "get_availability",
  "get_call",
  "get_campaign",
  "get_company_search_filters",
  "get_contact",
  "get_contact_insights",
  "get_contact_monitoring",
  "get_contact_signals",
  "get_discovery_settings",
  "get_intel_digest",
  "get_interaction",
  "get_lead_list",
  "get_meeting",
  "get_nurture_sequence",
  "get_org",
  "get_phone_status",
  "get_workspace_summary",
  "list_accounts",
  "list_cadence_templates",
  "list_call_lists",
  "list_calls",
  "list_campaigns",
  "list_connections",
  "list_contacts",
  "list_excluded_companies",
  "list_icps",
  "list_intel_digests",
  "list_interactions",
  "list_lead_lists",
  "list_lead_people",
  "list_meetings",
  "list_my_integrations",
  "list_nurture_sequences",
  "list_sequence_steps",
  "list_signals",
  "list_team_members",
  "log_call_outcome",
  "pause_nurture_sequence",
  "refine_lead_list",
  "remove_company_exclusion",
  "remove_lead_person",
  "reopen_deal",
  "set_account_monitoring",
  "set_contact_monitoring",
  "show_account",
  "show_pipeline",
  "start_call_list",
  "start_lead_list",
  "suggest_icp_titles",
  "turn_lead_list_into_call_list",
  "update_account",
  "update_connection",
  "update_contact",
  "update_discovery_settings",
  "update_icp",
  "update_interaction",
  "update_lead_company",
  "update_lead_list",
  "update_lead_person",
  "update_nurture_sequence",
  "update_sequence_step",
  "upload_call_list",
  "whoami",
]);

export const DEFAULT_UNIT_COSTS = {
  search_companies: 0.05,
  search_local_businesses: 0.05,
  run_lead_list_search: 0.05,
  search_people: 0.1,
  pull_icp_contacts: 0.1,
  enrich_contact: 1.0,
  enrich_lead_people: 1.0,
  check_do_not_call: 0.2,
  generate_conversation_hooks: 0.5,
};

export class DealFrameGuardError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = "DealFrameGuardError";
    this.code = code;
    this.details = details;
  }
}

export class DealFrameApiError extends Error {
  constructor(message, { status = 0, body = null } = {}) {
    super(message);
    this.name = "DealFrameApiError";
    this.status = status;
    this.body = body;
  }
}

export function keyFromFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const m = trimmed.match(/^(?:export\s+)?DEALFRAME_API_KEY\s*=\s*(.+)$/);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
    return trimmed;
  }
  return "";
}

export function resolveApiKey(env = process.env) {
  if (env.DEALFRAME_API_KEY_FILE) {
    const key = keyFromFile(env.DEALFRAME_API_KEY_FILE);
    if (!key) throw new Error(`No API key found in DEALFRAME_API_KEY_FILE (${env.DEALFRAME_API_KEY_FILE}).`);
    return key;
  }
  if (env.DEALFRAME_API_KEY) return env.DEALFRAME_API_KEY.trim();
  throw new Error("Set DEALFRAME_API_KEY_FILE (preferred) or DEALFRAME_API_KEY.");
}

export function classifyTool(name, description = "") {
  if (OUTBOUND_OR_DESTRUCTIVE_TOOLS.has(name)) return "outbound";
  if (PAID_TOOLS.has(name)) return "paid";
  if (/^\s*costs actions\b/i.test(description)) return "paid";
  if (FREE_TOOLS.has(name)) return "free";
  return "unknown";
}

// DealFrame documents 30 to 90 seconds for these. Giving up early still spends the actions.
export const SLOW_TOOL_TIMEOUT_MS = { run_lead_list_search: 180000 };

export function estimateActionCost(toolName, args = {}, rateCard = null) {
  if (args && args.dry_run === true) return 0;
  const lookup = (key, fallback) => {
    if (Array.isArray(rateCard)) {
      const hit = rateCard.find((r) => r && r.key === key && typeof r.cost === "number");
      if (hit) return hit.cost;
    }
    return fallback;
  };
  if (toolName === "search_companies" || toolName === "run_lead_list_search") {
    const count = Number(args.limit ?? args.count ?? 25);
    // A lead-list run also charges for companies it fetches and then replaces: 20 asked for cost 1.3, not 1.
    const overhead = toolName === "run_lead_list_search" ? 1.5 : 1;
    return Number((count * overhead * lookup("leads.company_search", DEFAULT_UNIT_COSTS.search_companies)).toFixed(4));
  }
  if (toolName === "search_local_businesses") {
    const count = Number(args.limit ?? 25);
    return Number((count * lookup("leads.local_search", DEFAULT_UNIT_COSTS.search_local_businesses)).toFixed(4));
  }
  if (toolName === "search_people") {
    const count = Number(args.limit ?? 10);
    return Number((count * lookup("icp.search", DEFAULT_UNIT_COSTS.search_people)).toFixed(4));
  }
  if (toolName in DEFAULT_UNIT_COSTS) return DEFAULT_UNIT_COSTS[toolName];
  return null;
}

function parseSseOrJson(text) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return JSON.parse(trimmed);
  const dataLines = trimmed
    .split(/\r?\n/)
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice(5).trim())
    .filter(Boolean);
  if (dataLines.length) return JSON.parse(dataLines[dataLines.length - 1]);
  throw new Error(`Unexpected non-JSON response: ${trimmed.slice(0, 200)}`);
}

function unwrapMcpResult(result) {
  if (!result || typeof result !== "object") return result;
  if (Array.isArray(result.content)) {
    const textPart = result.content.find((c) => c && c.type === "text" && typeof c.text === "string");
    if (textPart) {
      try {
        return JSON.parse(textPart.text);
      } catch {
        return { text: textPart.text };
      }
    }
  }
  return result;
}

export class DealFrameClient {
  constructor({
    apiKey,
    mcpUrl = process.env.DEALFRAME_MCP_URL || DEFAULT_MCP_URL,
    restUrl = process.env.DEALFRAME_REST_URL || DEFAULT_REST_URL,
    allowSpend = false,
    maxActions = 0,
    allowOutbound = false,
    fetchImpl = globalThis.fetch,
    timeoutMs = 30000,
  } = {}) {
    if (!apiKey) throw new Error("DealFrameClient requires an apiKey.");
    this.apiKey = apiKey;
    this.mcpUrl = mcpUrl.replace(/\/+$/, "");
    this.restUrl = restUrl.replace(/\/+$/, "");
    this.allowSpend = Boolean(allowSpend);
    this.maxActions = Number(maxActions || 0);
    this.allowOutbound = Boolean(allowOutbound);
    this.fetch = fetchImpl;
    this.timeoutMs = timeoutMs;
    this._rpcId = 1;
  }

  async _rpc(method, params = {}, timeoutMs = this.timeoutMs) {
    const id = this._rpcId++;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await this.fetch(this.mcpUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
        signal: controller.signal,
      });
      const text = await resp.text();
      if (!resp.ok) {
        throw new DealFrameApiError(`DealFrame MCP HTTP ${resp.status}: ${text.slice(0, 300)}`, {
          status: resp.status,
          body: text.slice(0, 500),
        });
      }
      const parsed = parseSseOrJson(text);
      if (parsed && parsed.error) {
        throw new DealFrameApiError(
          `DealFrame MCP error ${parsed.error.code ?? ""}: ${parsed.error.message ?? JSON.stringify(parsed.error)}`,
          { status: resp.status, body: parsed.error },
        );
      }
      return parsed?.result;
    } finally {
      clearTimeout(timer);
    }
  }

  async restGet(endpointPath, query = {}) {
    const url = new URL(`${this.restUrl}/${endpointPath.replace(/^\/+/, "")}`);
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const resp = await this.fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });
      const text = await resp.text();
      if (!resp.ok) {
        throw new DealFrameApiError(`DealFrame REST HTTP ${resp.status}: ${text.slice(0, 300)}`, {
          status: resp.status,
          body: text.slice(0, 500),
        });
      }
      return text ? JSON.parse(text) : null;
    } finally {
      clearTimeout(timer);
    }
  }

  async listTools() {
    const res = await this._rpc("tools/list", {});
    const tools = Array.isArray(res?.tools) ? res.tools : [];
    return tools.map((t) => ({
      ...t,
      tier: classifyTool(t.name, t.description || ""),
    }));
  }

  async mcpCall(name, args = {}, { spend = false, maxActions, estimatedCost, allowOutbound = false } = {}) {
    const tier = classifyTool(name);
    const isDryRun = args && args.dry_run === true;

    if (tier === "outbound" && !(allowOutbound || this.allowOutbound)) {
      throw new DealFrameGuardError(
        "OUTBOUND_BLOCKED",
        `Tool "${name}" is blocked by default (outbound or destructive). Approve and send manually or opt in explicitly.`,
        { tool: name, tier },
      );
    }

    if ((tier === "paid" || tier === "unknown") && !isDryRun) {
      const spendEnabled = Boolean(spend || this.allowSpend);
      if (!spendEnabled) {
        throw new DealFrameGuardError(
          "SPEND_BLOCKED",
          `Tool "${name}" (${tier}) may spend DealFrame actions. Pass --spend (and --max-actions <N>) after previewing.`,
          { tool: name, tier, estimatedCost: estimatedCost ?? estimateActionCost(name, args) },
        );
      }
      const cap = maxActions !== undefined ? Number(maxActions) : this.maxActions;
      const cost = estimatedCost !== undefined ? estimatedCost : estimateActionCost(name, args);
      if (cap > 0 && cost !== null && cost > cap) {
        throw new DealFrameGuardError(
          "BUDGET_EXCEEDED",
          `Estimated cost (${cost} actions) for "${name}" exceeds maxActions cap (${cap}).`,
          { tool: name, estimatedCost: cost, maxActions: cap },
        );
      }
    }

    const raw = await this._rpc(
      "tools/call",
      { name, arguments: args },
      Math.max(this.timeoutMs, SLOW_TOOL_TIMEOUT_MS[name] ?? 0),
    );
    const unwrapped = unwrapMcpResult(raw);
    if (raw && raw.isError) {
      const msg = typeof unwrapped === "string" ? unwrapped : unwrapped?.text || JSON.stringify(unwrapped);
      throw new DealFrameApiError(`DealFrame tool "${name}" failed: ${msg}`, { body: unwrapped });
    }
    return unwrapped;
  }

  whoami() {
    return this.mcpCall("whoami", {});
  }

  getActionBalance() {
    return this.mcpCall("get_action_balance", {});
  }

  getWorkspaceSummary() {
    return this.mcpCall("get_workspace_summary", {});
  }

  listIcps() {
    return this.mcpCall("list_icps", {});
  }

  createIcp(payload) {
    return this.mcpCall("create_icp", payload);
  }

  updateIcp(id, payload) {
    return this.mcpCall("update_icp", { id, ...payload });
  }

  suggestIcpTitles(role) {
    return this.mcpCall("suggest_icp_titles", { role });
  }

  countIcpMatches(accountId) {
    return this.mcpCall("count_icp_matches", { account_id: accountId });
  }

  getCompanySearchFilters(filter, q) {
    return this.mcpCall("get_company_search_filters", { filter, q });
  }

  listAccounts(params = {}) {
    return this.mcpCall("list_accounts", params);
  }

  listContacts(params = {}) {
    return this.mcpCall("list_contacts", params);
  }

  listLeadLists(params = {}) {
    return this.mcpCall("list_lead_lists", params);
  }

  getLeadList(listId, params = {}) {
    return this.mcpCall("get_lead_list", { list_id: listId, ...params });
  }

  listLeadPeople(listId, params = {}) {
    return this.mcpCall("list_lead_people", { list_id: listId, ...params });
  }

  listExcludedCompanies() {
    return this.mcpCall("list_excluded_companies", {});
  }

  startLeadList(message, name) {
    return this.mcpCall("start_lead_list", name ? { message, name } : { message });
  }

  refineLeadList(listId, message) {
    return this.mcpCall("refine_lead_list", { list_id: listId, message });
  }

  async searchPeople(params, { spend = false, maxActions } = {}) {
    const payload = { ...params, dry_run: !spend };
    if (!spend) return this.mcpCall("search_people", payload);
    const balance = await this.getActionBalance();
    const rateCard = balance?.data?.rate_card || null;
    const cost = estimateActionCost("search_people", payload, rateCard);
    const avail = balance?.data?.balance;
    if (typeof avail === "number" && cost !== null && cost > avail) {
      throw new DealFrameGuardError(
        "INSUFFICIENT_BALANCE",
        `Estimated cost (${cost} actions) exceeds workspace balance (${avail}).`,
        { estimatedCost: cost, balance: avail },
      );
    }
    return this.mcpCall("search_people", payload, { spend: true, maxActions, estimatedCost: cost });
  }

  async searchCompanies(params, { spend = false, maxActions } = {}) {
    const balance = await this.getActionBalance();
    const rateCard = balance?.data?.rate_card || null;
    const avail = balance?.data?.balance;
    const cost = estimateActionCost("search_companies", params, rateCard);
    if (!spend) {
      return {
        dry_run: true,
        tool: "search_companies",
        params,
        estimated_actions: cost,
        workspace_balance: avail ?? null,
        message: "Preview only. Pass --spend (and --max-actions) to run search_companies.",
      };
    }
    if (typeof avail === "number" && cost !== null && cost > avail) {
      throw new DealFrameGuardError(
        "INSUFFICIENT_BALANCE",
        `Estimated cost (${cost} actions) exceeds workspace balance (${avail}).`,
        { estimatedCost: cost, balance: avail },
      );
    }
    return this.mcpCall("search_companies", params, { spend: true, maxActions, estimatedCost: cost });
  }
}
