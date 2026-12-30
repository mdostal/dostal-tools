# Story motion-catalogue-new-a2: dialogs and menus, form feedback

Ariadne epic motion-grading, rev 4.2, slice S9, decision D24. The owner asked on 2026-12-28 for new motion
options to suggest. This story adds twelve options to each of two core kinds, `dialogs-menus` and
`form-feedback`. Each one is something a person might choose, from calm to playful, with a live demo.

- Sources: `new/dialogs-menus.{json,css,js}`, `new/form-feedback.{json,css,js}`.
- Behaviour spec: `../specs/motion-catalogue-new-a2.feature`.
- Story test: `../../test/catalogue-new-a2.test.mjs`, which is in `npm test`.
- Base: dostal-tools `main` at `efcff92`. The line numbers below are pinned there.

## What was built

### Dialogs and menus (12)

| Option | Liveliness | Budget | What a person sees |
|---|---|---|---|
| `new-dm-dialog-fade` Quiet fade dialog | calm | fits | The dialog and the scrim fade in together over 200 ms. Nothing moves. |
| `new-dm-dialog-rise` Dialog rise with scrim | calm | fits | The dialog rises 4 px as it fades in, and the scrim darkens with it. |
| `new-dm-menu-origin` Menu from its button | calm | fits | The menu fades in and grows from 96 % to full size, out of the corner it is anchored to. |
| `new-dm-popover-fade` Fade-only popover | calm | fits | A small panel fades in over 140 ms and out over 100 ms, without moving. |
| `new-dm-menu-stagger` Menu with item stagger | lively | fits | The items follow one another 30 ms apart, on open only. The delay stops growing at the sixth item, so even a long menu finishes in 310 ms. |
| `new-dm-dialog-zoom` Grows from its button | lively | max-travel, scale-range | The dialog grows out of the button that opened it, from 60 % of its size; its centre travels about 205 px. |
| `new-dm-drawer-side` Side drawer | lively | max-duration, max-travel | A panel slides in from the right on a drawer curve. |
| `new-dm-sheet-bottom` Bottom sheet | lively | max-duration, max-travel | A sheet with a grip slides up from the bottom edge. |
| `new-dm-menu-unfold` Menu unfolds downward | lively | properties | The menu is uncovered top-down with `clip-path`. |
| `new-dm-menu-glide` Gliding highlight | lively | max-travel | A single tinted pill glides from item to item. |
| `new-dm-dialog-spring` Springy pop dialog | playful | max-duration, max-travel, scale-range | The dialog pops up on a spring that overshoots, then settles. |
| `new-dm-menu-bounce` Bouncy menu | playful | max-duration, max-travel, scale-range | The menu springs out of its button from 70 % of its size. |

**Focus handling, in every demo.**

- **Dialogs** are native `<dialog>` elements opened with `showModal()`:
  - The page behind becomes inert, and focus moves to the `autofocus` control.
  - Escape runs the closing motion first: `cancel` is prevented, then `close()` is called.
  - A click on the scrim closes the dialog.
  - Focus goes back to whatever opened it, which may be the page's Play button.
- **Menus** follow the menu-button pattern:
  - The button has `aria-haspopup="menu"` and `aria-expanded`.
  - Enter, Space or Arrow Down opens the menu and focuses the first item. The arrow keys, Home and End move between items.
  - Escape closes the menu and focus goes back to the button. Tab closes it and moves on.
  - A press outside closes it.
- **The popover** is a non-modal `role="dialog"` panel. Its buttons stay in Tab order, and Escape closes it and focus goes back to the button.

`test/catalogue-new-a2.test.mjs` checks each of these at normal and at reduced motion. To show that it
catches real faults, I planted three: the menu's focus return removed, the Escape handler removed, and
`show()` used instead of `showModal()`. The test failed on each. A planted missing focus return in the
dialog code was not caught, because Chromium itself puts focus back when a modal dialog closes. The demo
still does it explicitly.

Two more checks came from the code review. The zoom dialog must grow from its button on every open, not
only the first: it clears its last transform origin before it measures. On the old code the test saw a
different origin on the second open. A failed submit must name, with `aria-describedby`, text a person
can see. On the old code the success burst named a hidden status line, and the test failed. A success
after a failure must leave no error behind; on the old code Play left the red field and its message
next to the tick, and the test failed.

### Form feedback (12)

| Option | Liveliness | Budget | What a person sees |
|---|---|---|---|
| `new-ff-ring-grow` Focus ring that grows | calm | fits | The border turns blue and a soft ring grows around the field on focus. |
| `new-ff-error-calm` Calm error, no shake | calm | fits | The border turns red and a fix-it message fades in, rising 4 px. Focus goes to the field. |
| `new-ff-valid-check` Inline valid tick | calm | fits | A green tick fades in at the end of the field once the email is complete. |
| `new-ff-validity-tint` Validity colour change | calm | fits | The underline and the hint go from grey to green with a tick, or to red with a cross. |
| `new-ff-char-counter` Character counter | calm | fits | A thin line fills and the count ticks down. It turns amber, then red past the limit. |
| `new-ff-hint-focus` Hint lights up | calm | fits | A help line that is readable at rest darkens to full contrast on focus. |
| `new-ff-error-summary` Error summary that takes focus | calm | fits | A box above the form tints in, takes focus and links each problem to its field. |
| `new-ff-error-glow` Error glow | lively | fits | The red ring flares wide for a moment, then settles to a firm outline. |
| `new-ff-float-label` Floating label | lively | max-travel, scale-range | The label shrinks to 80 % and floats 10 px up on focus. It never disappears. |
| `new-ff-confirm-button` Button that confirms | lively | max-duration, max-travel | The button shows "Saving…" with a fill sweep, then "Saved ✓" in green. |
| `new-ff-strength-meter` Springy strength meter | playful | max-duration, scale-range | Four bars pop up on a spring and change from red to green, with a word for the strength. |
| `new-ff-success-burst` Success burst | playful | max-duration, max-travel, scale-range | A tick springs in and six dots burst out of it and fade. |

The spread: dialogs-menus has 4 calm, 6 lively and 2 playful options; form-feedback has 7 calm, 3 lively
and 2 playful. Thirteen of the 24 fit the house budget. The rest are labelled with exactly the rules they break, which
`validate.mjs`'s `labelProblems` checks (`catalogue/validate.mjs:253`, README "How a label is judged",
`catalogue/README.md:197`).

## Why it is built this way

- **State is set with attributes, never by changing class names.** The floor's layout check keys every
  element by its tag and `class` (`test/catalogue-browser.test.mjs:126`). If a stable option toggled
  `.is-open`, the check would read it as a layout change. So stable options use `data-open`,
  `data-shown`, `data-state`, `aria-invalid` and `aria-expanded` instead. The README says state classes
  are fine (`catalogue/README.md:85-86`), so a later lane may hit this too: see "For the orchestrator".
- **Menus stay in the page's layout.** They are positioned absolutely and hidden with `visibility`. The
  hide is delayed by script until the closing fade has run, so the fade shows and a closed menu is never
  in Tab order. They do not use `transition: visibility`, which would break the `properties` rule.
  Nothing reflows, so the menus are `layout: stable`.
- **Dialogs are `layout: changes`.** A `<dialog>` goes from `display: none` to shown, which the floor
  counts as a change inside the container. Nothing outside the container moves, and the floor checks
  that. The error summary is also `changes`, because a fixed problem's line is hidden.
- **Each reduced-motion block matches the open state's specificity.** It lists selectors like
  `.dm-drawer[data-open]`, so a `transition` set on the open state cannot outrank it. The first browser
  run caught four options where this was missing.
- **The copyable code works on its own page, not only in the catalogue.** An independent review ran
  each option's `use.css` and `use.js` alone, in a blank page, and found eight faults. All are fixed:
  - Each script is in a `{ }` block with `const` functions, so two copies can share a page, and none of
    them replaces `window.open` or `window.close`.
  - Every `reduce()` also reads `html[data-motion="reduce"]`.
  - A dialog returns focus to its opener even when a click left focus on `<body>`, as Safari does.
  - A dialog is found from its opener's `aria-controls`, so two dialogs of one option each open their own.
  - Each menu's markup comment includes the wrapper that places it under its button.
  - Form fields are `background: transparent`, so typed text keeps its contrast on a dark page.
  - The success burst sets its own `--ff-bad`, and the story test checks every block sets the variables it uses.
  - The error summary keeps its title's line even while it is empty, so filling it moves nothing.
- **Limits, on purpose.** A menu opens below its button and does not flip at the viewport edge, so leave
  room under it. A dialog does not lock the page's scroll. Each copy says so in its comment.
- **Colours keep their contrast on light and dark.** Red, green, amber and blue are each mixed with
  `currentColor` (`--ff-bad`, `--ff-good`, `--ff-warn`, `--ff-focus`). The same token reads dark on a
  light page and light on a dark one. Field borders are `currentColor` at 55 %, which is 3:1 or more
  against the page.
- **Colour is never the only signal.** The validity tint adds a tick or a cross, the strength meter adds
  a word, and errors set `aria-invalid` and point the field's `aria-describedby` at the message. The
  counter and the valid tick announce only when their state changes, not on every key.
- **There is no shake.** Errors tint, fade and focus. The livelier error option flares a ring (box-shadow)
  instead of moving the field.
- **Names stay in the lane.** Ids start with `new-dm-` or `new-ff-` and classes with `dm-` or `ff-`.
  Tokens start with `--dm-` or `--ff-`, or are kit tokens at the kit's values. The story test checks all
  three.

## Where it came from (all MIT)

- **motion-vocabulary** (`skills/motion-vocabulary/SKILL.md`):
  - line 17: a still end state under reduced motion;
  - line 103: the budget;
  - line 179: accessibility is not a preference.
- **Emil Kowalski's skills** (https://github.com/emilkowalski/skills, MIT):
  - the transform origin at the trigger for popovers and menus;
  - modal and drawer timing (200 to 500 ms) and the drawer curve `cubic-bezier(0.32, 0.72, 0, 1)`;
  - "never scale(0)", and a 30 to 80 ms stagger.

  "Grows from its button" goes against its advice that modals stay centred. That is on purpose: it is
  one choice among twelve, and its card says so in its sources.
- **Vercel Web Interface Guidelines** (https://github.com/vercel-labs/web-interface-guidelines):
  - put errors inline and focus the first error on submit;
  - announce validation politely, use `:focus-visible` and never remove an outline without a replacement;
  - add `overscroll-behavior: contain` in modals, drawers and sheets;
  - keep the submit button enabled until the request starts.

Only ideas, timings and rules were taken. No code or text came from dostal-tools-internal, from a vendor
skill, or from a non-MIT source.

## Checks run

The commands are listed in the PR. In short:

- `node catalogue/validate.mjs --min-per-kind 10 --kinds dialogs-menus,form-feedback`
- `npm test` in `motion-kit/`, which runs the floor on every option and the story test.
- `python3 -m pytest tests` from the repo root.
- A visual check of both kinds in the built `catalogue.html`:
  - every option at rest and in its end state;
  - light and dark stages, desktop and phone;
  - built and screenshotted in scratch, nothing committed.

## For the orchestrator

- `motion-kit/package.json`: the `test` script is now `node --test "test/*.test.mjs"`, as the orchestrator
  asked. It runs the same four files as before, and a later lane's test file is picked up without editing
  this line again. That one line is outside the story's `files_to_modify`.
- The test file and `specs/motion-catalogue-new-a2.feature` are new files with this story's name, outside
  `files_to_modify`. The common brief puts the feature file there.
- The README's "state classes such as `.is-open` after it are fine" holds for the validator. It does not
  hold for a `layout: stable` option, because the floor reads a class change as a layout change.
  Consider a README note at release.
