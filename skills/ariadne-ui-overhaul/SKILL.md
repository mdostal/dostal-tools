---
name: ariadne-ui-overhaul
description: Run a 3-pass Ariadne UI Triplet (crawl, contrast, digest, measure, chart, then `ariadne judge` with its CTA part and `ariadne motion offer` from the public motion catalogue) paired with a 30-agent persona evaluation, intentional motion/UI craft polish, and a matching GitHub Pages (/docs) showcase overhaul across any web app or developer tool repo.
---

# Ariadne UI Triplet + 30-Persona Overhaul (App + GitHub Pages)

Use this skill to systematically upgrade any web application's UI **and** its public GitHub Pages showcase (`/docs`) through three measured crawl-improve-verify passes, proving every change improves objective complexity/accessibility metrics **and** subjective UX scores across 30 distinct user personas.

## Prerequisites

- Target app running locally (`<APP_URL>`, e.g. `http://127.0.0.1:3000`).
- **Ariadne CLI** installed and reachable (`ariadne`, or `<ARIADNE_BIN>`).
- Ariadne's pinned motion catalogue fetched once (`scripts/env.sh scripts/motion-catalogue.sh` in an Ariadne
  checkout; see Ariadne's [docs/motion-offer.md](https://github.com/mdostal/ariadne/blob/dev/docs/motion-offer.md)),
  for `ariadne motion offer`. The catalogue itself is public: [`motion-kit/catalogue/`](../../motion-kit/catalogue/).
- For `ariadne judge`: the tool checkout Ariadne pins (see Ariadne's
  [docs/judge.md](https://github.com/mdostal/ariadne/blob/dev/docs/judge.md)). Without it, its parts are written as
  `skipped` with the reason and the command still succeeds.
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

# 5. UI judge: missing named transitions (motion options), the pre-launch compliance check and the CTA check
#    (its CTA part), all suggestions outside the score; writes tools-judge.json
ariadne judge <RUN_DIR>                    # --no-compliance, --no-motion, --no-cta turn a part off
#    The compliance part renders the site signed out in its own headless browser, outside the crawl's safety
#    layers (GETs only, never fills or submits): pass --no-compliance where that is not wanted.

# 6. Motion offer: which motion kinds the site has, and up to ten catalogue options per kind, ranked;
#    writes motion-offer.json
ariadne motion offer <RUN_DIR>             # --kinds k1,k2 offers exactly those kinds; --per-kind N (default 10)
```

Both write their file next to `graph.json`: with a crawl set (several viewports), one file in each member run, and
they read `contrast.json` and `measures.json` from that member run, not from the set folder. Run 5 and 6 after the
digest, so the judge's CTA part can use the contrast pass's primary-styled actions and the offer can tell solid from
outline buttons. `ariadne summarize <RUN_DIR>` shows the judge's file after the dead clicks.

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
  - Add crisp, purposeful motion from the offer, not from hand-built options pages:
    - Open each member run's `motion-offer.json` (from step 6): for each kind the site has, the ranked catalogue options,
      each with its demo id, its budget label, its rank and where it was picked before. Their live demos are on the
      catalogue page. Ask the person about the kinds it lists as "ask the
      person", then re-run it with `--kinds` naming every kind to offer (it replaces the offered set).
    - People pick in the offer, and the picks are applied in Ariadne (see Ariadne's
      [docs/motion-offer.md](https://github.com/mdostal/ariadne/blob/dev/docs/motion-offer.md)). The panel's
      scores sit beside each option as advice; the person's pick decides.
    - Use the judge's motion options (step 5) to see where a named transition is missing, and its CTA part to
      rename generic labels (below).
    - A kind with too few options gets new ones in the catalogue ([`motion-kit/catalogue/`](../../motion-kit/catalogue/README.md)),
      not on a one-off page. The rules and the house budget are in the `motion-vocabulary` skill.
    - Respect `@media (prefers-reduced-motion: reduce)` everywhere.
  - Address every remaining friction point flagged by the Pass 2 30-persona panel.
- **After Pass 3 (Verification Gate):**
  - Compare `Pass 1 -> Pass 2 -> Pass 3` metrics.
  - **Hard gate:** Zero contrast regressions, lower mean screen complexity and primary-flow step counts vs. Pass 1, and **improved mean + floor scores across all 6 cohorts (30/30 personas)**. If any cohort regresses, fix and re-verify before Step 3.

### Reference shelves

Use these to pick a direction before Pass 2, and give the judges two or three examples to compare against. They are references, not sources: never copy their code, prompts or screenshots into the product.

| Shelf | Use it for | Cost |
|---|---|---|
| [navbar.gallery](https://navbar.gallery/) | Navigation: real sites' menus on desktop and mobile, filtered by type (mega menu, dropdown, full screen, side bar, search bar). The comparison set for the Jakob's Law check below. | Free |
| [Inspora](https://inspora.design) | Art direction: curated recent web, branding and product work with creator credits. | Free to browse |
| [Scrolltide components](https://scrolltide.co/components) and [shaders](https://scrolltide.co/shaders) | Named effects only (theme toggles, ripple, liquid and ink pieces, shader background families). Build your own version with the motion-vocabulary rules. | Paid |

### CTA check

Every primary action names what the person gets, not the mechanics of the click.

`ariadne judge` (step 5) runs this check as its CTA part, over the stored crawl: each screen's main actions whose
whole label is generic, each with a hint for a better label. With a contrast pass beside the run, the main actions
are the primary-styled ones. They are suggestions, not failures or a score, and a CTA refusal marks that part
failed and never fails the judge. "More than one primary action" is not re-measured there: the judge's summary
cites the digest's `measures.json`. Use the rules below to rewrite what it lists, and to judge what it cannot see.

- Flag buttons and links whose whole label is generic: Get started, Learn more, Sign up, Submit, Click here, Contact us, Book a call, Join now, View pricing.
- Rewrite each to the outcome in the reader's words ("Create your free account", "See plans for your team"), two to five words, and make sure the label matches what happens next (a gated sign-up says "Request an invite"; a calendar link says it opens a calendar).
- One primary action per screen; everything else is visibly secondary.
- Plain verbs stay plain on small in-app actions (Save, Next, Cancel).

### Seven UI/UX laws checklist

Give the persona panel these as named checks, and use the measures where they exist.

| Law | Check | How to measure |
|---|---|---|
| Jakob's Law | Navigation, sign-in, settings and checkout sit where similar products put them, with the usual labels. | Judged: compare against two or three picks from the reference shelves; Ariadne flow step counts side by side with a competitor are a proxy. |
| Hick's Law | Each screen and step offers few choices. | Ariadne: interactive controls per screen and the complexity score (limits above: over 100 controls or a score over 70). |
| 60-30-10 colour rule | One dominant surface colour, one secondary, a sparing accent. | Judged for now (a colour-share measure from screenshots is proposed); contrast stays the hard gate. |
| Von Restorff effect | Exactly one primary action stands out per screen. | Judged for now (a primary-action count measure is proposed); use contrast data for how much it stands out. |
| Aesthetic-usability effect | The screen looks deliberate, not generic. | Judged by the persona panel. |
| Peak-end rule | Main flows end on a clear success state; the key moment gets the polish. | Ariadne dead ends and flow ends, plus a judge item on the last screen of each main flow. |
| Zeigarnik effect | Multi-step flows show progress and let people resume. | Ariadne flow step counts find the long flows; check each has a progress indicator and a saved draft. |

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
   - Ariadne metrics (`Pass 1 -> Pass 2 -> Pass 3`): mean complexity, max screen complexity, primary flow steps, dead ends, light/dark contrast failures, and the CTA labels the judge's CTA part flagged.
   - The motion picks: per kind, the catalogue option picked, whose pick it was (a role), and whether it is outside the house budget.
   - 30-Persona cohort means & floors (`Pass 1 -> Pass 2 -> Pass 3`) for both the App UI and GitHub Pages.
   - PR URLs and any remaining follow-ups.
