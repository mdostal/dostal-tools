# deep-research

**Run Google's Gemini Deep Research agent from a brief and get a cited markdown report.** One command starts
the run, waits for it (usually 5 to 20 minutes, at most 60), and writes `report.md` with every citation pointing
at the real page instead of Google's short-lived redirect links. No dependencies; Node 20 or newer.

```sh
export GEMINI_API_KEY_FILE=/path/to/key-file   # bare key or a GEMINI_API_KEY=... line; or set GEMINI_API_KEY
node deep-research/gemini-deep-research.mjs run --brief my-brief.md --out research/widgets-2026-12
node deep-research/gemini-deep-research.mjs ask research/widgets-2026-12 "Which of these is cheapest at 10k a month?"
```

Start from [`brief-template.md`](brief-template.md). A good brief is what separates a useful report from
a confident summary of blog posts.

## Commands

| Command | What it does |
|---|---|
| `run --brief <file> [--out <dir>]` | start, wait, report (the usual one) |
| `start --brief <file>` | start only; prints the run directory |
| `wait <dir>` | poll until done (`--poll` seconds, default 15; `--timeout` minutes, default 70), then report |
| `report <dir>` | rebuild `report.md` from the saved answer |
| `status <dir>` | one status line |
| `ask <dir> "<question>"` | follow-up on a finished run (`--model`, default `gemini-4-carbon`); writes `followup-N.md` |

Options for `run` and `start`: `--max` uses Deep Research Max (more searching, more cost), `--agent <name>`
names any agent, and `--charts` lets the agent draw charts (saved as `chart-N.png`; off by default).

Exit codes: 0 done, 1 usage or API error, 3 the run failed or was cancelled, 4 still running at `--timeout`
(resume with `wait <dir>`).

## What lands in the run directory

| File | What |
|---|---|
| `brief.md` | the exact input |
| `state.json` | interaction id, agent, start time, brief hash (no key) |
| `interaction.json` | Google's raw answer, kept for audit |
| `report.md` | header (agent, id, time, tokens, searches, source hosts) then the report with real links |
| `sources.json` | each grounding redirect and the page it pointed to |

## Cost and limits (Google's preview figures, read 2026-12-19)

- Deep Research (`deep-research-preview-04-2026`, default): about 80 searches, $1 to $3 a run.
- Deep Research Max (`deep-research-max-preview-04-2026`, `--max`): up to about 160 searches, $3 to $7 a run.
- One run takes at most 60 minutes. Structured output and custom function tools are not supported.
- Agent names change with each preview. If Google retires one, pass `--agent` or update `AGENTS` at the top of
  the script. Docs: <https://ai.google.dev/gemini-api/docs/deep-research>.

## Known behavior

- **Resolve links right away.** The grounding redirect links in Google's answer stop working after a while (a
  September run's links returned 404 by December), so `run` and `wait` resolve them as soon as the run ends.
  Rerunning `report` much later keeps any link it can no longer resolve as it was.
- **Google drops old runs.** A finished interaction is not kept forever, so `ask` and `wait` work only on recent
  runs. Everything needed to read the report is saved locally.
- **Not a verifier.** The agent cites blogs and aggregators as readily as primary sources and states some things
  wrongly. Check anything you will act on at a primary source; the
  [deep-research skill](../skills/deep-research/SKILL.md) describes the full method.

## Tests

`node --test deep-research/test/deep-research.test.mjs`: a local fake of the API and of the redirects, so
no network, no key and no cost.
