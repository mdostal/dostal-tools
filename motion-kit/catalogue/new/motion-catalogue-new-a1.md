# New options: text links, and tabs and navigation (story motion-catalogue-new-a1)

Ariadne epic motion-grading, rev 4.2, slice S9, decision D24. The owner asked (2026-12-28) for new pieces to
suggest. This lane adds 11 text-link options and 12 tabs-and-navigation options to `new/`, each with a live demo,
written so that a person choosing between them sees a real difference in feel, from calm to playful. The behaviour
spec is [`../specs/motion-catalogue-new-a1.feature`](../specs/motion-catalogue-new-a1.feature), written before the
options.

## What was built

### Text links (`new/text-links.*`, ids `new-tl-*`, classes `ntl-*`)

Every link keeps a visible underline (or, for the arrow link, a clear arrow) at rest, so it reads as a link with no
motion at all. Nine of the eleven fit the house budget.

| Option | Name | Feel | Budget | What someone sees |
|---|---|---|---|---|
| `new-tl-sweep-through` | Sweep through | calm | fits | A line draws in from the start and, on leaving, carries on out through the far end instead of rewinding. |
| `new-tl-centre-grow` | Grow from the centre | calm | fits | A line grows outward from the middle of the link to both ends. |
| `new-tl-tint` | Colour only | calm | fits | Nothing moves: the underline turns solid and a soft tint fills in behind the words. |
| `new-tl-underline-rise` | Underline rises | calm | fits | The faint line rises 3 px to meet the words and turns solid. |
| `new-tl-underline-swell` | Underline swells | calm | fits | The thin underline swells upward into a soft band behind the lower half of the words. |
| `new-tl-pointer-side` | From the pointer's side | lively | fits | The line draws in from the side the pointer came in, and leaves toward the side it goes out. |
| `new-tl-arrow-nudge` | Arrow nudge | lively | fits | The arrow after the words steps 4 px forward; the words stay still. |
| `new-tl-highlighter` | Highlighter sweep | lively | fits | A soft highlight sweeps across the words from the start, like a marker pen. |
| `new-tl-bracket-hug` | Bracket hug | playful | fits | Square brackets spring in from either side and hug the link. |
| `new-tl-wave` | Wave underline | playful | outside: max-duration, max-travel, properties, no-keyframes | The straight underline folds away; a wavy one fades in and ripples once. |
| `new-tl-elastic` | Elastic underline | playful | outside: max-duration, scale-range | A line shoots out, overshoots the end a little and settles back. |

The seed already has `kit-thread-underline` (a line drawn from the start over the underline), so the kind holds 12.

### Tabs and navigation (`new/tabs-navigation.*`, ids `new-tn-*`, classes `ntn-*`)

| Option | Name | Feel | Budget | What someone sees |
|---|---|---|---|---|
| `new-tn-indicator-slide` | Indicator slide | calm | outside: max-travel | A 2 px line slides to the chosen tab; the panel swaps at once. |
| `new-tn-fade-swap` | Fade swap | calm | fits | Nothing travels: the tab lines fade across and the panels crossfade. |
| `new-tn-underline-grow` | Underline grows | calm | fits | The chosen tab's underline grows from its centre as the old one shrinks. |
| `new-tn-panel-rise` | Panel rise | calm | fits | The new panel fades in rising 4 px; the old one fades out a little faster. |
| `new-tn-sticky-shadow` | Shadow on scroll | calm | fits | Once text scrolls under the navigation bar, the bar takes a soft shadow and a hairline. |
| `new-tn-scroll-spy` | Section marker | calm | fits | As an article scrolls, the side list marks the section being read. |
| `new-tn-pill-glide` | Pill glide | lively | outside: max-travel | A soft pill glides behind the chosen tab and settles with a small spring. |
| `new-tn-direction-slide` | Direction slide | lively | outside: max-travel | The new panel slides in 24 px from the side of the chosen tab. |
| `new-tn-clip-reveal` | Clip reveal | lively | outside: properties | A filled copy of the tab row is revealed over the chosen tab, so fill and text change together. |
| `new-tn-follow-highlight` | Follow highlight | lively | outside: max-travel | A soft highlight follows the pointer (or keyboard focus) along a navigation bar. |
| `new-tn-hop-dot` | Hopping dot | playful | outside: max-travel, scale-range, no-keyframes | A dot hops in an arc to the chosen tab and lands with a squash. |
| `new-tn-stretch` | Stretchy line | playful | outside: properties | The line stretches toward the chosen tab, leading end first, and its tail catches up. |

Spread (acceptance criterion 2): text links 5 calm, 3 lively, 3 playful; tabs and navigation 6 calm, 4 lively,
2 playful.

## Why it is built this way

- **Labels are true, not flattering.** Every `budget.trips` is exactly what Ariadne's guard finds in the option's CSS
  plus what its spec breaks (README, "How a label is judged"). An indicator that slides across three tabs travels
  more than 4 px; that is said, not hidden. `travelPx` in the spec is measured on the demo (tabs 20 rem wide:
  213 px for the slide and the dot, about 222 px for the spring pill with its overshoot, 264 px across the 22 rem
  navigation bar). The springy options carry their overshoot in the spec (`scale: [0, 1.07]` for the elastic line,
  3.2 px for the brackets).
- **Calm options sit inside the budget, with one exception.** Line draws use `background-size` or a one-axis
  `scaleX(0)` to `1`; tints use colour and `box-shadow`; nothing reflows. Indicator slide reads calm but its line
  travels across the tabs, so it is labelled outside (`max-travel`).
- **A clip or a background-size draw is not travel.** Clip reveal and Stretchy line declare `travelPx: 0` although
  their visible edge sweeps about 213 px: nothing is translated, which is how the catalogue counts travel. Both are
  labelled outside the budget anyway (`properties`, for the `clip-path` transition).
- **Tabs follow the ARIA tabs pattern.** The selected tab is the only one in the Tab order; Left, Right, Home and End
  select and focus; panels that are not selected are `inert` (so they cannot be reached and are hidden from
  assistive tech). Panels sit in one grid cell, so a switch never changes the size of anything.
- **State is in attributes, not classes** (`aria-selected`, `inert`, `aria-current`, `data-ntn-*`). The floor test's
  layout check keys on each element's class list, and an attribute is also what a site's own code would set.
- **A script that answers the pointer answers mouse pointers only, where the device can hover** (pointer side, follow
  highlight), so a tap never leaves a highlight behind. Keyboard focus (`:focus-visible`) shows the same end state.
- **Reduced motion replaces, it does not delete.** Every option has its own `prefers-reduced-motion: reduce` block
  and the `html[data-motion="reduce"]` copy; the state still changes (the line shows, the pill moves), nothing travels.
  Keyframe options also set `animation: none` there.
- **Self-contained CSS.** Each `@option` block repeats the tab structure it needs, so a person copies one block and it
  works. Kit tokens are copied with the kit's values (`--mk-ease-out`, `--mk-ease-in-out`, `--mk-spring`).
- **Neutral demos.** `currentColor`, colour mixes of it and neutral greys only; no pictures were needed, so this lane
  adds nothing to `new/demo/`.

## Sources (all MIT; ideas and rules, no code copied)

- motion-vocabulary skill, dostal-tools: the budget, the frequency rule (things seen all day get a tint or a line),
  the light spring, the thread underline as the base line, the dark-theme note on shadows.
- Emil Kowalski's skills, design engineering (https://github.com/emilkowalski/skills, MIT): the frequency table, easing
  choice (ease-out to enter, ease-in-out to move on screen), exits faster than entries, and the clipped copy for a tab
  indicator (Clip reveal: its idea and timing, 250 ms ease-in-out, from `skills/emil-design-eng/RECIPES.md`; the code is
  written anew here).
- Vercel Web Interface Guidelines (https://github.com/vercel-labs/web-interface-guidelines): hover gated to fine
  pointers, `:focus-visible` over `:focus`, honour reduced motion, list transition properties, set
  `transform-origin`, sticky headers must not cover focus, `overscroll-behavior: contain` on inner scrollers.

Nothing was taken from dostal-tools-internal or from a source that is not MIT.

## Checks

```sh
cd motion-kit
node catalogue/validate.mjs --min-per-kind 10 --kinds text-links,tabs-navigation
node -e 'for (const k of ["text-links","tabs-navigation"]) { const o = require(`./catalogue/new/${k}.json`).options; const n = (l) => o.filter((x) => x.liveliness === l).length; console.log(k, "calm", n("calm"), "lively", n("lively"), "playful", n("playful")); }'
npm test
```

## Seen in the built page

Built into a scratch folder (not committed) and looked at on a desktop and a phone, light and dark stages, at rest
and at each option's end state. One thing outside this lane: on a dark stage the page's own link colour
(`--cat-accent`, `#2f5d8a`, set in `build.mjs`) is low-contrast against `#16181b`; the options use `currentColor`,
so they follow whatever link colour a site sets, but the page's dark stage should set a lighter accent.
