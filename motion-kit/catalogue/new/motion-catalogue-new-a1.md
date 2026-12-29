# New options: text links, and tabs and navigation (story motion-catalogue-new-a1)

Ariadne epic motion-grading, rev 4.2, slice S9, decision D24. The owner asked (2026-12-28) for new pieces to
suggest. This lane adds 9 text-link options and 12 tabs-and-navigation options to `new/`, each with a live demo,
written so that a person choosing between them sees a real difference in feel, from calm to playful. The behaviour
spec is [`../specs/motion-catalogue-new-a1.feature`](../specs/motion-catalogue-new-a1.feature), written before the
options.

After the independent review of PR #23 (REQUEST_CHANGES, 2026-12-28) the orchestrator cut two text links that
repeated others (`new-tl-sweep-through`, the seed's thread underline again, and `new-tl-underline-swell`, a third tint
fill). Text links stay at ten with the seed `kit-thread-underline`.

## What was built

### Text links (`new/text-links.*`, ids `new-tl-*`, classes `ntl-*`)

Every link keeps a visible underline (or, for the arrow link, a clear arrow) at rest, so it reads as a link with no
motion at all. Seven of the nine fit the house budget (all but the wave and the elastic line).

| Option | Name | Feel | Budget | What someone sees |
|---|---|---|---|---|
| `new-tl-centre-grow` | Grow from the centre | calm | fits | A line grows outward from the middle of the link to both ends. |
| `new-tl-tint` | Colour only | calm | fits | Nothing moves: the underline turns solid and a soft tint fills in behind the words. |
| `new-tl-underline-rise` | Underline rises | calm | fits | The faint line rises 3 px to meet the words and turns solid. |
| `new-tl-pointer-side` | From the pointer's side | calm | fits | The line draws in from the side the pointer came in, and leaves toward the side it goes out. |
| `new-tl-arrow-nudge` | Arrow nudge | lively | fits | The arrow after the words steps 4 px forward; the words stay still. |
| `new-tl-highlighter` | Highlighter sweep | lively | fits | A soft highlight sweeps across the words from the start (the left, in left-to-right text), like a marker pen. |
| `new-tl-bracket-hug` | Bracket hug | playful | fits | Square brackets spring in from either side and hug the link. |
| `new-tl-wave` | Wave underline | playful | outside: max-duration, max-travel, properties, no-keyframes | The straight underline folds away; a wavy one fades in and ripples once. |
| `new-tl-elastic` | Elastic underline | playful | outside: max-duration, scale-range | A line shoots out, overshoots the end a little and settles back; on the way out it simply shrinks back. |

The seed already has `kit-thread-underline` (a line drawn from the start over the underline, calm), so the kind holds 10.

### Tabs and navigation (`new/tabs-navigation.*`, ids `new-tn-*`, classes `ntn-<option>-*`)

Five of the twelve fit the house budget; every indicator that crosses the tabs is labelled outside (`max-travel`).

| Option | Name | Feel | Budget | What someone sees |
|---|---|---|---|---|
| `new-tn-indicator-slide` | Indicator slide | calm | outside: max-travel | A 2 px line slides to the chosen tab; the panel swaps at once. |
| `new-tn-fade-swap` | Fade swap | calm | fits | Nothing travels: the tab lines fade across and the panels crossfade. |
| `new-tn-underline-grow` | Underline grows | calm | fits | The chosen tab's underline grows from its centre as the old one shrinks. |
| `new-tn-panel-rise` | Panel rise | calm | fits | The new panel fades in rising 4 px; the old one fades out a little faster. |
| `new-tn-sticky-shadow` | Shadow on scroll | calm | fits | The bar sticks to the top of its scroll box; once text scrolls under it, it takes a soft shadow and a hairline. |
| `new-tn-scroll-spy` | Section marker | calm | fits | As an article scrolls, the side list marks the section being read. |
| `new-tn-pill-glide` | Pill glide | lively | outside: max-travel | A soft pill glides behind the chosen tab and settles with a small spring. |
| `new-tn-direction-slide` | Direction slide | lively | outside: max-travel | The new panel slides in 24 px from the side of the chosen tab (in left-to-right order). |
| `new-tn-clip-reveal` | Clip reveal | lively | outside: max-travel, properties | A solid fill in the text colour slides to the chosen tab and its label flips to the page colour in step, because the fill is a clipped copy of the row. |
| `new-tn-follow-highlight` | Follow highlight | lively | outside: max-travel | A soft highlight follows the pointer (or keyboard focus) along a navigation bar. |
| `new-tn-hop-dot` | Hopping dot | playful | outside: max-travel, scale-range, no-keyframes | A dot hops in an arc to the chosen tab and lands with a squash. |
| `new-tn-stretch` | Stretchy line | playful | outside: max-travel, properties | The line stretches toward the chosen tab, leading end first, and its tail catches up. |

Spread (acceptance criterion 2): text links 4 calm, 2 lively, 3 playful (5 calm with the seed); tabs and navigation
6 calm, 4 lively, 2 playful.

## Why it is built this way

- **Labels are true, not flattering.** Every `budget.trips` is exactly what Ariadne's guard finds in the option's CSS
  plus what its spec breaks (README, "How a label is judged"). An indicator that slides across three tabs travels
  more than 4 px; that is said, not hidden. `travelPx` in the spec is measured on the demo (tabs 20 rem wide:
  213 px for the slide, the dot, the clip reveal and the stretchy line, about 222 px for the spring pill with its
  overshoot, 264 px across the 22 rem navigation bar). The springy options carry their overshoot in the spec
  (`scale: [0, 1.07]` for the elastic line on the way in, 3.2 px for the brackets).
- **Calm options sit inside the budget, with one exception.** Line draws use `background-size` or a one-axis
  `scaleX(0)` to `1`; tints use colour and `box-shadow`; nothing reflows. Indicator slide reads calm but its line
  travels across the tabs, so it is labelled outside (`max-travel`).
- **Travel is counted one way everywhere: how far the thing you see moves.** An indicator that crosses the tabs
  travels, whether it is translated (slide, pill, dot) or clipped (clip reveal, stretchy line: 213 px, `max-travel`).
  A line that grows in place (centre grow, underline grow, the highlighter's background-size sweep) does not travel.
  Clip reveal and Stretchy line also trip `properties` for the `clip-path` and custom-property transitions.
- **Any number of tabs, any starting tab.** `tabs()` sets `--ntn-n` (the tab count) and `--ntn-i` (the selected
  index) on the root when it starts, from the tab the markup marks `aria-selected="true"`, then finishes any
  transition so nothing slides on load. The CSS sizes everything from them: `repeat(var(--ntn-n), 1fr)`,
  `calc(100% / var(--ntn-n))`, and for the clipped ones `(var(--ntn-n) - 1 - var(--ntn-i))` for the far end. The CSS
  defaults (`--ntn-n: 3; --ntn-i: 0`) only matter before the script runs. Follow highlight reads its link count the
  same way. Every tab `use.js` starts with a markup sketch, since the demo markup is not part of what a person copies.
- **Each option has its own part names** (`ntn-slide-bar`, `ntn-shadow-bar`, `ntn-pill-thumb`, ...), always under a
  child selector of its own root, so two options on one page never style each other, and no rule styles the copier's
  own content (demo text spacing lives in the demo markup).
- **Elastic exits plainly.** The spring runs only on `:hover` and `:focus-visible`; leaving uses a 160 ms ease-out,
  so the line never overshoots past zero on the way out.
- **Clip reveal is a solid fill.** The copy's background is the text colour the row inherits and its labels are
  `--ntn-clip-ink` (default `Canvas`, the page colour), so the fill and the label colour change in the same frame.
- **Shadow on scroll is really sticky.** The bar is `position: sticky; top: 0` inside the scroll box a person gives
  it; the box itself (height, overflow) is theirs, not in the copied CSS. Because a stuck bar's offset changes as the
  box scrolls, it is labelled `layout: "changes"`.
- **Contrast.** Unselected tabs use 72% of the text colour (raised from 66%). That stays above 4.5:1 only when the
  text colour itself is strong: dark text on white needs about 10.4:1 or more (`#404040` or darker; the demo's
  `#1d1f22` gives 6.5:1); on a dark page, light text of about 7.6:1 or more (the demo's `#e9eaec` on `#16181b`
  gives 8.2:1). A site with paler text should raise the 72%.
- **Left-to-right is assumed where it shows.** The elastic line, the highlighter and the arrow start from the left in
  left-to-right text and have `:dir(rtl)` rules that flip them; the direction slide and the tab indicators follow the
  tabs' order in left-to-right layout, which the sees sentences say.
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
