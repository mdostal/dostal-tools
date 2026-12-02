# Claude Code skills: design, judge, iterate, ship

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

## License

MIT, like the rest of this repo.
