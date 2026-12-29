# Harvest B: page changes, images and viewer, theme switch, scroll reveals

Story `motion-catalogue-harvest-b` (Ariadne epic motion-grading rev 4.2, slice S9, decision D24), 2026-12-28.

The options pages of 2026-12-19 (Ariadne's site and review UI) and 2026-12-22 (tools.mdostal.com, audit.mdostal.com, mdostal.com) offered 47 radios of these four kinds. Each is in exactly one bucket below. Panel means (0 to 10) and flags come from each page's 30-persona panel results; the owner's picks are marked as `picked: true, pickedBy: "owner"` with their date, and nothing else of the owner's (no notes, no ratings) is here.

## Buckets

| Bucket | What it means | Radios |
|---|---|---|
| option | the radio an entry is built from (one per harvested entry) | 17 |
| merged | a sighting of an idea that already has an entry (the seed's, or a harvested one): it is a history entry on that option | 25 |
| baseline | what a site had with no motion (`*-none`, a hard cut, an instant swap): not an option, no entry | 5 |
| handed-off | an option of a kind this story does not own (to `handoff-b.json`) | 0 |
| **total** | | **47** (17 + 25 + 5 + 0) |

Baselines with real motion are options named for what they do: mdostal.com's `r-live` ("live today") is **Rise 20 px** (`h-reveal-rise-20`); tools.mdostal.com's live `P3` rise is **Rise in**; its live 560 ms wipe `W3` is the kit's **Dark-mode wipe**. The no-motion choices (`P1` and `W1` Instant, audit.mdostal.com's `page-live`, mdostal.com `v-none` and `r-none`) are baselines: the catalogue holds motion, and "no motion" is always available without an entry.

### Ariadne (2026-12-19)

| Set | Radio | Name on the page | Bucket | Into | Picked |
|---|---|---|---|---|---|
| viewer | `v1` | Zoom from the thumbnail | merged | `kit-image-viewer` |  |
| viewer | `v2` | Fade and settle | option | `h-viewer-settle` |  |
| viewer | `v3` | Spring zoom | merged | `kit-image-viewer` | yes (owner) |
| viewer | `v4` | Sheet from below | option | `h-viewer-sheet` |  |
| viewer | `v5` | Iris reveal | option | `h-viewer-iris` |  |
| nav | `n1` | Crossfade | option | `h-pages-crossfade` |  |
| nav | `n2` | Slide | option | `h-pages-slide` |  |
| nav | `n3` | Header stays, page rises | merged | `h-pages-rise` |  |
| nav | `n4` | Title morph | merged | `kit-title-morph` | yes (owner) |
| nav | `n5` | Instant + progress line | merged | `kit-navigation-line` |  |

### tools.mdostal.com (2026-12-22)

| Set | Radio | Name on the page | Bucket | Into | Picked |
|---|---|---|---|---|---|
| pages | `p1` | Instant | baseline | - |  |
| pages | `p2` | Crossfade | merged | `h-pages-crossfade` |  |
| pages | `p3` | Rise in | option | `h-pages-rise` |  |
| pages | `p4` | Slide | merged | `h-pages-slide` |  |
| pages | `p5` | Nav line only | merged | `kit-navigation-line` |  |
| pages | `p6` | Title morph | merged | `kit-title-morph` |  |
| pages | `p7` | Title morph with the nav line | merged | `kit-title-morph` | yes (owner) |
| viewer | `v1` | Zoom from the thumbnail | merged | `kit-image-viewer` |  |
| viewer | `v2` | Spring zoom | merged | `kit-image-viewer` | yes (owner) |
| viewer | `v3` | Fade and settle | merged | `h-viewer-settle` |  |
| theme | `w1` | Instant | baseline | - |  |
| theme | `w2` | Wipe, 320 ms | option | `h-theme-wipe-320` |  |
| theme | `w3` | Wipe, 560 ms | merged | `kit-theme-wipe` |  |

### audit.mdostal.com (2026-12-22)

| Set | Radio | Name on the page | Bucket | Into | Picked |
|---|---|---|---|---|---|
| page | `page-live` | Hard cut | baseline | - |  |
| page | `page-line` | Navigation line only | merged | `kit-navigation-line` |  |
| page | `page-crossfade` | Crossfade, header held | merged | `h-pages-crossfade` |  |
| page | `page-crossfade-morph` | Crossfade, title morph into docs | merged | `kit-title-morph` | yes (owner) |
| page | `page-rise` | Rise in | merged | `h-pages-rise` |  |
| page | `page-slide` | Directional slide | merged | `h-pages-slide` |  |
| page | `page-scale` | Settle | option | `h-pages-settle` |  |
| page | `page-wipe` | Wipe | option | `h-pages-wipe` |  |

### mdostal.com (2026-12-22)

| Set | Radio | Name on the page | Bucket | Into | Picked |
|---|---|---|---|---|---|
| trans | `v-none` | Instant | baseline | - |  |
| trans | `v-fade` | Crossfade | merged | `h-pages-crossfade` |  |
| trans | `v-morph` | Title morph and line | merged | `kit-title-morph` | yes (owner) |
| trans | `v-line` | Line only | merged | `kit-navigation-line` |  |
| trans | `v-rise` | Rise | merged | `h-pages-rise` |  |
| trans | `v-scale` | Settle | merged | `h-pages-settle` |  |
| trans | `v-dir` | Directional | merged | `h-pages-slide` |  |
| trans | `v-blur` | Blur fade | option | `h-pages-blur` |  |
| trans | `v-stagger` | Stagger | option | `h-pages-stagger` |  |
| trans | `v-image` | Picture morph | option | `h-pages-picture` |  |
| reveal | `r-none` | None | baseline | - |  |
| reveal | `r-fade` | Fade | option | `h-reveal-fade` |  |
| reveal | `r-rise8` | Rise 8 px | option | `h-reveal-rise-8` |  |
| reveal | `r-live` | Rise 20 px (live today) | option | `h-reveal-rise-20` | yes (owner) |
| reveal | `r-stagger` | Stagger | option | `h-reveal-stagger` |  |
| reveal | `r-settle` | Settle, never hidden | option | `h-reveal-settle` |  |

## One idea, one entry

A sighting of an idea the seed already holds is a history entry on the seed option, in `history-b.json`:

- **Title morph** (`kit-title-morph`): Ariadne N4 (picked), tools.mdostal.com P6 and P7 (P7 picked: the morph with the navigation line as its loader, which is the kit's morph plus `kit-navigation-line`), audit.mdostal.com's `page-crossfade-morph` (picked), mdostal.com `v-morph` (picked).
- **Navigation line** (`kit-navigation-line`): Ariadne N5, tools.mdostal.com P5, audit.mdostal.com's `page-line`, mdostal.com `v-line`.
- **Zoom and spring zoom** (`kit-image-viewer`, one option with both modes): Ariadne V1 and V3 (V3 picked), tools.mdostal.com V1 and V2 (V2 picked).
- **Dark-mode wipe** (`kit-theme-wipe`, 560 ms): tools.mdostal.com W3.

So `kit-title-morph` and `kit-image-viewer` carry two sightings from one page where that page offered both of their modes (morph alone and morph with the line; zoom and spring zoom). Every other idea has one sighting per site.

Harvested ideas seen on several sites: **Crossfade** (Ariadne N1, tools.mdostal.com P2, audit.mdostal.com, mdostal.com), **Rise in** (tools.mdostal.com P3, Ariadne N3 "header stays, page rises" at 12 px, audit.mdostal.com, mdostal.com), **Directional slide** (Ariadne N2, tools.mdostal.com P4, audit.mdostal.com, mdostal.com), **Settle** (audit.mdostal.com, mdostal.com), **Fade and settle** (Ariadne V2, tools.mdostal.com V3).

tools.mdostal.com's 320 ms wipe (W2) is its own entry, **Circle wipe, 320 ms** (`h-theme-wipe-320`), not a sighting of the kit's 560 ms wipe: the panel judged the two apart (7.07 against 4.43), and the shorter one keeps to the house duration, so a person choosing needs both. It runs under its own View Transition type (`thsw-wipe`) with its own script, so it shares no class with `kit-theme-wipe`.

## The kinds, full

| Kind | Options | From the seed | Harvested | Built here | Calm | Lively | Playful | Fit the budget |
|---|---|---|---|---|---|---|---|---|
| page-changes | 11 | 2 | 8 | 1 | 5 | 5 | 1 | 0 |
| images-viewer | 10 | 1 | 3 | 6 | 4 | 4 | 2 | 3 |
| theme-switch | 10 | 1 | 1 | 8 | 4 | 4 | 2 | 4 |
| scroll-reveals | 11 | 0 | 5 | 6 | 6 | 3 | 2 | 5 |

Options built here (`new-…` ids) sit in `harvest/` because the story's files are `harvest/<kind>.*`; their ids say they are new.

### page-changes

- `kit-title-morph` **Title morph** (lively; 320 ms; budget: max-travel, scale-range, properties, no-keyframes, no-view-transitions, reduced-motion).
- `kit-navigation-line` **Navigation line** (calm; 1600 ms; budget: max-duration, scale-range, no-keyframes, reduced-motion).
- `h-pages-crossfade` **Crossfade** (calm; 200 ms; budget: properties, no-keyframes, no-view-transitions).
- `h-pages-rise` **Rise in** (calm; 240 ms; budget: max-travel, properties, no-keyframes, no-view-transitions).
- `h-pages-slide` **Directional slide** (lively; 280 ms; budget: max-travel, properties, no-keyframes, no-view-transitions).
- `h-pages-settle` **Settle** (calm; 240 ms; budget: properties, no-keyframes, no-view-transitions).
- `h-pages-wipe` **Wipe down** (lively; 320 ms; budget: properties, no-keyframes, no-view-transitions).
- `h-pages-blur` **Blur fade** (lively; 240 ms; budget: properties, no-keyframes, no-view-transitions).
- `h-pages-stagger` **Stagger** (calm; 280 ms; budget: properties, no-keyframes, no-view-transitions).
- `h-pages-picture` **Picture morph** (lively; 400 ms; budget: max-duration, max-travel, scale-range, properties, no-keyframes, no-view-transitions).
- `new-pages-turn` **Page turn** (playful; 480 ms; budget: max-duration, properties, no-keyframes, no-view-transitions, no-rotate-skew-3d).

### images-viewer

- `kit-image-viewer` **Image viewer with zoom or spring zoom** (lively; 520 ms; budget: max-duration, max-travel, scale-range, reduced-motion).
- `h-viewer-settle` **Fade and settle** (calm; 200 ms; budget: fits).
- `h-viewer-sheet` **Sheet from below** (lively; 280 ms; budget: max-travel).
- `h-viewer-iris` **Iris reveal** (lively; 340 ms; budget: max-duration, properties).
- `new-viewer-dim-first` **Dim, then show** (calm; 280 ms; budget: fits).
- `new-viewer-blur-up` **Blur up** (calm; 360 ms; budget: max-duration, properties).
- `new-viewer-pop` **Spring pop** (playful; 420 ms; budget: max-duration, scale-range).
- `new-viewer-flip` **Card flip** (playful; 420 ms; budget: max-duration, no-rotate-skew-3d).
- `new-viewer-step` **Step between pictures** (calm; 200 ms; budget: fits).
- `new-viewer-expand` **Expand in place** (lively; 320 ms; budget: max-travel, scale-range, properties).

### theme-switch

- `kit-theme-wipe` **Dark-mode wipe** (lively; 560 ms; budget: max-duration, properties, no-keyframes, no-view-transitions, reduced-motion).
- `h-theme-wipe-320` **Circle wipe, 320 ms** (lively; 320 ms; budget: properties, no-keyframes, no-view-transitions, reduced-motion).
- `new-theme-crossfade` **Colour crossfade** (calm; 200 ms; budget: fits).
- `new-theme-stagger` **Surfaces, then text** (calm; 280 ms; budget: fits).
- `new-theme-dip` **Dip and change** (calm; 300 ms; budget: fits).
- `new-theme-dissolve` **Dissolve** (calm; 240 ms; budget: properties, no-keyframes, no-view-transitions).
- `new-theme-top-wipe` **Wipe down** (lively; 320 ms; budget: properties, no-keyframes, no-view-transitions).
- `new-theme-sweep` **Sweep from the side** (lively; 280 ms; budget: fits).
- `new-theme-icon-turn` **Sun turns to moon** (playful; 320 ms; budget: no-rotate-skew-3d).
- `new-theme-knob` **Springy switch** (playful; 360 ms; budget: max-duration, max-travel).

### scroll-reveals

- `h-reveal-fade` **Fade in** (calm; 200 ms; budget: fits).
- `h-reveal-rise-8` **Rise 8 px** (calm; 320 ms; budget: max-travel).
- `h-reveal-rise-20` **Rise 20 px** (lively; 800 ms; budget: max-duration, max-travel).
- `h-reveal-stagger` **Stagger** (lively; 480 ms; budget: max-duration).
- `h-reveal-settle` **Settle, never hidden** (calm; 240 ms; budget: fits).
- `new-reveal-scale-in` **Scale in** (calm; 240 ms; budget: fits).
- `new-reveal-blur-in` **Blur in** (lively; 300 ms; budget: properties).
- `new-reveal-spring-pop` **Spring pop** (playful; 600 ms; budget: max-duration, scale-range).
- `new-reveal-tilt-up` **Tilt up** (playful; 480 ms; budget: max-duration, no-rotate-skew-3d).
- `new-reveal-line-draw` **Line draws under** (calm; 320 ms; budget: fits).
- `new-reveal-highlight` **Highlight sweep** (calm; 320 ms; budget: fits).

## How the demos work

- **Every `use.js`** is a block (`{ … }`), so several options' scripts can share a page as plain scripts, and each checks reduced motion as the setting or `html[data-motion="reduce"]`.
- **Page changes.** Each option is a View Transition scoped by its own transition type (`html:active-view-transition-type(<type>)`), so many can share one site, and it names its element only while its type runs. The demo swaps a two-page panel inside the same-document transition; `use.js` shows the same CSS on a page-to-page navigation (the type added in `pageswap` and `pagereveal`). Their `trigger` is `change`, not `navigate`: the floor test's navigate path follows a real link to `catalogue-next.html` and counts animations there, and that page has none of these options' elements, so the floor cannot test them as navigations yet (see `handoff-b.json`).
- **Images and viewer.** The dialog options share one small viewer in the demo module. Only picture links marked `data-imv` open it (a logo link stays a plain link), and the link stays a link: ctrl/cmd-click opens the file. `showModal()` then `is-open` runs the CSS transition, Close, Esc or the backdrop closes it and focus goes back to the link. The stepper and the expand work in the page. The stepper's state is a data attribute, so its layout stays still.
- **Theme switch.** Each demo panel carries `data-theme` (an attribute, so the layout check holds). A toggle flips the nearest element with `data-theme`, a panel or `<html>`; its name stays "Dark theme" and `aria-pressed` says whether dark is on. On `<html>` the site's own theme colours apply; on a panel the option's neutral greys do (`--thsw-bg` and the like replace them). The 320 ms wipe has its own script and type, `thsw-wipe`.
- **Scroll reveals.** Content is visible without the script. The script hides only blocks that start below the fold (class `is-out`, which has no transition, so hiding is instant) and reveals them as they scroll in: when a quarter is in view, or, for a block taller than the window, as soon as it enters. Under reduced motion (the setting or `html[data-motion="reduce"]`) nothing is hidden. In the demo the stage is the scroll container; Replay re-runs the reveal of the blocks shown.

## Sources

Every option cites the house motion rules (motion-vocabulary, MIT) and, where it took an idea from them, Emil Kowalski's skills (MIT, timing and easing) and Vercel's web interface guidelines (MIT, reduced motion, transform and opacity). No code or text is taken from a private repository or a non-MIT source. Demo content is neutral (harbours, tides, hills); the one new picture, `harvest/demo/images-viewer-hills.svg`, is greys and grey-greens.
