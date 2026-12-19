# Ariadne UI overhaul kit

Scripts behind the [ariadne-ui-overhaul](../SKILL.md) skill. The first full run used them on GigRadar: the dashboard and its GitHub Pages site, with three measured passes and a 30-persona panel after each pass. Everything here is plain bash, Python 3 (with Pillow) and Node 20+. Every script runs `ariadne` from the checkout at `$ARIADNE_REPO` (default `/pantheon/code/ariadne`). Don't use `ARIADNE_HOME` for this: Ariadne's `scripts/env.sh` sets it to its data folder.

| Script | What it does |
|---|---|
| `pass.sh <config.json> <label> [measure.json]` | Runs one measured pass. It crawls desktop, resumes the same crawl set for mobile, then runs contrast (light and dark), digest, measure and chart on both runs, and appends a row to `$KIT_SCRATCH/metrics.jsonl`. |
| `summarize.py <label> <run>... [--save]` | Prints the metrics row for a set of runs: states, mean and max complexity, heavy screens, controls, contrast failures, dead ends and flow steps. |
| `route_compare.py <runA> <runB>` | Compares mean complexity route by route. Use it when the overall mean moves only because the crawl reached more routes. |
| `shot.mjs <url> <prefix>` | Takes full-page screenshots at desktop and mobile sizes, in light and dark themes, with reduced motion on. It also prints horizontal overflow and console errors. |
| `shot-app.mjs <base> <prefix> <route>...` | Takes viewport screenshots of app routes at both sizes and both themes. |
| `panel/make_pack.py <desktopRun> <mobileRun> <packDir> [maxShots]` | Builds the judge pack for an app: screenshots (one per route state, most complex first) plus both digests. |
| `panel/pack_pages.sh <url> <packDir> <desktopRun> <mobileRun>` | Builds the judge pack for a one-page site: full-page screenshots sliced into chunks, plus both digests. |
| `panel/build_prompts.py <packDir> <product> <surface>` | Writes `prompt-cohort-1..6.md` from `PROMPT.md` and `cohorts.json`. Each of the 6 judges reads one prompt and writes `cohort-N.json`. |
| `panel/aggregate.py <surface> <pass1Dir> <pass2Dir> <pass3Dir>` | Prints cohort mean and minimum per pass, the overall score, per-dimension deltas, and a paired Wilcoxon test of the first pass against the last. |
| `logo-gen.mjs --brief <yaml> --directions "a\|b\|c"` | Generates logo candidates with image models and writes them in the hive logo-exploration format: `direction-N/i.png`, `prompts.md` and `contact-sheet.html`. Use `--models` to pick providers, for example `gemini:gemini-nano-banana-3`, `xai:grok-imagine-image` or `openrouter:openai/gpt-5.4-image-2`. |

## Example configs

`examples/` holds the GigRadar configs:
- `app.config.json`: the app crawl.
- `app.measure.json`: six primary flows, plus input profiles for mouse and touch.
- `pages.config.json`: a one-page site with two flows, "get the code" and "install" (a result goal: the install link's `#quickstart` jump).

`outDir` is `${KIT_RUNS}`, which `pass.sh` fills in. To adapt them for another product:
1. Copy the files.
2. Change `target`, `startUrl`, `excludeRoutes`, `typing` and the flows.

## Lessons from the first run

- **Contrast resumes.** `ariadne contrast` reuses an existing `contrast.json` and skips states it has already measured. After you fix colours, move the old report aside first, or the fix won't show up.
- **Dead ends.** Under load the crawler captures route loading skeletons as dead ends. Prefer no `loading.tsx` over a skeleton the crawl can land on.
- **Blocked writes.** The crawler blocks mutating requests, so server actions fail during a crawl. Give failed actions an error screen with a way out, such as *Try again* and a link home, or they count as dead ends.
- **What doesn't count.** Same-page anchors are not flow steps on their own, and a button whose result changes neither the route nor the page structure leaves no edge, so a route-only flow ending on it is "not found". Give such flows a result goal (below). States reached by clicking a tab have no entry URL, so contrast skips them.
- **Rising complexity.** More reachable routes and a new global help dialog raise mean complexity even when every page gets lighter. Report the per-route comparison next to the mean.
- **Panel cost.** Each pass uses 6 judges, one per cohort of 5 personas. Keep the prompt identical across passes so scores stay comparable. Masked secrets show up as magenta blocks, and judges count them as bugs equally in every pass.

## Result goals: flows that end on a result, not a route

A flow's goal can carry a `result` (Ariadne with mdostal/ariadne#32: `dev` now, `main` from the next release). After the crawl, Ariadne replays the flow, presses its `finalAction` and waits for the result, so a camera preview, a mic meter, an echo test, "Run full check", an `aria-live` status line, a toast, an `aria-pressed` toggle or an "Install" link that jumps to `#quickstart` gets a step count and a time instead of "not found". Use it for every primary flow whose last step is a button or an anchor on the same page; keep `goal.route` alone for flows that end on a screen.

```json
{
  "fakeMediaDevices": true,
  "measure": {
    "flows": [
      { "name": "check the camera", "goal": { "route": "^/camera", "result": { "attribute": { "selector": "#cam-video", "name": "readyState", "value": "^[1-4]$" }, "timeoutMs": 15000 } }, "finalAction": "start preview" },
      { "name": "test the microphone", "goal": { "route": "^/microphone", "result": { "text": "peak -?\\d+ dB" } }, "finalAction": "^listen$" },
      { "name": "run the full check", "goal": { "route": "^/assistant", "result": { "selector": "#resp-wrap", "timeoutMs": 90000 } }, "finalAction": "run full check" },
      { "name": "install", "goal": { "result": { "urlHash": "^#quickstart$" } }, "finalAction": "^install$" }
    ],
    "thresholds": { "flow": { "resultMs": 3000 } }
  }
}
```

- **Signals** (give at least one; the first that fires wins): `selector` (becomes visible), `text` (regex, more matches in visible text or a live region), `role` + `name` (one more such element), `liveRegion: true` (any `aria-live`/`role=status`/`role=alert` announcement), `attribute: { selector, name, value }` (an attribute or DOM property, e.g. `aria-pressed`, `data-state`, `readyState`, starts to match), `urlHash` (regex). `timeoutMs` defaults to 10000.
- **Pick a signal only success gives.** A status line that also announces errors ("Could not open the camera") is a bad signal; the video's `readyState`, a "Stop preview" button or a revealed result panel is a good one.
- **Camera and microphone.** Set `"fakeMediaDevices": true` in the crawl config, or the headless browser has no devices and the flow times out.
- **Safety still holds.** A risky final action is not pressed, and a press that sends a write outside `safety.mutatingAllowPatterns` is reported `blocked-by-safety`. Allow only your sandbox's own write endpoints (the dostal-tools hub's demo `/api/act`).
- **What you get.** `measures.md` has a "Result goals" table (status, steps including the press, press-to-result and start-to-result ms) and lists every flow that is not measurable; `scores.json` has `results`; `summarize.py` adds `flowResults` to the metrics row. Statuses: `reached`, `result-timeout`, `final-action-not-found`, `blocked-by-safety`, `not-reached`, `not-probed`, `route-only`. Compare `steps` and `resultMs` across passes; `timeToResultMs` includes Ariadne's settle waits, so compare it only between passes of the same config.

## Case studies for the Ariadne site

`case_to_ariadne.py` turns one overhaul's evidence into a case for the Ariadne site's case studies page (`site/cases/cases.json`, mdostal/ariadne#29). That page shows only numbers that resolve, with a source, in the case's numbers file, so the script:

- copies `metrics.jsonl` and **scores-only** panel cohort files to `/pantheon/shared/ariadne/cases/<id>/` (judge rationales quote screenshots and can carry private data, so they stay in scratch);
- writes `numbers.json` (one sourced figure per metric, viewport and pass, plus panel means, cohort means and the paired Wilcoxon result) and `case.json` (`status: draft` until the PR merges);
- takes explicit `--tile` choices and a `--caveat`. Pick like-for-like comparisons and say plainly what did not improve; extra figures such as `route_compare.py` results go in with `--fig "id|value|source"`.

`check_case.mjs <dir>` resolves and renders the case with Ariadne's own `cases.mjs` (`ARIADNE_SITE` = an Ariadne `site/` folder) and fails on a missing or unsourced figure.

## Running the panel judges

`panel/judge.sh <passDir> [model]` runs the six cohort judges for one pass as separate `claude -p` processes (default `sonnet`), in parallel. Each can only Read the evidence pack and must return valid JSON for its 5 personas, or it is retried once. Use it instead of spawning sub-agents: Codex `spawn_agent` fails on ChatGPT-subscription providers (`subscription_sharing_unsupported_capability`), and a separate process keeps the judges blind to the agent that made the changes. It refuses a pack with no PNGs.
