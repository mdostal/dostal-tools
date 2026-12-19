---
name: ariadne-ui-overhaul
description: Run a 3-pass Ariadne UI Triplet (crawl, contrast, digest, measure, chart) paired with a 30-agent persona evaluation, intentional motion/UI craft polish, and a matching GitHub Pages (/docs) showcase overhaul across any web app or developer tool repo.
---

# Ariadne UI Triplet + 30-Persona Overhaul (App + GitHub Pages)

Use this skill to systematically upgrade any web application's UI **and** its public GitHub Pages showcase (`/docs`) through three measured crawl-improve-verify passes, proving every change improves objective complexity/accessibility metrics **and** subjective UX scores across 30 distinct user personas.

## Prerequisites

- Target app running locally (`<APP_URL>`, e.g. `http://127.0.0.1:3000`).
- **Ariadne CLI** installed and reachable (`ariadne`, or `<ARIADNE_BIN>`).
- Optional companion design & motion skills loaded in your agent environment when available:
  - `frontend-design`, `web-design-guidelines`, `vercel-react-view-transitions`
  - Reference craft palettes: `linear-ui-skills`, `raycast-ui-skills`, `stripe-ui-skills`, `framer-ui-skills`, `awwwards-ui-skills`
  - Motion assets: Remotion / CSS View Transitions / spring micro-interactions (strictly respecting `prefers-reduced-motion`).
- Companion files in this skill directory:
  - [30-Agent Persona Panel & Scoring Rubric](personas-30.md)
  - [Copy-Paste Session Kickoff Prompt](prompt-template.md)

## Kit

[kit/](kit/README.md) has the scripts for the measurement loop, the judge panel and logo exploration: `pass.sh`, `summarize.py`, `route_compare.py`, `panel/*` and `logo-gen.mjs`. It also records what the first full run learned.

## Inputs

| Input | Description | Example |
|---|---|---|
| `TARGET_REPO` | Repository name and local path | `owner/my-tool` |
| `APP_URL` | Running local app URL | `http://127.0.0.1:3917` |
| `GH_PAGES_URL` | Public GitHub Pages URL (or local static preview of `docs/`) | `https://owner.github.io/my-tool/` |
| `ARIADNE_CONFIG` | Target Ariadne crawl config file (create one if missing) | `configs/my-tool.json` |
| `DEV_BRANCH` / `RELEASE_BRANCH` | Active development branch and Pages publishing branch | `dev` / `main` |

---

## Step 1 — Pre-Flight & Feature Inventory

1. Audit branch divergence (`origin/<DEV_BRANCH>` vs `origin/<RELEASE_BRANCH>`), open PRs, and GitHub Pages build source:
   ```sh
   gh api repos/<OWNER>/<TARGET_REPO>/pages --jq '{status, html_url, source}'
   ```
2. Build a complete **shipped-feature inventory** from recent commits/PRs so neither the app navigation nor the public GitHub Pages site omits newer capabilities.
3. Verify `<APP_URL>` responds cleanly and confirm/create `<ARIADNE_CONFIG>` covering at least `desktop` (`1440x900`) and `mobile` (`390x844,touch`).

---

## Step 2 — App UI: The 3-Pass Ariadne Triplet + 30-Persona Judge

Run **three full closed loops** (`Pass 1 Baseline` -> `Pass 2 Craft & Motion` -> `Pass 3 Verification Gate`). Never skip a crawl or judge pass.

### Per-Pass Measurement Sequence

```sh
# 1. Crawl desktop + mobile flows
ariadne crawl --config <ARIADNE_CONFIG> --viewports desktop,mobile --mode full --flows-first

# 2. Check WCAG2 & APCA contrast in both light and dark modes
ariadne contrast --config <ARIADNE_CONFIG> <RUN_DIR> --out <RUN_DIR>/contrast.json

# 3. Compute 0-100 complexity digest, flow step counts, and dead ends
ariadne digest --config <ARIADNE_CONFIG> <RUN_DIR> \
  --contrast <RUN_DIR>/contrast.json \
  --out <RUN_DIR>/measures.json \
  --md <RUN_DIR>/measures.md

# 4. Score flows and render the interactive state-flow chart
ariadne measure <RUN_DIR> --json > <RUN_DIR>/scores.json
ariadne chart <RUN_DIR> --out <RUN_DIR>/chart
```

Declare the primary flows in the config's `measure.flows`. A flow that ends on a screen uses `goal.route`; a flow that ends on a result on the same screen (a preview starts, a check runs, a status line or toast appears, a toggle flips, an "Install" link jumps to `#quickstart`) uses `goal.result` with its `finalAction`, so the crawl presses it and counts its steps and time-to-result instead of reporting it "not found". See [kit/README.md](kit/README.md#result-goals-flows-that-end-on-a-result-not-a-route).

### Per-Pass 30-Agent Persona Judge

Evaluate `<RUN_DIR>/measures.md`, `<RUN_DIR>/contrast.json`, key flow walkthroughs, and screenshots using all **30 personas (6 cohorts x 5 personas)** defined in [personas-30.md](personas-30.md). Record mean and minimum scores per cohort plus top-3 friction items.

### What to Upgrade Between Passes

- **After Pass 1 (Structure, Clarity & Accessibility):**
  - Eliminate dead-end screens and broken/confusing navigation loops.
  - Break up or declutter screens exceeding complexity score `70` or `>100` interactive controls.
  - Fix **100% of WCAG2/APCA contrast failures** (light and dark mode), focus visibility, keyboard navigation, and mobile overflow.
  - Sharpen empty states, error states, and primary flow copy so first-time users know what to do in <5 seconds.
- **After Pass 2 (Visual Craft, Intentional Motion & Delight):**
  - Elevate typography hierarchy, spacing rhythm, card/table density, and visual cohesion.
  - Add crisp, purposeful motion:
    - Smooth route/state transitions (CSS View Transitions or lightweight spring transitions).
    - Tactile hover/press/toggle micro-interactions, animated state badges, skeleton loaders, and staggered list reveals.
    - Respect `@media (prefers-reduced-motion: reduce)` everywhere.
  - Address every remaining friction point flagged by the Pass 2 30-persona panel.
- **After Pass 3 (Verification Gate):**
  - Compare `Pass 1 -> Pass 2 -> Pass 3` metrics.
  - **Hard gate:** Zero contrast regressions, lower mean screen complexity and primary-flow step counts vs. Pass 1, and **improved mean + floor scores across all 6 cohorts (30/30 personas)**. If any cohort regresses, fix and re-verify before Step 3.

---

## Step 3 — GitHub Pages (`/docs`): Matching Ariadne Triplet + 30-Persona Overhaul

Serve the repository's `docs/` directory locally (e.g., `python3 -m http.server 4173 --directory docs`) and run the **exact same 3-pass Ariadne Triplet + 30-Persona Judge** on the public showcase site:

1. **Content & Feature Completeness:**
   - Include every major shipped feature from Step 1's inventory — remove stale copy, outdated screenshots, and dead links.
   - Structure cleanly: punchy value-prop hero -> interactive/animated product preview -> capability showcase -> architecture / "how it works" diagram -> 60-second quickstart & MCP/CLI setup -> clean footer.
2. **Fun, Clean Visuals & Motion:**
   - Add crisp interactive tabs/demos, tasteful scroll reveals, hover/state micro-interactions, and looping product/workflow visuals (SVG/CSS/canvas or short rendered motion clips) while keeping initial load fast and `prefers-reduced-motion` compliant.
3. **3-Pass Verification:**
   - Crawl `desktop` + `mobile` with Ariadne, verify zero contrast failures, zero horizontal overflow, and confirm all 6 persona cohorts (weighted toward first-time GitHub visitors and technical evaluators) score higher on Pass 3 than Pass 1.

---

## Step 4 — Verification, Release & Reporting

1. Run the project's full test suite, linter, typecheck, and production build.
2. Open clean PR(s) into `<DEV_BRANCH>`, and prepare the `<DEV_BRANCH> -> <RELEASE_BRANCH>` release PR if GitHub Pages publishes from `<RELEASE_BRANCH>:/docs`.
3. Deliver a concise before/after scorecard table showing:
   - Ariadne metrics (`Pass 1 -> Pass 2 -> Pass 3`): mean complexity, max screen complexity, primary flow steps, dead ends, light/dark contrast failures.
   - 30-Persona cohort means & floors (`Pass 1 -> Pass 2 -> Pass 3`) for both the App UI and GitHub Pages.
   - PR URLs and any remaining follow-ups.
