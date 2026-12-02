---
name: design-lab
description: Make new product art the approved way - an image model with the brand's character reference images attached, prompts written per format (scene, print, badge, patch), sized for the smallest garment, with quoted text spelled exactly. Use whenever a shop needs new designs, a themed or seasonal set, shirt prints, hat patches, desk-mat scenes or vote samples. Never draw art in code.
---

# Design lab

Every piece of product art is drawn by an image model with the approved characters attached as likeness references.
Then a large judge panel scores it (judge-panel), and the human picks on a review page (review-page). Nothing else
counts as a design.

Worked example throughout: a small maker-merch shop whose characters are Ember (an orange serpent dragon) and mini
Dostal (a bald cartoon maker with goggles, a handlebar mustache and an espresso).

## Never

- **Never draw designs in code.** No PIL shapes, SVG trees, traced outlines pasted around cut-outs. Code-drawn holiday
  samples once went live and the owner called them "a 3 year old cut out magazine pieces". Code may only render pure
  typography (text-only prints, see below) and do keying, trimming and layout.
- **Never redraw a real logo with an image model.** Reuse the real logo files. The image model is for characters and
  new art.
- **Never hardcode a model name.** The scripts list the models your key can call and probe them, newest generation
  first, pro before flash. A model can be listed and still return 404, or answer with text only. If you have a model
  router, ask it; otherwise let `resolveModel` decide. Never copy a model string from another repo or from memory.
- **Never publish to a live site** (product pages, vote pages) before the human has seen the candidates on a review
  page and picked.

## Setup

- Node 20+ and Python 3 with Pillow, numpy and scipy.
- `cd skills/design-lab && npm install` (only `text-prints.mjs` needs it).
- An image-model API key. Read it from your secrets manager into a temp file, pass the path as `GEMINI_API_KEY_FILE`,
  and delete the file when the run ends. Never print it, never commit it.
- Character reference images: clean cut-outs of each character on a plain background, the same files every run.

## Steps

1. **Write the config.** Copy `example-config.json`. Keep `brief` (brand, colors, style), `likeness` (keep the
   characters on-model), `characters` (a text description of each reference, for the judges) and `refs`. Put any
   variation the owner accepts into `characters` (for example "extra wings or legs on Ember are fine") so the judges
   don't punish it.
2. **Write prompts per format.** `themes` maps a theme (or one item, like one saying) to formats, each a list of
   prompts, one image per prompt. Each format has a `tail` appended to every prompt:
   - **scene**: full-bleed 16:9 illustration for a desk mat or poster. Subjects away from the outer 8%. No text.
   - **print**: shirt front, 4:5, one centered design on flat near-black with a wide margin, no garment, no mockup.
   - **badge**: the words are the hero, huge thick lettering, a small character accent that acts out the joke.
   - **patch**: embroidery, at most six thread colors, thick outlines, no gradients, no text.
   Write each prompt as a concrete scene with the characters doing something. Put wanted words in double quotes.
3. **Size for the smallest garment.** If the print also goes on a toddler tee it ends up about 7 in wide, so the tail
   must say: thick outlines, few large shapes, no fine lines, lettering large and high-contrast. Judge it at that size.
   Kids' and baby versions deserve their own polished art, not the adult print shrunk.
4. **Spell quoted text exactly.** The print tail says: spell the quoted words exactly, letter for letter, with the same
   punctuation, and add no other text, letters, logos or watermarks. Dates count: a New Year design shows the year
   being rung in. Before releasing a set, have the judges list every word and year they can read.
5. **Generate.**
   `GEMINI_API_KEY_FILE=$KEYFILE node scripts/generate.mjs my-config.json out/<UTC-timestamp>-<name>`
   About 30 s per image, 5 at a time. It writes `<theme>/<format>-<i>.png`, `prompts.md` (exactly what was asked, and
   which model) and a `config.json` copy that the judge reads. A rerun only fills gaps.
6. **Text-only versions.** For sayings, also make a type-only print with `scripts/text-prints.mjs` (see
   design-iteration for the role rules: the punchline is the biggest line, never every line at full width). Run
   `measure-widths.py` first, then `SCALE=1` for review and `SCALE=3` for print.
7. **Judge.** Use the judge-panel skill. `scripts/judge.mjs <outDir>` is the quick version (15 lenses per theme,
   lenses overridable with `"lenses"` in the config); the full panel with two transcribers and a spelling verdict is
   `judge-panel/scripts/judge-panel.mjs`.
8. **Review page.** Use the review-page skill. The human picks; scores are advice.

## Fixing one detail

For a typo, a wrong year or a stray object in a design the human likes, edit instead of redrawing:

`GEMINI_API_KEY_FILE=$KEYFILE node scripts/edit.mjs in.png out.png "Add the missing period after 'PROTOTYPE'." --takes 3 --ratio 4:5`

Attach nothing else unless a likeness fix needs the character refs (design-iteration's `run-fixes.mjs` does that).
Compare the takes by eye, keep the original beside the fix (`*-original.png`), then replace it.

## Scripts

| Script | What it does |
|---|---|
| `scripts/gemini.mjs` | Key loading, model resolution by probing, image generation, JSON judging |
| `scripts/generate.mjs` | Config to candidate images, with refs attached |
| `scripts/edit.mjs` | One narrow edit to an existing image, N takes |
| `scripts/judge.mjs` | Quick panel over a generate.mjs folder; writes `judging.json` and `tally.json` |
| `scripts/print-ready.mjs` | 4K re-render on chroma green or magenta (see print-ready) |
| `scripts/key-green.py` | Key the green or magenta backdrop to transparent |
| `scripts/text-prints.mjs` | Role-based typography for text-only prints, any scale |
| `scripts/measure-widths.py` | Font advance widths for text-prints.mjs |

## Next

judge-panel, then review-page, then design-iteration for a second pass.
