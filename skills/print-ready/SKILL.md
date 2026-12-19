---
name: print-ready
description: Turn approved preview art into print files - a 4K re-render on flat chroma green (or magenta when the art contains green), keyed to transparent, a cleanup pass, typography re-rendered at 3x instead of upscaled, wording verified against the approved art, checked on black and white, up to 2 redos, and a manifest. Use after the human has picked designs and before anything is uploaded to a print provider or product page.
---

# Print-ready

Review candidates are 2K previews. A product needs print resolution (12 x 15 in at 300 dpi is 3600 x 4500 px), a
transparent background for shirt prints, and proof that the print file still says exactly what the approved art says.

## Steps

1. **List the approved items** from the review page's picks (ArtifactData), with the exact approved image for each and
   the exact wording it must carry.
2. **Re-render illustrated art at 4K on a key color.**
   `GEMINI_API_KEY_FILE=$KEYFILE PR_RATIO=4:5 node ../design-lab/scripts/print-ready.mjs <candidatesDir> <outDir> theme/print-0 theme/print-1:magenta`
   - The model is told to keep the design, characters, colors and text unchanged and replace only the background
     with flat chroma green (`#00FF00`).
   - Use **magenta** (`:magenta`) for any art that contains green (trees, green candles, circuit boards, green spools).
   - Scenes (`scene-N`) are re-rendered at 4K 16:9 with nothing changed, no keying.
   - The model is resolved from the API. `PR_MODEL` only pins one you resolved yourself.
3. **Key to transparent.** `python3 -I ../design-lab/scripts/key-green.py raw.png keyed.png`. It removes backdrop
   connected to the border plus enclosed pockets as saturated as the backdrop, softens the edge, pulls back spill and
   trims to the art.
4. **Cleanup pass.** `python3 -I scripts/cleanup.py keyed.png approved.png clean.png`. If the approved art has none of
   the key color, it clears leftover key-colored pockets; it despills a 3 px ring next to transparency (green edges read
   olive, magenta edges read pink) and drops detached specks under 400 px. It draws nothing.
5. **Typography: re-render, never upscale.** Text-only prints come from `text-prints.mjs`, so render them again at
   3x: `SCALE=3 node ../design-lab/scripts/text-prints.mjs spec.json widths.json print/text`. Check the 3x render
   matches the approved 1x at the same display size (same layout, bounding box within a few px).
6. **Verify every file.**
   - **Wording**: read every word on the print file and compare it letter for letter, punctuation included, with the
     approved art and the source text. A re-render can drop a period or change a letter.
   - **Characters and details**: same as the approved image; nothing added or lost.
   - **On black and on white**: `python3 -I scripts/check-sheet.py sheet.png clean/*.png`. Look for leftover
     backdrop, colored fringes, holes in the art, specks. The sheet's third column zooms on an edge.
   - **Size**: pixel size and inches at 300 dpi fit the product's print area.
7. **Redo at most twice.** If a file fails, re-render it (a new take, or the other key color if keying ate part of
   the art) and verify again. After 2 redos, stop and mark it `needs-review` or `failed` with the reason; the human
   decides. Never ship a file that fails a check.
8. **Write the manifest.** Record each file in `review.json` as you check it, then
   `python3 -I scripts/manifest.py <printDir> review.json`. One row per file: item, wording, variant, path, pixels,
   inches at 300 dpi, status and a note of what was checked. Failed files stay in it with their reason.
9. **Report on the review page**, not the terminal: counts by status and every file that needs a decision.

## Scripts

| Script | What it does |
|---|---|
| `../design-lab/scripts/print-ready.mjs` | 4K re-render on green or magenta (`PR_RATIO`, `PR_CONC`, `PR_MODEL`) |
| `../design-lab/scripts/key-green.py` | Key the backdrop to transparent |
| `scripts/cleanup.py` | Second keying pass: pockets, despill ring, specks, trim at 300 dpi |
| `../design-lab/scripts/text-prints.mjs` | Typography at `SCALE=3` |
| `scripts/check-sheet.py` | Files on black, on white and an edge zoom |
| `scripts/manifest.py` | manifest.json from your check notes |
