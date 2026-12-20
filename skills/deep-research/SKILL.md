---
name: deep-research
description: Run a deep, multi-source research question the reliable way, with Gemini Deep Research and a Claude pass in parallel, claims checked at primary sources and one verdict doc. Use when someone asks for deep research, a market or vendor landscape, a model or tool comparison, due diligence, or "have Gemini research X"; use plain web search for a single fact.
---

# Deep research

One agent's report is a draft, not an answer. The method that has held up: write one brief, run two
independent researchers on it, check the claims that matter at primary sources, and write one verdict doc
that says what is confirmed, what is wrong and what is still open.

## 1. Write the brief (5 minutes, saves the run)

Copy [`deep-research/brief-template.md`](../../deep-research/brief-template.md). Fill in today's date, who is
asking and which decision it feeds, the hard constraints, the requirements every option is judged on, the
options that must be covered, and the deliverable (recommendation, comparison table, unverifiable claims).
Ask for primary-source URLs and UNVERIFIED marks. Never put secrets, customer data or private documents in a
brief: it goes to Google and the agent browses the open web with it.

## 2. Run Gemini Deep Research (costs money: say so first)

```sh
node deep-research/gemini-deep-research.mjs run --brief brief.md --out <project>/research/<slug>-<date>
```

- Default agent about $1 to $3; `--max` about $3 to $7 (Google's preview estimates). Get a yes before a paid run
  unless the person already approved it.
- Key: `GEMINI_API_KEY_FILE` from the secrets manager (written to a temp file, deleted after). In the Dostal
  setup, `dostal-tools-internal research ...` fetches it for you.
- It takes 5 to 20 minutes. Start it in the background and do step 3 meanwhile.

## 3. Run a Claude pass on the same brief, in parallel

Use Claude Code's built-in `deep-research` workflow (search, fetch, a three-vote adversarial check of each
claim, then synthesis) when the person has opted into workflows; otherwise run two or three parallel research
agents, each on a different angle of the brief, told to return claims with a quote and a source URL.

## 4. Check what matters at the primary source

For every claim the decision rests on (price, license, limits, ranking, dates): open the primary page yourself
(the vendor's own page, the LICENSE file, the model card, the filing, a `gh api` call) and record the URL and the
date read. Where Gemini and Claude disagree, the primary source decides. Expect some confident claims to be
wrong: in the 2026-09-30 voice-model run several of Gemini's license and pricing claims failed this check.

## 5. Write the verdict doc

One markdown file next to the raw reports:

1. **Recommendation** in a paragraph, with cost and the main risk.
2. **Comparison table** with a source per cell, each marked confirmed, from Gemini only, or UNVERIFIED.
3. **What each researcher got wrong**, with the primary source that shows it.
4. **Open questions** that need a person or a paid test.
5. **Method**: the brief, both raw reports, agent and model names, run time, tokens and searches (from the
   `report.md` header), date accessed.

Keep Gemini's `report.md` unedited under its own name and say at its top that it is raw. Never act on it alone.

## Pitfalls

- Run `run` or `wait` to the end: Google's citation links expire, and the tool resolves them only when the run
  finishes.
- A run that fails or times out keeps `interaction.json`; `wait <dir>` resumes a run that is still going.
- Agent names change with each preview; if Google rejects the name, read the docs page and pass `--agent`.
- Follow-up questions (`ask`) are cheap; use them before paying for a second full run.
