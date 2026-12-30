# The motion option catalogue

One public set of motion options, by kind, for people to choose from. Each option has a live demo, a
label saying whether it fits the house motion budget, what happens under reduced motion, its keyboard
twin, how it behaves on touch, and its code. Ariadne pins a release of it and offers its options on any
product (Ariadne decision D24); people choose, a panel only advises.

- Sources live here, one file per kind per tier, so parallel work never edits the same file.
- `validate.mjs` checks them. `build.mjs` turns them into `catalogue.json` and `catalogue.html`.
- The release build is committed in `dist/` (version 1.0.0) and copied, same bytes, to
  `docs/motion-kit/catalogue/dist/` for Pages. A test checks both equal a fresh build.
- The budget is [`../budget.json`](../budget.json): the rules and limits of Ariadne's UI motion guard, as data.

## Layout

```
motion-kit/
  budget.json                    the one budget: a rule id, a sentence and limits per rule
  catalogue/
    seed/<kind>.json             the kit's own pieces (motion-kit.js and motion-kit.css)
    harvest/<kind>.json          options taken from earlier options pages
    new/<kind>.json              options made for the catalogue
    <tier>/<kind>.css            one "/* @option <id> */" block per option: its CSS (use.css)
    <tier>/<kind>.js             the demo module for options that need a script (optional)
    <tier>/demo/                 the demo pictures that tier's options use (neutral, the catalogue's own)
    history-<name>.json          where options were offered and picked: { "<option id>": [entries] }
    <tier>/history-<name>.json   the same, kept by the lane that fills the tier (both places are read)
    <tier>/handoff-<name>.json   a lane's notes for the next lane: not read by validate or build
    dist/                        the release build (npm run catalogue:release); never edited by hand
    validate.mjs, build.mjs, release.mjs, README.md, specs/
```

Lanes that fill `harvest/` and `new/` in parallel each add their own files there: `<kind>.json` (+ `.css`,
`.js`), `history-<lane>.json`, `handoff-<lane>.json` and any `*.md` report. Only `<kind>.*` and `history-*.json`
are read; a lane never edits another lane's file. A harvest lane may file its own new fillers (`ha-new-*` or
`new-*` ids) under `harvest/`, beside the options it took. At release every `handoff-*.json` is filed: each item is
done or written here, and the file holds only `lane`, `date` and an empty `handedOff` list (a test checks it).

A file's name is its kind. The kinds, in page order:

| Core kinds (at least ten options each at release) | Extra kinds (no minimum) |
|---|---|
| `cards`, `solid-buttons`, `outline-buttons`, `text-links`, `images-viewer`, `page-changes`, `thumbnails`, `scroll-reveals`, `theme-switch`, `loading-progress`, `rows-lists`, `tabs-navigation`, `dialogs-menus`, `form-feedback`, `toasts-notices` | `toggles-switches`, `search`, `counters`, `avatars-groups`, `carousels`, `text-effects` |

## Commands

From `motion-kit/`:

```sh
node catalogue/validate.mjs                                   # every source, every rule, ten options per core kind
node catalogue/validate.mjs --min-per-kind 0                  # the same with no minimum (a source still filling up)
node catalogue/build.mjs <out-dir> [--version 1.0.0]          # writes the built files to <out-dir>
npm run catalogue:release                                     # the release: catalogue/dist/ at version 1.0.0, and its Pages copy
npm test                                                      # the kit, the catalogue and the page floor
CATALOGUE_SOURCE=<dir> node --test test/catalogue-browser.test.mjs   # the page floor on another source dir
CATALOGUE_ONLY=<id,id> node --test test/catalogue-browser.test.mjs   # the per-option floor for those options only
```

The test files (`npm test` runs them all):

| File | What it checks |
|---|---|
| `test/catalogue.test.mjs` | the budget, validate, the build, the release in `dist/`, the page's contrast and this README (no browser) |
| `test/catalogue-browser.test.mjs` | the floor on the built page, typed View Transitions and tabs from the keyboard (Chromium) |
| `test/catalogue-spread.test.mjs` | the liveliness spread in each core kind (no browser) |
| `test/catalogue-release.test.mjs` | the release's swap: both copies change together, a failed step puts both back (no browser) |
| `test/catalogue-wcag222.test.mjs` | loaders stop or pause within 5 s (WCAG 2.2.2, Chromium) |
| `test/catalogue-sweep.test.mjs` | every `use.js`, read without a browser |
| `test/catalogue-copy.test.mjs` | each option's copyable code alone and beside others (Chromium) |
| `test/catalogue-copy-behaviour.test.mjs` | what some copies promise to do: switches flip, Clear refocuses, the notice dismiss chain and cap, the undo timer holds and times out (Chromium) |
| `test/catalogue-planted.test.mjs` | the floor's reduced, typed View Transition and tabs checks, and the 2.2.2 check, each fail on a planted source in `test/fixtures/planted-source/` (Chromium) |
| `test/motion-kit.test.mjs` | the kit demo page (Chromium) |

Variables for the browser floor: `CATALOGUE_ONLY=<id,id>` runs the per-option tests for those options only (for
planted-fault runs), and `CATALOGUE_CONCURRENCY=<n>` sets how many options run at a time (default 4). For the floor
and `test/motion-kit.test.mjs`, `CPU_THROTTLE=<n>` slows Chromium's CPU n times and `ANIM_SLOW=<n>` plays every
animation n times slower, to stand in for a busy host. The waits are on state, so the tests still pass under both.
`CATALOGUE_SOURCE=<dir>` runs the floor, the 2.2.2 test, the sweep and the copy test on another source directory.

Where the test builds go: `test/catalogue.test.mjs`, `test/catalogue-new-a2.test.mjs` and the floor (`test/floor.mjs`)
build the catalogue into a new folder in the system temp folder (`$TMPDIR`, else `/tmp`), a few MB each, and remove it
when they end; a run that is killed leaves it behind. On a host where `/tmp` is small, shared with other jobs or must
stay clean, run with `TMPDIR=<scratch dir> npm test`, so the builds land in a folder of your own.

Variables for the copy tests (`test/catalogue-copy.test.mjs`, `test/catalogue-copy-behaviour.test.mjs`; their shared
harness is `test/copy-harness.mjs`): `COPY_ONLY=<id,id>` checks those options only,
`COPY_CONCURRENCY=<n>` sets how many copies run at a time (default 8), `CATALOGUE_SOURCE=<dir>` reads another source
directory, and `COPY_TIMING=1` prints how long each copy's checks took and what each script really moved.

`--min-per-kind` (default 10) counts options by their own `kind`, not `alsoFits`. By default it applies to
the fifteen core kinds only; the extra kinds have no minimum. `--kinds a,b` narrows it to the kinds named
(an extra kind named there is counted too). The library calls (`validateCatalogue`, `build`) default to 0, so a
small test source passes. Both commands take `--source <dir>` to read another source directory. Every
problem is printed as `<file>: option "<id>": <what>`; the exit code is 1 when there is one.

To look at the page: `npm run demo` serves `motion-kit/`, so the release opens at
`http://127.0.0.1:4180/catalogue/dist/catalogue.html`. For another build, write it to a folder under your scratch
directory and serve that (module scripts do not run from `file://`), for example `python3 -m http.server -d <out-dir>`.

## How to add an option (ten to a kind, say)

1. **Pick the file.** `new/<kind>.json` for a new option, `harvest/<kind>.json` for one taken from an
   options page. If the file is not there yet, create it as `{ "options": [] }`.
2. **Pick an id.** Lower-case letters, digits and hyphens, unique in the whole catalogue. Start it with
   where it came from so lanes never clash: the seed uses `kit-`; use, for example, `new-cards-` or
   `h-<page>-`. The demo id is `demo-<id>`.
3. **Write the CSS** in `<kind>.css`, after a marker line of its own:
   ```css
   /* @option new-cards-tint-rise */
   :root { --mk-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1); }
   .nc-tint-rise { transition: transform 160ms var(--mk-ease-out), background-color 160ms var(--mk-ease-out); }
   .nc-tint-rise:focus-visible { transform: translateY(-2px); background-color: color-mix(in srgb, currentColor 6%, transparent); }
   @media (hover: hover) and (pointer: fine) {
     .nc-tint-rise:hover { transform: translateY(-2px); background-color: color-mix(in srgb, currentColor 6%, transparent); }
   }
   @media (prefers-reduced-motion: reduce) {
     .nc-tint-rise { transition: none; }
     .nc-tint-rise:hover, .nc-tint-rise:focus-visible { transform: none; }
   }
   html[data-motion="reduce"] .nc-tint-rise { transition: none; }
   ```
   The block runs to the next marker. It is the option's `use.css`, exactly what a person copies, and it is
   all the page loads for the option, so it must stand alone:
   - Give it its own class names (a class that leads a selector belongs to one option). State classes such
     as `.is-open` after it are fine.
   - Set every token you use in its own `:root` block. A token two options set must have one value; the kit's
     are `--mk-fast: 160ms`, `--mk-base: 260ms`, `--mk-slow: 520ms`,
     `--mk-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1)` and `--mk-spring` (copy them from `motion-kit.css`).
     A block may also read the kit's hook variables, always with a fallback: `--mk-toast-bg`, `--mk-toast-fg`,
     `--mk-toast-border`, `--mk-focus` and `--mk-error` (for example `var(--mk-focus, currentColor)`). It never
     reads a catalogue page token such as `--cat-ink`.
   - Put a hover that moves inside `@media (hover: hover)`, and give it a `:focus-visible` twin **outside**
     that media query, so a keyboard on a touch screen sees the twin too.
   - Add its own `prefers-reduced-motion: reduce` block that sets `transition: none` (plus the
     `html[data-motion="reduce"]` copy, which the page's "Reduce motion" button and the kit's script use).
     There is no shared stylesheet that does it for every option: see "How a label is judged" below.
   - No site's brand colours, fonts, logos or pictures: kit tokens, `currentColor` and neutral greys only.
4. **Write the entry** in `<kind>.json` (every field is below):
   ```json
   {
     "id": "new-cards-tint-rise",
     "kind": "cards",
     "name": "Tint and rise",
     "sees": "The card rises 2 px and takes a faint tint of its text colour.",
     "trigger": ["hover", "focus"],
     "spec": { "durationMs": 160, "easing": "cubic-bezier(0.2, 0.8, 0.2, 1)", "travelPx": 2, "scale": null, "properties": ["transform", "background-color"] },
     "liveliness": "calm",
     "budget": { "fits": true, "trips": [] },
     "reducedMotion": "The tint shows at once and the card does not rise.",
     "hoverTwin": "Keyboard focus rises and tints the card the same way.",
     "touch": "No hover on touch, so a tap never leaves the card raised.",
     "layout": "stable",
     "demo": "demo-new-cards-tint-rise",
     "demoHtml": ["<a class=\"cat-card nc-tint-rise\" href=\"#demo-new-cards-tint-rise\" data-cat-target><strong>A case study</strong><span>Point at it, or Tab to it.</span></a>"],
     "sources": [{ "title": "Where the idea came from", "url": "https://example.com/", "licence": "MIT", "took": "idea" }]
   }
   ```
5. **Label the budget.** Run `node catalogue/validate.mjs`. It runs Ariadne's guard over your CSS and reads
   your `spec`, then names every rule your `budget.trips` leaves out and every rule it names without cause
   (see "How a label is judged"). `fits` is true only when `trips` is empty. An option outside the budget is
   still a choice: the label says so.
6. **Add a script, if it needs one,** in `<kind>.js`:
   ```js
   export default {
     'new-cards-tint-rise': {
       setup(stage, kit) {            // stage: the demo element; kit: the motion-kit.js module
         return { play() {} };        // optional: runs the option once (the page's "Play" button, the tests)
       },
       head(kit) {},                  // optional: runs in a render-blocking module in <head> (View Transitions)
     },
   };
   ```
   The module must not touch the DOM when it is imported (`validate.mjs` imports it in Node to check its
   keys). An option whose code is a script also gives `use.js`: the code a person copies (see "use.js" below).
7. **Check the floor:** `npm test` (or just `node --test test/catalogue-browser.test.mjs`). Repeat for the next option.

## The option format

Every field is checked; a field that is not listed here fails validation.

| Field | Type | What it is |
|---|---|---|
| `id` | string | Unique, `a-z0-9-`. |
| `kind` | kind id | The file it is in. |
| `alsoFits` | kind ids | Other kinds it suits (optional). It is shown there as a link and does not count toward `--min-per-kind`. |
| `name` | string | Its name on the page. |
| `sees` | sentence | What a person sees, in plain words. |
| `trigger` | list | Any of `hover`, `focus`, `press`, `enter`, `load`, `scroll`, `change`, `navigate`. A `hover` needs `hoverTwin`. |
| `spec` | object | `durationMs`, `easing`, `travelPx`, `scale` (`[min, max]` or `null`) and `properties` (what moves), as the option really behaves, script included. With more than one mode, give the largest (and say which mode in `sees`). A script's smooth scroll is the property `scroll-position`; a View Transition is `view-transition`; motion a script repeats is `script-repeat`. How to measure: "The spec numbers" below. |
| `liveliness` | `calm` \| `lively` \| `playful` | How much it draws the eye. |
| `budget` | object | `{ fits, trips }`: the `budget.json` rule ids it breaks. |
| `reducedMotion` | sentence | What happens under `prefers-reduced-motion: reduce`. |
| `hoverTwin` | sentence | What a keyboard user sees instead of the hover. Required when `trigger` has `hover`. |
| `touch` | sentence | What happens on a touch screen. |
| `layout` | `stable` \| `changes` | `changes` when the option moves things inside its own container by design (insert, delete, collapse, stack, reorder). `stable` options may transform, fade and recolour but never reflow: the floor checks the layout boxes inside the demo. Nothing outside the container moves either way. |
| `use` | object | `{ js }` in the source; the build adds `css` from the `.css` block. Built: `{ css, js? }`. The rules for `js` are in "use.js" below. |
| `demo` | element id | The demo's container on `catalogue.html`; use `demo-<id>`. |
| `demoHtml` | string or lines | Source only: the demo's markup, placed inside the container. |
| `history` | list | Usually from `history-*.json` (below). |
| `sources` | list | `{ title, url (https), licence, took }`: where it came from and what was taken (`code`, `idea`, `timing`...). |

### The spec numbers

- `durationMs` runs from the trigger until the last thing stops: delays, stagger and a loader's iterations are
  included, and so are a script's own delays (a timer before the next step, as in new-rows-insert-tint,
  new-rows-done-drop and new-loading-ink-word).
- Numbers are measured at the demo's size. When one depends on how many items there are, or how big they are, say
  which: menu glide's `travelPx` 108 assumes the demo's four items (a 36 px pitch; three items give 72, nine give
  288). The same holds for tabs (213 for three tabs), follow-highlight (264 for four links) and FLIP rows (the row
  height).
- A resize counts its largest edge travel as `travelPx` and its size ratio as `scale` (new-viewer-expand grows from
  112 to 256 px: `travelPx` 144, `scale` 0.44).
- A typed View Transition's root group keeps the browser's 250 ms; only the option's own named groups are timed,
  and `durationMs` is theirs.
- `script-repeat` marks motion a script runs again and again (a timer or a loop), which no `@keyframes` shows. It
  trips `no-keyframes`, and `properties` because it is not a property.

### use.js

- Every `use.js` with code starts with a comment that sketches its markup: the HTML a person writes for it.
  `demoHtml` is the catalogue's demo, not what a person copies.
- Each `use.js` is one of three forms: a block `{ ... }` (a classic script), an ES module (import or export; paste
  it as `<script type="module">`), or a comment only, for a CSS-only option. A classic script declares nothing at
  the top level, so two copies on one page still run (inside a block write `const tabs = () => {}`, not
  `function tabs() {}`, which still makes a global).
- A script binds only to elements its option marks: its own leading class, its own `data-` value or an id its
  sketch shows. Never `h1`, `.row`, `a[href]` or a shared `data-` attribute across the whole document.
- State goes in `data-` or `aria-` attributes, not classes. A `layout: stable` option fails the layout check
  when it toggles a class.
- A script that reads `prefers-reduced-motion` also reads `html[data-motion="reduce"]` (`element.animate()`
  ignores the CSS `transition: none`).
- Dialogs do not lock page scroll; the copier adds a lock if the page needs one. `kit-image-viewer` does lock
  (`html.mk-viewer-open`).

### Demo markup

The demo container is a 16 rem tall box with the page's neutral colours. Mark the element the tests should
point at, tap and press with `data-cat-target` (otherwise they use the first focusable element), and make sure
Tab from the option's heading lands inside the demo: every demo has at least one focusable control. Neutral
pieces you can use: `cat-btn`, `cat-btn-solid`, `cat-btn-line` (buttons), `cat-card` (a link card),
`cat-panel`, `cat-list` (rows), `cat-thumb` (a picture link; `is-small`), `cat-avatar`, `cat-stack` (a
centred column), `cat-copy` (a paragraph), `cat-big` and `cat-lead` (large text). Pictures: `demo/harbour.svg`
(1200 x 800) and `demo/tower.svg` (800 x 1400), the catalogue's own neutral copies in `seed/demo/` (the kit
demo's tower has a site colour, so the catalogue does not use it). A tier may add pictures in its own
`demo/` folder; a name already used fails the build. Links in demos point at `#demo-<id>`, at an anchor inside
the option's own demo (a tabs option's section markers, say), at `catalogue-next.html` (the page the navigation
demos go to) or at `catalogue-next.html?option=<id>` (a page change's typed run: the next page marks itself with
`data-cat-option` and offers three `data-cat-next-block` blocks and one `data-cat-next-picture` for the option's
`head()` hook), never off the page.

A theme switch's demo may turn its stage dark (`data-cat-theme="dark"`). The page tokens then take dark values that
keep text at 4.5:1 and lines and the focus ring at 3:1 (checked by `test/catalogue.test.mjs`).

### History

`history-<name>.json`, in the catalogue folder or in a tier folder, maps option ids to entries (an id from
any tier, the seed's included); the build appends them to those options and fails on an id no option has:

```json
{ "new-cards-tint-rise": [ { "site": "tools.mdostal.com", "date": "2026-12-22", "offeredAs": "C", "panelMean": 6.2, "flags": ["slow"], "picked": true, "pickedBy": "owner" } ] }
```

`site`, `date` (YYYY-MM-DD), `offeredAs` and `picked` are required; `panelMean` (0 to 10), `flags` and
`pickedBy` are optional. `pickedBy` is a role (`owner`, `client`, `user`, `team`) and is set only when
`picked` is true. Never a person's name, and never their notes or ratings: any other field fails the build.

- `date` is the pick date on a picked sighting and the offer date otherwise.
- `site` names the site one way: `tools.mdostal.com`, `audit.mdostal.com`, `mdostal.com` or `Ariadne`.
- One entry per radio a page showed; all sightings of one idea sit on that one option.
- A `revised` entry records a change to the option's `sees` or `spec`:
  `{ "site": "motion catalogue", "date": "2026-12-30", "offeredAs": "revised: <what>", "picked": false, "flags": ["revised"] }`.
  It is not an offering and never a pick. A seed option's revised entry goes in `history-release.json`, never in
  `seed/`.

## The budget

`budget.json` holds the rules of Ariadne's UI motion guard (`test/ui-motion-guard.test.ts`, `motionBudget`,
commit recorded in the file) with an id each: `max-duration` (320 ms), `max-travel` (4 px, in px),
`scale-range` (0.95 to 1.05; a line may draw from 0 to 1 on one axis), `properties` (transform, opacity,
colours, box-shadow, background-size), `no-keyframes`, `no-view-transitions` (and smooth scrolling),
`no-rotate-skew-3d`, `hover-media` and `reduced-motion`. `test/catalogue.test.mjs` checks the limits
against the guard (and against an Ariadne checkout when `ARIADNE_DIR` is set; without it that comparison is
skipped). `catalogue.html` itself is not held to the guard; it is held to the floor below and labels each
option's fit.

### How a label is judged (owner decision, 2026-12-28)

An option's label is true when its `budget.trips` is exactly:

- every rule **Ariadne's guard** (`motionBudget`, no preferences) finds in the option's own CSS (`use.css`,
  as written), plus
- every rule **its spec** breaks: `durationMs` over 320 (`max-duration`), `travelPx` over 4 (`max-travel`), a
  `scale` outside 0.95 to 1.05 (`scale-range`), a property outside the list (`properties`),
  `scroll-position` or `view-transition` (`no-view-transitions`), and `script-repeat` (`no-keyframes`). These are
  how a label shows motion a script drives, which the CSS cannot show.

Nothing else: a trip neither explains fails, and so does a guard finding or a spec break `trips` leaves out
(`validate.mjs`, `labelProblems`). A break the CSS hides in one of its own `:root` tokens
(`transition: transform var(--slow)`) must be in the spec too.

**Reduced motion is judged per option.** There is no shared `catalogue.css` or common reduced-motion block:
each option's CSS is read alone, as a person copies it. If it has no `@media (prefers-reduced-motion: reduce)`
block that sets `transition: none`, it trips `reduced-motion`, even when its script honours the setting (and
an option whose code is all script, with no CSS, trips it too). Its `reducedMotion` sentence says what really
happens, and the floor test checks that it does.

## The floor (test/catalogue-browser.test.mjs)

The test builds the catalogue, serves it, and checks every demo in Chromium:

- **Reduced motion:** 50 ms after its trigger (Play, hover, press or navigation) the demo is at its end
  state and nothing is running. The 50 ms is the rule itself, not a wait: "at once" means within 50 ms, so the
  test looks once at 50 ms, and again 1000 ms later to see that nothing changed.
- **Keyboard,** on a desktop and on a touch screen with a keyboard: Tab from the option's heading lands
  inside the demo with `:focus-visible`; for a hover option the demo then looks different from rest
  (outlines aside): the twin shows.
- **It moves:** at normal motion, after its trigger the demo looks different from rest at some point (it
  is sampled while it plays); a navigation demo runs its motion on the next page. A demo that does nothing
  fails.
- **Touch** (hover options): the demo looks the same with and without the `:hover` a tap leaves behind on
  a phone, and is back at rest after a tap elsewhere.
- **Layout:** the boxes of every element outside the demo's container are the same before and after it
  plays. For a `layout: stable` option the layout boxes (offsets and sizes, transforms aside) of every
  element inside it are the same too.

Each option is checked on `catalogue.html?only=<id>`, a page that keeps only that card (an unknown id leaves none
and marks the page `data-cat-only="missing"`, which fails). Four options run at a time; each option's own checks
run one after another. One test still loads the whole page. Reduced motion is checked twice: under
`prefers-reduced-motion: reduce` and under `html[data-motion="reduce"]` with no preference. Waits are on state
(an animation finished, a dialog closed, an announcement in its live region, at most 2 s), not on fixed times; the
fixed looks are the rules themselves (the reduced-motion snapshot at 50 ms, and 5 s for WCAG 2.2.2).

Beside it:

- **Typed View Transitions:** each page change's demo has a link, "Open the next page for real →", to
  `catalogue-next.html?option=<id>`, and the test follows it. The types at
  `pageswap` and `pagereveal` must be the option's, its own named groups must animate, and the longest of them must
  be within `spec.durationMs` (the root group is left out). Under either reduce switch no transition runs.
- **Loaders stop (WCAG 2.2.2),** `test/catalogue-wcag222.test.mjs`: with a job that does not end, nothing in a
  loader moves from 5 s after its trigger; a notice that runs longer can be paused.
- **The spread,** `test/catalogue-spread.test.mjs`: each core kind has at least three calm, one lively and one
  playful option.
- **Tabs from the keyboard,** in `test/catalogue-browser.test.mjs`: every demo with `role="tablist"` has one tab in the Tab order, and arrows, Home and
  End select and wrap, under every motion switch.
- **Copy alone,** `test/catalogue-copy.test.mjs`: each option's `use.css`, `use.js` and sketched markup on a blank
  page, alone and beside others, passes the floor and leaves the rest of the page alone.
- **The sweep,** `test/catalogue-sweep.test.mjs`: every `use.js`, read without a browser, against the rules in
  "use.js" above.

Each check was shown to catch a planted fault: a twin removed or kept inside `(hover: hover)`, a hover
outside it, a reduced-motion selector typo, a demo that pushes the page, a press that grows its button, and
a demo that does nothing. `test/catalogue-planted.test.mjs` keeps five of them in the repo, as a small source
directory (`test/fixtures/planted-source/`) that the floor's own checks and the 2.2.2 check run on and must fail,
naming the option: script motion that reads only `prefers-reduced-motion` (still running under
`html[data-motion="reduce"]`), a page change whose `pagereveal` drops its type, one that leaves the next page's main
hidden under reduced motion, tabs that are all in the Tab order, and a loader that turns seven times 1100 ms.

## The built files

`build.mjs <out-dir>` writes the files below. The release is `npm run catalogue:release` (`release.mjs`): it builds
version 1.0.0 into a scratch folder, and only when that build succeeds swaps it in as `dist/` and as its copy in
`docs/motion-kit/catalogue/dist/` (a failed build leaves both as they were). The swap moves both old folders aside,
renames both new ones in and only then deletes the old ones; if a move fails, both are put back as they were, and if
only deleting an old folder fails, the new build stays and the message names the folder (`test/catalogue-release.test.mjs`).
`test/catalogue.test.mjs` builds afresh and fails when a file in `dist/` differs (a stale build); `tests/test_site.py`
fails when the Pages copy differs.

- `catalogue.json`: `{ schema: 1, kind: 'dostal-motion-catalogue', version, budget, kinds: [{ id, name, core }], options: [Option] }`,
  options in kind order, then seed, harvest, new. The same sources give the same bytes.
- `catalogue.html`: a card per option (budget label, what it looks like, demo, Play, its code and floor notes).
- `catalogue-next.html`, `options.css`, `motion-kit.js`, `demo/*` and `js/<tier>-<kind>.js`: what the page runs.

No built file carries a site's colour: the test checks every one against the brand colours of Ariadne,
tools.mdostal.com, audit.mdostal.com and mdostal.com, written as hex, `rgb()` or `hsl()`.

## What the catalogue never holds

- **The private transitions.** `@dostal/motion-transitions` (dostal-tools-internal) has no entry here, neither
  code nor text: Ariadne adds those at runtime from the judge's pinned checkout (D24). The validator refuses
  an option, a `<kind>.css` or a `<kind>.js` that names the package or that repository.
- Third-party "vendor" skills, a person's notes or ratings, and any site's brand assets.

## Where the seed differs from motion-kit.css

The seed is the kit's CSS, checked rule by rule against `motion-kit.css` by `test/catalogue.test.mjs`. It
differs on purpose in these places, which a later kit release can take back:

- Keyboard twins the kit lacks: `.mk-bounce:focus-visible`, `.mk-link-thread:focus-visible`,
  `.mk-peek:focus-visible img`, and a lift on `.mk-door:focus-visible`. The link, peek and door twins sit
  outside `(hover: hover)`, so a keyboard on a touch screen sees them.
- The toast stack and the avatar fan open on `:hover` only inside `@media (hover: hover)` (focus opens them
  anywhere), so a tap never leaves them open. The toast's dismiss button tints on `:hover` only inside it too,
  with a `.mk-toasts .mk-toast > button:focus-visible` twin outside it.
- Reduced-motion blocks list each selector with `transition: none` instead of `!important`, which Ariadne's
  guard reads as a reduced-motion block; the bounce and the scroll peek also stop their hover transitions.
- The navigation line falls back to `currentColor`, not the kit's thread colour, and the demo pictures are the
  catalogue's own neutral copies.

The seed's own checks (each kit piece in exactly one seed option; the seed carries no history of its own)
look at `seed/` only, so a later option may call the same kit function and a history file may name a seed
option.
