---
name: judge-panel
description: Run a large consensus panel (about 100 judge trials, 15 lenses x groups) over design candidates or any other set of options, then tally mean score, keep votes, toddler legibility and a two-transcriber spelling verdict. Use before showing designs to a human, after every redesign pass, and for any decision that needs broad consensus (copy, names, layouts, plans). Scores are advice; the human picks.
---

# Judge panel

A panel of vision-model judges, each with one lens, scores every candidate. Each call shows one judge a whole group of
candidates side by side plus the reference images, so it compares instead of scoring in a vacuum. 15 lenses x 6-7
groups is about 90-105 trials. The result is advice for the human, never a gate.

## The 15 default lenses

| Lens | Checks |
|---|---|
| text-accuracy | Every visible word: spelling, garbled or invented letters, missing or extra words, punctuation. **Transcribes** what is printed into `text_read`. |
| proofreader | A second, slower letter-by-letter read. Also **transcribes** into `text_read`. |
| toddler-legibility | Shrunk to 7 in on a toddler tee: readable from 4 ft? Strokes thick enough to print and survive washing? Sets `toddler_ok`. |
| adult-legibility | 12 in on an adult tee: readable from 6 ft and as a phone thumbnail? |
| print-production | Clean edges, no artifacts, nothing cut off, no muddy gradients, no background that prints as a box. |
| brand-likeness | Characters match the references (colors, faces, markings, props). Accepted variations are not defects. |
| parent | Would a parent buy it for a kid? Cute, friendly, not scary? |
| kid | Would a seven-year-old think it is cool or funny and wear it to school? |
| target-fan | Does the joke land for the shop's core customer, or is it generic? |
| humor | Does the art make the joke funnier or fight it? Is the saying the hero? |
| art-director | Composition, type and image hierarchy, brand-color harmony, polish. |
| streetwear | Bold and wearable, or cluttered clip art? |
| social-merch | Does it stop the scroll in a short-video feed and sell? |
| skeptic | Harsh critic of craft; rewards only excellent work. |
| consistency | Does it look like one product line from one shop? |

Swap the audience lenses (parent, kid, target-fan, social-merch) for your own customers. Keep the two transcribers and
the smallest-size lens on any panel that judges printed words.

## Steps

1. **Prepare inputs.** Small JPEGs, composited on the garment color they will be shown on:
   `python3 -I scripts/prep-judge.py judge-in 151515 full/*.png text/*-dark.png`. Name files by candidate id
   (`s01-A`, `s01-B`, `s01-T`).
2. **Write the manifest** (format in the header of `scripts/judge-panel.mjs`): `context` (what is judged, garment,
   sizes), `characters`, `refs`, and `groups` of items. Each item has an `id`, the exact `expect` text it must carry,
   and its `candidates`. Group 5-10 related items so a judge sees siblings together.
3. **Run.** `GEMINI_API_KEY_FILE=$KEYFILE node scripts/judge-panel.mjs manifest.json judging.json`. The judge model is
   resolved from the API (a text model that accepts images), never hardcoded. Check the trial count and `failed` in
   the output; rerun failed groups with `ONLY=`.
4. **Tally.** `python3 -I scripts/tally.py manifest.json judging.json tally.json`. Per candidate:
   - `mean` score and `keep` votes out of `n`
   - `toddler` = [ok votes, votes] from the toddler lens
   - `spelling`: each transcriber's reading is compared word by word with `expect` (`ok`, `punctuation`, `extra`,
     `misspelled`). One reader's slip is noise, so the verdict is **the more lenient of the two**.
   - `defects` with the lens that cited each
5. **Recheck a few.** After fixing some items, rerun only those (`ONLY=s02,s03 ... judging-redo.json`) and merge with
   `tally.py ... --redo judging-redo.json`.
6. **Put it on a review page** (review-page skill). Show score, keep votes, toddler-ok, spelling verdict with the
   reading, and the top defects per candidate.

## Rules

- **A misspelled or garbled word means keep=false.** The schema tells every judge so, and a `misspelled` spelling
  verdict overrides any score. Fix or redraw it; never ship it.
- **Scores are advice; the human picks.** A favourite once scored 3.3 with 0/15 keep only because judges punished a
  character trait (extra legs) the owner was happy with. Write accepted variations into `characters` and `context`, and
  never drop or redo a design for that alone.
- **Compare defects, not decimals.** Scores drift between runs of the same panel: in one re-judge, prints left untouched
  moved by up to about 1.8 points. A 0.3 rise after a fix means nothing. Read whether the cited defect is gone, whether
  the spelling verdict changed, and whether keep votes moved a lot. Say this on the page.
- **Same panel for before and after.** Same lenses, same groups, same input size and background, so a pass-2 tally
  compares with pass 1.
- **Use it for any broad-consensus decision**, not only art: option wording, product names, page layouts, a plan's
  options. Give candidates as `{ "text": "..." }` in the manifest and write lenses for the people affected (buyer, ops,
  skeptic, accessibility, the owner's stated goals). Present the result the same way: advice on a page, the human decides.
