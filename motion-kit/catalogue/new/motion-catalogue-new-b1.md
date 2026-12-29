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
| `new-loading-breathing-status` | Breathing status, no spinner | calm | max-duration | stable | press, change |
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
| `new-rows-first-stagger` | First paint only, short stagger (also fits search) | calm | fits | stable | load |
| `new-rows-hover-edge` | Edge line on hover | calm | fits | stable | hover, focus |
| `new-rows-hover-actions` | Actions appear on hover | calm | fits | stable | hover, focus |
| `new-rows-select-glide` | A highlight glides to the chosen row | lively | max-travel | stable | press, change |
| `new-rows-done-drop` | Done: strike, pop and drop | playful | max-duration, max-travel | changes | press, change |

The spread, per kind:

- **loading-progress:** six calm, two lively, two playful. Six fit the house budget.
- **rows-lists (new):** six calm, three lively, one playful. Five fit the house budget.

The story's ideas list was a starting point:

- **Skeleton shimmer and handoff** became two options: a still skeleton, and a shimmer capped at three passes.
- **Button to progress** is a new public build, not a copy of any private piece.
- **Determinate bar:** the stepped bar.
- **Navigation line:** the in-panel loading line. It is scoped to the panel, unlike the kit's window-wide line.
- **Pulse without a spinner:** the breathing status.
- **Row insert:** two feels, an instant tint and a glide.
- **Delete collapse:** two new takes. The undo strip keeps the row's place. Swipe off is driven by a real swipe: the row
  follows the finger, with a Done button as the same action for keyboards.
- **Drag lift:** the move buttons, a keyboard and button path. The seed already has the drag.
- **First-paint stagger only.**
- **Swipe reveal:** the seed has it. The hover-actions option is its pointer and keyboard cousin.

Near neighbours, so a person can tell them apart:

- `new-rows-swipe-off` and the seed's `kit-delete-collapse` both slide a row aside and close the gap. Swipe off
  follows a finger or the mouse and leaves the list fully (about 340 px). The seed's collapse is a button and a
  20 px nudge.
- `new-rows-first-stagger` and `new-search-results-rise` are the same motion (fade plus a 4 px rise, about 40 ms
  apart). They differ in the trigger: the first paint of a list, against typing. That is why the stagger also
  fits search.
- `new-loading-panel-line` and the kit's `kit-navigation-line` are the same delayed line with a trickle. One is
  scoped to a panel, the other to the window.

## Why they look like this

- **Nothing moves at rest, and every loader stops within five seconds (WCAG 2.2.2).** Every demo is started by
  a person, through its button or Play. Every loader is finite, whatever starts it (in an app the skeletons
  start on load):
  - the shimmer runs three passes (3.3 s);
  - the hopping dots run two waves (about 2 s);
  - the spinner runs six turns at most (4.8 s), then holds still even if the wait goes on;
  - the breathing status breathes only while its save runs, and stops by 4 s even if the save goes on. The cap is
    measured by elapsed time, not by a count of timer ticks, because a busy page delays timers. Its last change
    lands at about 3.7 s.

  The copyable `use.js` holds to the same caps, not only the demos.

  This also keeps the floor test fast for every lane: its page-wide "nothing is running" check never waits on
  these demos.
- **Reduced motion goes to the end state.** Under `prefers-reduced-motion: reduce` or
  `<html data-motion="reduce">`:
  - the CSS sets `transition: none` and `animation: none`, at the same specificity as the moving rule;
  - each script skips its made-up wait, so the demo shows its finished state at once and nothing changes after
    that;
  - each copyable `use.js` whose script makes motion checks both switches with one `still()` helper, the same
    test as `reducedMotion()` in `motion-kit.js`. This matters because `element.animate()` (the FLIP glides and
    the drop) ignores the CSS `transition: none`. The breathing status's CSS also holds its dim state at full
    opacity under both switches, so it can never blink.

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
  - Every change is announced in a polite live region, by the demo and by the copyable code.
  - The copyable code guards against a second start, and uses `try`/`finally` so a failed load never leaves a
    panel busy or a button disabled.
- **Labels are honest.** `budget.trips` is exactly what Ariadne's guard finds in the option's CSS plus what
  its spec breaks, as `validate.mjs` checks.
  - Motion a script drives (FLIP glides, the drop) is in the spec, so it trips `max-travel` or `max-duration`
    there.
  - A line that draws from 0 to 1 is in the budget (`scale-range` allows it), so its `spec.scale` is `null`, as
    in the seed.
- **Colours are neutral.** The options use `currentColor`, `color-mix()`, the `Canvas` system colour and one
  neutral black shadow (the done-drop pop), so they work on light and dark surfaces.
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
- The copyable code was checked on its own after the second review. Each option's CSS, its `use.js` and its markup
  ran on a blank page in Chromium, under both reduced-motion switches, with loads longer than five seconds:
  - the reviewer's `copy-check.mjs` reports 0 problems;
  - extra probes confirmed:
    - the swipe: a long drag, a flick and a finger swipe remove the row; a short drag springs back; a vertical
      drag does nothing;
    - failed loads leave nothing busy, dimmed or disabled.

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

## Second review fixes (PR #26, 2026-12-29)

An independent review ran each option's copyable code on a blank page (`copy-check.mjs`). It found that several
snippets did less than their card said. Fixed:

- **Shimmer:** the copy clears `inert` and `aria-busy` after the load, inside `try`/`finally`.
- **Both reduced-motion switches:** see "Reduced motion goes to the end state" above. Before this fix, the FLIP
  options still glided under `<html data-motion="reduce">`, and the breathing status blinked.
- **Breathing status label:**
  - Its spec is now one breath (680 ms), so it is labelled `max-duration` and `fits: false`.
  - `sees` says the breath repeats.
  - The loop stops by elapsed time, by 4 s.
- **Announcements the cards promise** are now written by the copied code: the undo strip, swipe off, move
  buttons, done drop, breathing status, spinner, steps and both skeletons.
- **Select glide:** the copy wires its own listbox. Click, the arrow keys, Home and End move the choice and the
  focus. At setup it puts the mark under the chosen option, with no glide.
- **Guards and error paths:**
  - a second press while busy does nothing (button, panel line, breathing status);
  - `try`/`finally` around every load;
  - the spinner snaps back before a second payment;
  - the panel line is reset at the next refresh, so it no longer shrinks as it fades;
  - swipe off moves focus at once to a row that stays, so two quick Dones never leave focus on `<body>`.
- **Skeletons:** at rest they are not busy and the bones are hidden from screen readers. They are busy only
  while a load runs, and announce "Loading…" and "Loaded".
- **Smaller fixes:**
  - the ink word's copy pops when full;
  - insert tint's copy keeps the tint under reduced motion, as its sentence says;
  - the stepped bar ignores progress with an unknown total;
  - the spinner no longer lists `opacity`;
  - the copied spring read is trimmed, with a fallback.
- **Travel and scale figures** now count the easing's overshoot everywhere, as the hop dots already did:

  | Option | Figure |
  |---|---|
  | insert glide | 47 px |
  | move buttons | 46 px (one row plus the gap) |
  | select glide | 148 px |
  | done drop | 145 px, scale 0.997 to 1.033 |
  | ink word | scale 0.996 to 1.044 |

  No other label changed. Only the breathing status's did.
- **Swipe off is now a real swipe:** the row follows a finger or the mouse, and Done is the keyboard path.

## Left for later

- None of these options has history yet: no site has been offered them. A later lane adds `history-*.json` once
  one has.
- The select-glide mark is placed from the chosen row's `offsetTop` at selection time. An app whose rows
  change height (wrapping text after a resize) should call its `choose()` again from a `ResizeObserver`.
