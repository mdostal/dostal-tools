# dealframe

**Safe DealFrame client, CLI, and offline ICP qualification engine.** Connect to DealFrame's live MCP server
(`https://api.dealframe.ai/functions/v1/mcp-server`) and REST API (`https://api.dealframe.ai/functions/v1/public-api`),
define Ideal Customer Profiles (ICPs) separate from job searches, preview action costs before spending, and strip
recruiter/off-ICP noise with an explicit `"nothing_fits"` verdict when no candidate qualifies. Zero dependencies;
Node 20 or newer.

```sh
export DEALFRAME_API_KEY_FILE=/path/to/key-file   # bare key or DEALFRAME_API_KEY=... line
node dealframe/dealframe.mjs whoami
node dealframe/dealframe.mjs balance
node dealframe/dealframe.mjs icps validate dealframe/icp-template.json
node dealframe/dealframe.mjs qualify dealframe/icp-template.json --input candidates.json
```

Start from [`icp-template.json`](icp-template.json) and read the
[icp-prospecting skill](../skills/icp-prospecting/SKILL.md) for the full loop.

## Safety model

Every DealFrame MCP tool falls into one of three tiers in [`client.mjs`](client.mjs):

| Tier | Examples | Default behavior |
|---|---|---|
| `free` | `whoami`, `get_action_balance`, `list_icps`, `count_icp_matches`, `get_company_search_filters`, `start_lead_list` | Runs immediately (0 actions). |
| `paid` | `search_companies`, `search_people`, `run_lead_list_search`, `pull_icp_contacts`, `enrich_contact` | **Preview / dry-run only.** Requires `--spend` (and checks `--max-actions` and live workspace balance). |
| `outbound` | `send_sequence_now`, `activate_nurture_sequence`, `add_to_campaign`, `start_call`, `delete_*` | **Hard-blocked** in the CLI. Review and approve any real send yourself. |

Unknown tools fail closed (treated like `paid`) so newly added metered endpoints never spend actions by accident.

## Commands

| Command | Cost | What it does |
|---|---|---|
| `whoami` | Free | Verifies the key, workspace, daily action cap, and balance. |
| `balance` | Free | Prints remaining balance, renewal/trial date, and live rate card. |
| `summary` | Free | Workspace headline counts. |
| `tools [--filter <q>] [--tier free\|paid\|outbound]` | Free | Lists live MCP tools grouped by safety tier. |
| `filters <industry\|city\|region\|topics\|techStack> <q>` | Free | Resolves canonical DealFrame company-search filter values. |
| `icps list` | Free | Lists ICPs stored in the workspace. |
| `icps validate <icp.json>` | Free (offline) | Validates a local ICP spec; no key or network needed. |
| `icps suggest-titles <role>` | Free | Asks DealFrame for title variants for a role. |
| `icps push <icp.json> [--apply]` | Free | Previews create/update diff; writes only with `--apply`. |
| `icps preview --account <uuid>` | Free | Counts ICP matches at an account before spending actions. |
| `qualify <icp.json> --input <file.json> [--out <report.json>] [--strict]` | Free (offline) | Drops recruiters, staffing/scam records, prospective employers, open-conversation conflicts, and weak matches; returns `verdict: "ok"` or `"nothing_fits"`. |
| `search-people --domain <dom> --titles <a,b> [--spend --max-actions <N>]` | Dry-run default | Runs with `dry_run: true` by default; spends only with `--spend`. |
| `search-companies --icp <icp.json> [--limit 20] [--spend --max-actions <N>]` | Preview default | Estimates action cost against the live rate card; runs only with `--spend`. |
| `call <tool> [--args '<json>'] [--spend --max-actions <N>]` | Guarded | Generic MCP escape hatch with all safety tiers enforced. |

Exit codes: `0` success, `1` usage or API error, `2` blocked by safety guardrail, `3` invalid ICP (or `"nothing_fits"` with `--strict`).

## Using as a library (for apps like GigRadar)

```js
import { DealFrameClient, resolveApiKey } from "./dealframe/client.mjs";
import { qualifyCandidates } from "./dealframe/icp.mjs";

const client = new DealFrameClient({ apiKey: resolveApiKey() });
const balance = await client.getActionBalance();
const report = qualifyCandidates(icpSpec, candidateRows);
if (report.verdict === "nothing_fits") {
  // Tighten or revise the ICP instead of emailing loose matches.
}
```

## Tests

```sh
node --test dealframe/test/dealframe.test.mjs
```

Runs against a local fake HTTP server: no network, no API key, and 0 actions spent.
