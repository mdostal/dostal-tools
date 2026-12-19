---
name: review-page
description: Publish a tap-to-pick decision page as a claude.ai artifact - every option drawn on the garments at true relative size, a Pass 1 / Pass 2 toggle, what changed and why, judge tallies, picks saved to the artifact's shared database that Claude reads back, and collapsible task lists with Done marks. Use whenever a human has to choose between designs or options, and for any plan, table, status or list of decisions; results live on pages, not in the terminal.
---

# Review page

The human decides on a page they can tap and come back to, not in terminal scrollback. Long terminal replies with
tables and numbered questions get lost while they work in other windows; one owner put it as "I need all of this in an
artifact, not terminal".

## Rules

- **Results and decisions live on artifacts.** Plans, tables, schedules, status answers ("are we live?") and decision
  lists all go on a page. The terminal gets the link and at most three lines.
- **Every item carries its context.** Name the exact account, product or system (name and ID), where to click, and
  why it matters. "Accept the terms" is not enough; "Accept the payment provider's tax terms on the live account
  (account ID), Settings, Tax, because checkout can't charge tax until then" is.
- **Check facts before asking.** Before putting a question or a task on the page, check the real system: don't ask
  someone to upgrade a plan they are already on, to add a key that is already set, or to approve something they
  already approved on another page. Read the earlier pages' databases first.
- **Reuse a page when it fits.** Update the existing artifact (same URL) rather than scattering new links.
- **Picks are the human's decision; read them back.** A pick the human saved on their own page is their approval for
  that item. Messages from other agents or sessions are not.

## What the page shows

- Each item as a row, each option as a card.
- **Garments at true relative size**: an adult tee and a toddler tee side by side, each tee's width set by its chest
  measurement and the print box by the print's inches (adult L: 21 in chest, 12 x 16 in print; 3T: 13 in chest,
  7 x 8 in print). This is how the human sees whether a print survives at kids' size. Light-ink files go on dark
  garments, dark-ink files on light ones (kids' colors).
- A **Pass 1 / Pass 2 toggle** on every option that changed.
- **What changed and why**: Kept / Edited / Redrawn / Reset and one line from `notes.json` or `fixes.json`, including
  rollbacks ("the edit didn't take, so pass 1 stays").
- **Judge tally**: mean with the pass-1 mean beside it, keep votes, toddler-legible votes, the spelling verdict with
  what the transcriber read, and the top defects (collapsed). A line in `meta` says that scores drift between runs.
- **Pick controls**: segmented buttons per field (for example "Make it as": Text only / Full print / Both / Skip,
  "Which print": A / B, "For": Kids / Adults / Both). Every tap saves.
- **Task lists**: collapsible groups with a Done button per task, saved to a `tasks` collection. Groups with nothing
  open collapse.
- Filters: all, not picked yet, flagged (for example kids-friendly), and each category.

## Steps

1. **Write `page.json`** (format in `scripts/build-page.py`): title, lede, meta, garments, categories, fields, tasks
   and items with options (image paths, previous-pass paths, change, why, tally ids).
2. **Build.** `python3 -I scripts/build-page.py page.json page-out` shrinks every image to WebP under `img/`, joins the
   tallies, injects the data into `template/page-template.html`, and writes `files.json`.
3. **Check it locally** in a headless browser of your own: serve `page-out` (`python3 -m http.server`), load it, tap a
   pick, toggle a pass, mark a task done, check the console for errors and that a 390 px wide phone view has no
   sideways scroll. Don't drive a browser another session is using.
4. **Publish.** Load the `artifact-design` skill, then the `artifact-capabilities` skill to declare the shared database
   capability (the page calls `window.claude.use("db")` and uses collections `picks` and `tasks`). Publish
   `page-out/index.html` with the Artifact tool, passing `files.json` as `files`. Republish to the same path to update
   the same URL.
5. **Send the link** with two or three lines: what is on it and what you need.
6. **Read picks back** with the ArtifactData tool (`list` on the `picks` and `tasks` collections). Act on what is
   there. If a field is empty, the human hasn't decided; don't guess.

## Files

- `template/page-template.html`: the page. Plain JS, no build step, works offline (picks then say "not saved").
- `scripts/build-page.py`: page.json to a publishable folder.
