# Skills

How Mathew Dostal and Claude design, judge, iterate on and ship product work, written as Claude Code skills. The
worked example is a small merch shop with two characters, Ember the dragon and mini Dostal, but the process fits any
shop or app that makes art, asks a human to choose, and ships to production.

## The skills

| Skill | Use it to |
|---|---|
| [design-lab](design-lab/SKILL.md) | Make new art with an image model and character references, prompts per format, sized for the smallest garment. Never art drawn in code. |
| [judge-panel](judge-panel/SKILL.md) | Score candidates (or any options) with about 100 judge trials over 15 lenses, including two transcribers for spelling and a toddler-legibility lens. Advice, not a gate. |
| [review-page](review-page/SKILL.md) | Put the options on a tap-to-pick claude.ai artifact: garments at true size, pass toggle, what changed and why, picks saved to a shared database, task lists. |
| [design-iteration](design-iteration/SKILL.md) | Run a second pass item by item: keep, narrow edit or redraw from the judges' notes, re-judge, roll back what didn't land. |
| [print-ready](print-ready/SKILL.md) | Turn picks into print files: 4K on a key color, keyed and cleaned, type re-rendered at 3x, wording verified, manifest. |
| [ship-it](ship-it/SKILL.md) | Build and ship: worktrees, full local verify, browser and buy-flow checks, stacked PRs, money rules, live check. |

## The order they run in

```
design-lab -> judge-panel -> review-page -> design-iteration -> judge-panel -> review-page -> print-ready -> ship-it
```

The human picks on each review page; nothing goes live before that. judge-panel also stands alone for any decision
that needs broad consensus.

## More skills in this repository

| Skill | Use it to |
|---|---|
| [motion-vocabulary](motion-vocabulary/SKILL.md) | Pick a named UI transition or scroll effect, with its reduced-motion fallback. The reference implementation is [motion-kit/](../motion-kit/). |
| [ui-craft-review](ui-craft-review/SKILL.md) | Plan a screen before code, refuse the usual generated-page tells, and check type, colour, motion, layout shift, mobile and copy against numbers. Condensed from five public UI skills; see its [evaluation](ui-craft-review/EVALUATION.md). |
| [ariadne-ui-overhaul](ariadne-ui-overhaul/SKILL.md) | Run three measured Ariadne passes with a 30-persona panel over an app and its Pages site, using the [kit](ariadne-ui-overhaul/kit/README.md). |
| [decide-together](decide-together/SKILL.md) | Keep one page of open proposals with a conversation on each: agree or disagree, voice recordings, screenshots and files. For choosing between drawn designs, use review-page. |
| [deep-research](deep-research/SKILL.md) | Answer a research question with one brief, Gemini Deep Research and a Claude pass in parallel, claims checked at primary sources and one verdict doc. The CLI is [deep-research/](../deep-research/). |
| [icp-prospecting](icp-prospecting/SKILL.md) | Define an ICP separate from job listings, preview DealFrame audiences before spending actions, filter recruiter/off-ICP noise with an explicit `nothing_fits` bar, and keep outreach human-approved. The CLI is [dealframe/](../dealframe/). |

## Install

Copy or symlink the skill folders into your personal skills folder or a project's:

```sh
# every project
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/design-lab" ~/.claude/skills/design-lab
# ...repeat for judge-panel, review-page, design-iteration, print-ready, ship-it

# one project
mkdir -p /path/to/project/.claude/skills
cp -R skills/design-lab skills/judge-panel /path/to/project/.claude/skills/
```

Keep the folders side by side: judge-panel, design-iteration and print-ready use scripts in `design-lab/scripts/`
through relative paths.

## Requirements for the scripts

- Node 20+ (built-in `fetch`). `cd design-lab && npm install` for the text-print renderer (`@vercel/og`).
- Python 3 with Pillow, numpy and scipy. Run the Python scripts with `python3 -I`.
- An image-model API key (the scripts use the Gemini API). Read it from your secrets manager into a temp file, pass it
  as `GEMINI_API_KEY_FILE`, and delete the file afterwards. Models are resolved from the API at run time; no model
  name is hardcoded.
- review-page publishes through Claude Code's Artifact tool and reads picks back with ArtifactData.

## Adding a skill

A skill packages instructions and examples an agent can reuse across projects. Give each skill
its own `skills/<id>/` directory and put the entrypoint in `SKILL.md`. Keep the prerequisites,
inputs, steps, outputs and verification in that file. Put longer examples or references in files
next to it and link to them using relative paths.

Use YAML front matter with a short name and a description that tells an agent when to use the skill.

```yaml
---
name: example-skill
description: Describe the task and when this skill applies.
---
```

Add an entry to the `skills` array in the root [catalog](../REGISTRY.yaml). The catalog uses
JSON-compatible YAML so the CLI can read it with Python's standard library. Each entry needs
the same fields as a tool.

```json
{
  "id": "example-skill",
  "name": "Example Skill",
  "category": "skill",
  "path": "skills/example-skill/",
  "entrypoint": "skills/example-skill/SKILL.md",
  "summary": "Describe what the skill helps an agent accomplish.",
  "tags": ["example"]
}
```

Use synthetic or publicly licensed examples and keep paths relative to the repository. Use placeholders
for local settings and credentials. After adding the skill, run `bin/dostal-tools find example-skill`
to confirm the entry is discoverable.

## License

MIT, like the rest of this repo.
