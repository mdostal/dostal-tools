---
name: design-iteration
description: Run a second design pass item by item from the judges' notes - archive pass 1, digest every note, choose keep / narrow edit / redraw per item, eyeball before-and-after sheets, re-judge with the same panel, and roll back fixes that didn't land. Use after a first round has been judged and reviewed, or whenever the human asks for "another pass" on a set.
---

# Design iteration (the second pass)

Pass 2 is not a re-roll. Every item gets one deliberate action chosen from what the judges actually said, and every
change has to earn its place against pass 1.

## Steps

1. **Archive pass 1 untouched.** Copy the whole pass-1 folder (images, `judging.json`, `tally.json`, the review page
   build) to `pass1/` and never write into it again. Pass 2 lives in `pass2/`. The review page will show both.
2. **Digest every judge note, per item.** For each candidate read all its `defects` and both transcriptions in
   `tally.json`, plus the human's comments on the review page. Group them: spelling or extra text, likeness, legibility
   at the smallest size, print problems (box background, fine lines), and "the idea missed" (the joke was misread, the
   wrong object was drawn). Drop notes about variations the owner accepts.
3. **Choose one action per item** and write it in `fixes.json` (format in `scripts/run-fixes.mjs`):
   - **keep**: strong already, or the notes are noise. Leave it out of `edit` and `regen`.
   - **edit**: the idea works, a detail is wrong. One narrow instruction: "Add the missing period after 'FIXMAS'",
     "Give mini Dostal his curled handlebar mustache from the reference image", "Remove the whistle and the cone".
     The character refs are attached so likeness fixes have something to match. Say what to change; the script adds
     "keep everything else exactly as it is".
   - **redraw**: the idea itself missed. Rewrite the prompt with the idea corrected and the misreading ruled out, e.g.
     3D-printer "spaghetti" was drawn as pasta, so the new prompt says "thin plastic strands spilling off a nozzle;
     NOT food: no pasta, no sauce, no fork". Two takes.
   Add a `_note` with the date and the rule (for example "extra limbs are fine, not fixed"). Put every slot in `slots`
   with its pass-1 file, kept ones too.
4. **Run them.** `GEMINI_API_KEY_FILE=$KEYFILE node scripts/run-fixes.mjs fixes.json pass1/config.json pass2/work --format print`
   Reruns fill gaps only; `ONLY=s04-B,s05-B` retries a few.
5. **Eyeball before/after sheets and pick takes.**
   `python3 -I scripts/before-after.py fixes.json pass2/work sheet-edits.png "*-e"` and the same with `"*-r*"` for
   redraws. Look at every pair yourself. Write `choices.json`: `{"s04-B": "r1"}` picks a redraw take,
   `{"s09-A": "keep"}` rolls a slot back now if the edit visibly didn't take or broke something (a new stray figure, a
   lost letter). Then `python3 -I scripts/assemble.py fixes.json pass2/work pass2/full --choices choices.json`, which
   writes `pass2/full/<slot>.png` and `changes.json` (kept / edited / redrawn).
6. **Re-judge with the same panel.** Same lenses, groups, input size and background as pass 1 (judge-panel skill),
   then tally.
7. **Roll back what didn't land, and say why.** For each changed slot, compare its defects and spelling with pass 1.
   Roll it back to pass 1 (`"keep"` in `choices.json`, rerun assemble) when the cited defect is still there, a new
   defect appeared, spelling got worse, or keep votes dropped clearly. Don't roll back over a few tenths of a point:
   scores drift between runs (untouched items moved by up to about 1.8). Record every rollback in `reverted.json` and a
   one-line reason in `notes.json`, e.g. "Tried fixing the extra tail loop; the edit didn't take, so pass 1 stays."
   Those reasons go on the review page.
8. **Review page.** Rebuild it with the Pass 1 / Pass 2 toggle, what changed and why per option, and both tallies
   (review-page skill). Picks carry over in the same collection.

## Typography lesson: give lines roles

Never size every line of a saying to full width. Short connector lines then become the biggest thing on the shirt:
pass 1 of "It's not a mess, it's a prototype." made "IT'S A" the loudest words, and the owner hated it. Give each line
a role and size from the punchline down (`design-lab/scripts/text-prints.mjs`):

- `p` punchline: biggest, accent color. `pi`: punchline in the main ink. `a`: an aside, a tilted stamp.
- `m` middle: about half the punchline.
- `s` setup: small and letterspaced, about a third of the punchline.
- Devices that carry the joke: `strike` (MESS, struck through), `under`, `pill`, `box`, `tilt`, `pause` (a pause sign
  before THIS), `layers` (three lines under EVERYTHING for "the first layer").

If a pass-1 layout already had the right hierarchy (terminal-style code jokes did), keep it and say so.

## Scripts

| Script | What it does |
|---|---|
| `scripts/run-fixes.mjs` | Runs `edit` and `regen` from fixes.json with the character refs attached |
| `scripts/before-after.py` | Pass-1 vs pass-2 contact sheet for eyeballing |
| `scripts/assemble.py` | Builds the pass-2 set from edits, chosen takes and rollbacks; writes changes.json |
