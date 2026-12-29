# Story motion-catalogue-new-b1: loading-progress and rows-lists

Ariadne epic motion-grading (rev 4.2, slice S9, decision D24). The owner asked on 2026-12-28 for new pieces to
suggest. This story adds ten new options to each of two core kinds, so a person has a real choice from calm to
playful:

- `loading-progress` had no options of its own. The kit's navigation line is filed under page-changes, with
  `alsoFits: loading-progress`.
- `rows-lists` had the seed's three: drag lift, swipe actions, delete collapse.

Behaviour spec: [`../specs/motion-catalogue-new-b1.feature`](../specs/motion-catalogue-new-b1.feature).
Sources: `new/loading-progress.{json,css,js}` and `new/rows-lists.{json,css,js}`.

## What was built

| Option | Name | Liveliness | Budget | Layout | Trigger |
|---|---|---|---|---|---|
| `new-loading-stepped-bar` | Stepped bar | calm | fits | stable | press |
| `new-loading-skeleton-handoff` | Still skeleton, soft handoff | calm | fits | stable | load, press |
| `new-loading-shimmer-capped` | Shimmer, three passes | calm | no-keyframes, max-travel, max-duration | stable | load, press |
| `new-loading-breathing-status` | Breathing status, no spinner | calm | fits | stable | press, change |
| `new-loading-button-progress` | Button becomes the bar | lively | fits | stable | press |
| `new-loading-panel-line` | Panel loading line | calm | fits | stable | press, change |
| `new-loading-hop-dots` | Hopping dots | playful | no-keyframes, max-travel, max-duration | stable | press |
| `new-loading-spinner-tick` | Spinner that lands on a tick | lively | no-keyframes, no-rotate-skew-3d, properties, max-duration | stable | press |
| `new-loading-steps-line` | Steps that draw their line | calm | fits | stable | press, change |
| `new-loading-ink-word` | Ink-filled word | playful | fits | stable | press |
| `new-rows-insert-tint` | Insert with a fading tint | calm | fits | changes | change, press |
| `new-rows-insert-glide` | Insert, rows glide down | lively | max-travel | changes | change, press |
| `new-rows-undo-strip` | Delete leaves an undo strip | calm | fits | stable | press |
| `new-rows-swipe-off` | Swipe off, then close up | lively | max-travel | changes | press |
| `new-rows-move-buttons` | Move up and down, rows trade places | calm | max-travel | changes | press |
| `new-rows-first-stagger` | First paint only, short stagger | calm | fits | stable | load |
| `new-rows-hover-edge` | Edge line on hover | calm | fits | stable | hover, focus |
| `new-rows-hover-actions` | Actions appear on hover | calm | fits | stable | hover, focus |
| `new-rows-select-glide` | A highlight glides to the chosen row | lively | max-travel | stable | press, change |
| `new-rows-done-drop` | Done: strike, pop and drop | playful | max-duration, max-travel | changes | press, change |

The spread, per kind:

- **loading-progress:** six calm, two lively, two playful. Seven fit the house budget.
- **rows-lists (new):** six calm, three lively, one playful. Five fit the house budget.

The story's ideas list was a starting point:

- **Skeleton shimmer and handoff** became two options: a still skeleton, and a shimmer capped at three passes.
- **Button to progress** is a new public build, not a copy of any private piece.
- **Determinate bar:** the stepped bar.
- **Navigation line:** the in-panel loading line. It is scoped to the panel, unlike the kit's window-wide line.
- **Pulse without a spinner:** the breathing status.
- **Row insert:** two feels, an instant tint and a glide.
- **Delete collapse:** two new takes, the undo strip and swipe off.
- **Drag lift:** the move buttons, a keyboard and button path. The seed already has the drag.
- **First-paint stagger only.**
- **Swipe reveal:** the seed has it. The hover-actions option is its pointer and keyboard cousin.

## Why they look like this

- **Nothing moves at rest, and every loader stops within five seconds (WCAG 2.2.2).** Every loader is started
  by a person, through its button or Play, and is finite:
  - the shimmer runs three passes (3.3 s);
  - the hopping dots run two waves (about 2 s);
  - the spinner runs six turns at most (4.8 s), then holds still even if the wait goes on;
  - the breathing status breathes only while its save runs, and for 4.4 s at most even if the save goes on.

  The copyable `use.js` holds to the same caps, not only the demos.

  This also keeps the floor test fast for every lane: its page-wide "nothing is running" check never waits on
  these demos.
- **Reduced motion goes to the end state.** Under `prefers-reduced-motion: reduce` or
  `<html data-motion="reduce">`:
  - the CSS sets `transition: none` and `animation: none`, at the same specificity as the moving rule;
  - each script skips its made-up wait, so the demo shows its finished state at once and nothing changes after
    that.

  In a real app the wait is real. The loader then stands still and swaps to the content with no fade, as each
  `reducedMotion` sentence says.
- **Stable means stable.** The floor compares every element inside a `stable` demo, including its class
  attribute. So the loaders and the undo strip keep their persistent state in data attributes (`data-state`,
  `data-reached`, `data-deleted`), never in classes. Layered states share one grid cell, so the content, the
  skeleton, the undo strip and the dots-then-answer bubble never resize their box. Changing numbers sit in
  fixed-width, tabular-figure boxes.
- **Rows that insert, delete or reorder say `layout: "changes"`, and move only their own list.** They animate
  with FLIP: measure, change, then play each row back from where it was with `transform`.
  - The row the person used keeps focus. The script moves its neighbours in the DOM, not the row itself.
  - Every change is announced in a polite live region.
- **Labels are honest.** `budget.trips` is exactly what Ariadne's guard finds in the option's CSS plus what
  its spec breaks, as `validate.mjs` checks.
  - Motion a script drives (FLIP glides, the drop) is in the spec, so it trips `max-travel` or `max-duration`
    there.
  - A line that draws from 0 to 1 is in the budget (`scale-range` allows it), so its `spec.scale` is `null`, as
    in the seed.
- **Colours are neutral.** Every option uses `currentColor` and `color-mix()` only, so it works on light and
  dark surfaces.
  - Rows that pass over each other sit on `var(--nrl-row-bg, Canvas)`.
  - The catalogue page is `color-scheme: light`, so `Canvas` stays white on its dark stage. The demos therefore
    set `--nrl-row-bg` to the page's panel colour (found in visual QA).
- **Hover only where a pointer can hover.** The two hover options keep their hover inside
  `@media (hover: hover) and (pointer: fine)`, and have a `:focus-visible` (or `:has(:focus-visible)`) twin
  outside it.
  - The row actions are always shown on touch screens.
  - Keyboard focus also tints the row, so the twin shows on a touch screen too.
- **Class and token names are this lane's own.** `nlp-` is for loading-progress and `nrl-` for rows-lists. The
  only shared token is the kit's `--mk-spring`, at its exact seed value. Keyframe names are prefixed too
  (`nlp-sheen-pass`, `nlp-hop-up`, `nlp-orbit-turn`). No demo pictures were needed.

## Where it came from

Ideas, timing and rules only. No code was copied from anywhere, and nothing came from a private repository.

- [dostal-tools motion-vocabulary](https://github.com/mdostal/dostal-tools/tree/main/skills/motion-vocabulary)
  (MIT): the rules every effect follows and the motion budget.
- Emil Kowalski's skills (MIT):
  - [emil-design-eng](https://github.com/emilkowalski/skills/tree/main/skills/emil-design-eng): ease-out
    curves, press at 0.97, frequency deciding the amount of motion;
  - [choreograph](https://github.com/emilkowalski/skills/tree/main/skills/choreograph): short non-uniform
    staggers under 300 ms, crossfades in one container, exits that stop taking space;
  - [animation-vocabulary](https://github.com/emilkowalski/skills/tree/main/skills/animation-vocabulary): the
    names skeleton, shimmer, stagger and drag to reorder.
- [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) (MIT): `aria-live`
  for async updates, "Loading…" with an ellipsis, honouring reduced motion, interruptible motion, no layout shift.

## How it was checked

- `node motion-kit/catalogue/validate.mjs --min-per-kind 10 --kinds loading-progress,rows-lists` passes, with
  loading-progress 10 and rows-lists 13.
- The browser floor (`motion-kit/test/catalogue-browser.test.mjs`) passes on the 20 new options alone
  (`CATALOGUE_SOURCE` set to a copy of these files): 104 of 104 tests. The full `npm test` runs it over every
  option.
- Visual QA: the built `catalogue.html`, both kinds, at rest, mid-play and at the end, on desktop and phone, in
  light and on the dark stage. That pass found and fixed the white rows on the dark stage and the ink word's
  faint last letter.

## Review fixes (hive review, 2026-12-28)

The reviewer found no blocker. Several `use.js` snippets and sentences did less than their option card said,
and those were fixed:

- **Breathing status:** the copied loop now stops after 4.4 s.
- **Panel line:** under reduced motion the line is hidden by the CSS, and the dimmed list is the still cue that
  it is loading. Its sentence used to claim the list was replaced.
- **First-paint stagger:** it is now first paint only for real. Once the list has painted, a line of script marks
  it `data-settled`, and `@starting-style` no longer applies, so rows added later do not animate.
- **Swipe off:** the snippet moves focus to the next row's Done, or to the list once the list is empty.
- **Done drop:** the snippet now has the pop, the bounce and unticking. A second toggle during the pop no longer
  reorders from a stale snapshot.
- **Reduced-motion run after an interrupted run:** a reduced-motion run that cuts off a normal one now clears what
  that run left behind (`is-stale`, `aria-busy`).
- **Travel figures:** the shimmer's and swipe-off's travel figures were corrected to what they measure. Their
  labels do not change.
- **Spring:** the rows demos read the spring from `--mk-spring` instead of a copy of its value.

The reviewer also noted that the label rules cannot express a script that pulses CSS transitions in a loop. The
breathing status is labelled as fitting the budget, because each transition is 320 ms. That is a gap in the
rules, not in this story.

## Left for later

- None of these options has history yet: no site has been offered them. A later lane adds `history-*.json` once
  one has.
- The select-glide mark is placed from the chosen row's `offsetTop` at selection time. An app whose rows
  change height (wrapping text after a resize) should call its `choose()` again from a `ResizeObserver`.
