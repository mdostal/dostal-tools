# Story motion-catalogue-new-b2: toasts and notices, toggles and switches, search

Ariadne epic motion-grading (rev 4.1, slice S9, decision D24). The owner asked (2026-12-28) for new pieces to
suggest. This story adds 20 options in `new/`: ten toasts and notices (a core kind, which needs ten; with the seed's toast stack
it has eleven), and five
each for two extra kinds that had none, toggles and switches, and search. The behaviour spec is
[`../specs/motion-catalogue-new-b2.feature`](../specs/motion-catalogue-new-b2.feature).

After review (2026-12-28) a blur-in "soft focus" toast was cut as too close to the quiet fade, and the highlighter
was relabelled calm. The calm, lively and playful spread is required of the core kind; search has no lively option.

The aim was options a person would really want to choose between: each feels different, from calm to playful, and
each says in one sentence what someone sees. Where an option breaks the house budget, its label says so. That is
still a choice, labelled.

## What was built

### Toasts and notices (10: 6 calm, 2 lively, 2 playful; 4 fit the budget)

| Option | Feel | Budget | Why it is here |
|---|---|---|---|
| `new-toasts-quiet-fade`: Quiet fade | calm | fits | The plain default: fade and a 4 px rise, faster out than in. |
| `new-toasts-status-roll`: Status line roll | calm | fits | One line, never a pile: for apps that post many small updates. |
| `new-toasts-saving-morph`: Saving, then saved | calm | fits | One notice that changes state in place (also fits form feedback). |
| `new-toasts-dot-pulse`: Dot that rings once | calm | fits | Compact pills; the dot rings once on arrival and then stays still. |
| `new-toasts-undo-timer`: Undo with a timer bar | calm | outside (6 s bar) | Undo instead of "are you sure"; the bar pauses on point or focus. |
| `new-toasts-banner-expand`: Banner that opens in place | calm | outside (grid rows) | Inline notice that makes room, for a notice about one area. |
| `new-toasts-edge-slide`: Slide from the edge | lively | outside (travel) | Enters from its edge and can be swiped out the same way. |
| `new-toasts-error-nudge`: Error nudge | lively | outside (keyframes) | A repeat failure shakes the one error instead of stacking copies. |
| `new-toasts-spring-pop`: Spring pop | playful | outside (spring, 80 %) | Tossed onto the pile. |
| `new-toasts-bell-ring`: Bell that rings | playful | outside (rotate, keyframes) | The bell swings and its count pops; the list stays quiet. |

### Toggles and switches (5: 3 calm, 1 lively, 1 playful)

| Option | Feel | Budget |
|---|---|---|
| `new-toggles-crossfade`: Cross-fade switch | calm | fits: the knob fades between sides, so nothing travels |
| `new-toggles-glide`: Glide | calm | outside: the classic 18 px slide |
| `new-toggles-fill`: Fill and say | calm | fits: an Off/On pill that fills |
| `new-toggles-squish`: Squish | lively | outside: the knob stretches on press, then springs |
| `new-toggles-hop`: Hop and tick | playful | outside: overshoot, and a tick pops in |

Each is a real `<button role="switch" aria-checked>` with its label inside it. The whole row is the target, at least
44 px tall.

### Search (5: 4 calm, 1 playful)

| Option | Feel | Budget |
|---|---|---|
| `new-search-quiet-focus`: Quiet focus | calm | fits: border, halo and icon on focus (CSS only) |
| `new-search-expand`: Icon that opens a field | calm | outside: it widens (`inline-size`) |
| `new-search-results-rise`: Results rise | calm | fits: only new matches rise, with a capped stagger |
| `new-search-highlight`: Highlighter on matches | calm | fits: a highlighter stroke sweeps over the matching letters |
| `new-search-pop`: Results drop in | playful | outside: a bounce, and a clear button that pops |

## How they keep the floor

- **Announced and dismissable.** Every notice list is an `aria-live="polite"` region. The error is `role="alert"`;
  the status line and the save state use `role="status"`. Every notice has a real dismiss button (32 px, over the
  24 px minimum). Dismissing a focused notice moves focus to the next notice's dismiss button, or back to the control
  that sent it: in the demos and in each option's `use.js`, the code a person copies. Search announces the number of
  matches.
- **Two notices at rest** where the stack matters (quiet fade, dot pulse, edge slide, spring pop, bell). The undo
  timer keeps at most two; a third sends the oldest out, and its copy says so.
- **Hidden text has its own rule.** The save state's announcement is hidden on screen by that option's own CSS, so the
  copied markup does not depend on a page's `.visually-hidden` class. Dismissing the save clears the announcement.
- **Reduced motion.** Each option has its own `prefers-reduced-motion` block and the `html[data-motion="reduce"]` copy
  (the timer bar is replaced by "6 s", the shake by a count of tries in the text).
- **No hover-only states.** None of these options is triggered by hover. The small buttons inside notices tint on hover
  only inside `(hover: hover)`, and keyboard focus gets the same tint and a ring.
- **Layout.** Options that add notices or results are labelled `changes`. The status roll, the save state, the toggles
  and the quiet focus are `stable`: their state lives in attributes (`data-at`, `data-state`, `aria-checked`), so the
  page floor sees the same boxes before and after.
- **Their own names.** Classes start with `nt-`, `ntg-` and `ns-`, and ids with `new-<kind>-`. No option sets a `:root`
  token. These options do not reuse the kit's toast stack: the seed's `.mk-toast` rules share the page, so each option
  has its own small script and its own markup, which a person can copy whole (`use.js`).
- **Neutral.** Kit tokens (`--mk-toast-bg`, `--mk-toast-fg`, `--mk-focus`), `currentColor` and system colours only.
  The error stripe is `var(--mk-error, currentColor)`, so a product can give it its own error colour.

## Where the ideas came from (ideas only; no code was copied)

- [motion-vocabulary](../../../skills/motion-vocabulary/SKILL.md) (this repo, MIT): the budget (lines 108 to 118:
  durations, distance, properties, reduced motion that replaces), the rules (lines 17 to 27: a still end state, no
  layout shift, announce changes, real controls, one hero effect, nothing loops), toast pausing (line 55), and the fill
  sweep and soft spring.
- [Emil Kowalski's skills](https://github.com/emilkowalski/skills) (MIT): enter from the edge a toast lives on and swipe
  out the same way, pause timers on hover and focus, exit faster than enter, never scale from 0.
- [Vercel's Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT): polite live
  regions for notices, Undo instead of a confirmation, visible focus, Escape closes what it opened.

## Checks

The suite runs the demos, not the `use.js` a person copies. The author also ran each toast option's `use.js` by hand,
in Chromium: focus after dismiss (including a notice sent while focus was in another), the undo timer held once
by pointer and focus together, a third undo sending the oldest out, and a notice dismissed while saving staying
dismissed. The review ran its own copies of these checks too. They are not in the suite;
a test of `use.js` for every option belongs in `test/` in a later change.

From `motion-kit/`: `node catalogue/validate.mjs --min-per-kind 10 --kinds toasts-notices`, `npm test` (the browser
floor test covers every option), and `python3 -m pytest tests` from the repo root. The PR lists the results.
