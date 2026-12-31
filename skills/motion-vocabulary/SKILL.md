---
name: motion-vocabulary
description: Named UI transitions, page pieces and scroll effects (dark-mode wipe, number odometer, text decode, drag lift, avatar fan-out, toast stack, swipe actions, checkmark draw, carousel depth, delete collapse; image viewer, navigation line, thread edge, thread underline, press, door; exploded view, liquid distortion, particle portrait, spiral gallery, ASCII art) with when to use each, its reduced-motion fallback, a reference implementation in motion-kit/, the public option catalogue (motion-kit/catalogue/, options by kind that `ariadne motion offer` ranks for a crawled site), the house motion budget behind the catalogue's labels (motion-kit/budget.json), wider advice for marketing pages, and which library to reach for when the kit is not enough. Use when adding motion, hover states or polish to a web page or app, when images open in a new tab instead of a viewer, when someone names one of these effects, or when a design pass asks for "light motion".
---

# Motion vocabulary

An agent builds an effect well once it knows what it is called. This skill names the effects, says
when each one earns its place, and points at a reference implementation you can copy or import.

Reference implementation: [`motion-kit/`](../../motion-kit/) (MIT, no dependencies). `motion-kit.js`
exports one function per transition; `motion-kit.css` holds the styles and the timing tokens;
`index.html` is a demo of every piece. Run `npm run demo` in `motion-kit/` to see it, `npm test` to check it.

## The option catalogue

When a site needs motion, do not hand-build an options page: the option sets already exist.
[`motion-kit/catalogue/`](../../motion-kit/catalogue/) (MIT) is one public catalogue of motion options by kind:
179 options in fifteen core kinds (cards, solid and outline buttons, text links, images and the viewer, page
changes, thumbnails, scroll reveals, the theme switch, loading, rows and lists, tabs and navigation, dialogs and
menus, form feedback, toasts) and six extra kinds, each core kind with at least ten options. Every option has a
live demo, its code, what it does under reduced motion, how it behaves on touch (and its keyboard twin when it
reacts to hover), and a label saying
whether it fits the house budget (below). The release build is `motion-kit/catalogue/dist/catalogue.json` and
`catalogue.html` (tag `motion-catalogue-v1`), and the Pages copy is
[docs/motion-kit/catalogue/dist/catalogue.html](../../docs/motion-kit/catalogue/dist/catalogue.html). The
[catalogue README](../../motion-kit/catalogue/README.md) says how to add an option and how a label is judged.

Ariadne pins a release of it. On a site Ariadne has crawled:

- **`ariadne motion offer <run>`** works out which kinds the site has from the stored crawl and offers up to ten
  catalogue options per kind, ranked by your own house defaults, then picks elsewhere, then the panel's mean,
  then calm before lively before playful. Kinds the crawl cannot show (cards, thumbnails, images, reveals,
  theme, toasts, loading, and the extra kinds) are listed as "ask the person"; `--kinds` offers the kinds the
  person names (it replaces the offered set, so name the detected kinds too). People pick in the offer, and the picks are applied in Ariadne. See Ariadne's [docs/motion-offer.md](https://github.com/mdostal/ariadne/blob/dev/docs/motion-offer.md).
- **`ariadne judge <run>`** lists where named transitions are missing (motion options, suggestions only) and
  runs the CTA check as its CTA part: main actions whose whole label is generic ("Learn more", "Get started"),
  each with a hint for a better label. A CTA refusal marks that part failed and never fails the judge. See
  Ariadne's [docs/judge.md](https://github.com/mdostal/ariadne/blob/dev/docs/judge.md).

Both are outside Ariadne's score and gates: they suggest, people choose.

## Rules every effect follows

1. **A still end state.** Under `prefers-reduced-motion: reduce` (or `<html data-motion="reduce">`) the
   effect goes straight to it. Nothing the user needs exists only in the motion.
2. **No layout shift.** Reserve the space before anything moves. Animate `transform`, `opacity`,
   `clip-path` and `filter`, never `width`, `top` or margins of things other content flows around
   (delete collapse is the one exception, and it is the point of that effect).
3. **Readable for screen readers.** Moving text keeps a real copy (a visually hidden one, or the real
   letters under a decorative layer with empty alt text). Announce changes the eye would notice.
4. **Real controls.** Buttons stay buttons. Every pointer gesture has a keyboard path.
5. **One hero effect per view.** Pick the moment that matters (the score, the headline, the success)
   and leave the rest still. Motion everywhere reads as noise and costs trust.
6. **Fast.** Feedback within 100 ms; most transitions 160 to 520 ms; nothing loops forever on its own.

## The ten transitions (built)

| Name | What the user sees | Use it for | Not for | Reduced motion | Call |
|---|---|---|---|---|---|
| Dark-mode wipe | The new theme spreads from the toggle like ink | The single theme control | Any other state change | Theme changes at once | `themeWipe(apply, {from: event})` |
| Number odometer | Digits roll to the new value | One headline number that changes or arrives (a score, a total) | Tables, many numbers at once | Number is set | `odometer(el, value, {format})` |
| Text decode | Letters scramble, then resolve left to right | A short headline, once per page load | Body text, anything read twice, long lines | Text is untouched | `textDecode(el)` |
| Drag lift | The grabbed card lifts, its shadow grows, the list parts | Reordering a short list | Lists that also scroll a lot sideways | Order changes, no glide | `dragLift(list)` |
| Avatar fan-out | A stacked group spreads on hover or focus | Crowded groups of people or items | Groups whose members must always be visible | Shown open/closed, no slide | `avatarFan(group)` |
| Toast stack | Toasts compress into a pile, fan out on hover or focus | Several notices close together | Errors that need an answer (use a dialog) | Toasts appear in place | `toastStack(el).push(text)` |
| Swipe actions | Swipe a row left to reveal its actions | Touch lists with two or three row actions | The only way to reach an action (keep a menu too) | Row opens without a glide | `swipeActions(row)` |
| Checkmark draw | A ring settles, the tick draws itself | The moment a step succeeds | Static lists of passed checks already seen | Tick is drawn | `drawCheck(checkmark())` |
| Carousel depth | Side cards shrink and blur; the centred one is sharp | Browsing a set where one item is in focus (case studies, plans) | Comparing items side by side | Flat row, no blur | `carouselDepth(track)` |
| Delete collapse | The row slides out, then the gap closes | Removing an item from a list | Bulk deletes (collapse once, not per row) | Row is removed | `deleteCollapse(el)` |

Notes from building them:

- **Dark-mode wipe** needs the View Transitions API (Chrome, Edge, Safari 18+); elsewhere the theme just
  changes. Keep the class or attribute change inside `apply`, synchronous. The origin is the pointer, or
  the control's centre when the click came from the keyboard.
- **Text decode** splits letters into spans while it runs, which drops kerning pairs: the line can be a
  fraction of a pixel wider until it settles. It never reflows. Child elements and their listeners are
  kept.
- **Drag lift** announces "picked up / position n of m / dropped" in an assertive live region and fires
  `mk-reorder` with `{item, from, to}`. Keyboard: Space or Enter, the arrows, Space or Enter; Escape
  cancels.
- **Toast stack** pauses timers while hovered or focused; the newest toast is in front; a dismissed
  toast moves focus to the next one.
- **Carousel depth** uses `contain: inline-size`, so a long row of cards never widens the page.

## Page pieces (built)

The small things every content site needs. They are the defaults for a docs or marketing page: add
them before reaching for anything in the table above.

| Name | What the user sees | Use it for | Not for | Reduced motion | Call |
|---|---|---|---|---|---|
| Image viewer | The picture grows out of the thumbnail into a dark viewer; arrows and swipe move through the page's images; Esc shrinks it back | Every link that opens an image (screenshots, before/after, diagrams) | Images that are not links; galleries needing pinch-zoom (use PhotoSwipe) | Opens and closes at once | `imageViewer(document)` |
| Navigation line | A thin line grows across the top while the next page loads, only if it takes longer than 120 ms | Multi-page static sites | Single-page apps (they have their own pending state) | The line appears without growing | `navProgress()` |
| Thread edge | A 3 px line draws down the card's leading edge; the card rises 2 px | Cards and tiles that are whole links | Cards with several controls inside | Line shows, nothing rises | class `mk-thread-edge` |
| Thread underline | A 2 px line draws over the underline from the left, in the same 220 ms as the card thread | Text links in prose, leads, footers | Navigation bars (use a current-page mark) | Line shows at once | class `mk-link-thread` |
| Press | The button shrinks 3 % while held | Buttons | Links | No shrink | class `mk-press` |
| Door | The picture rises 3 px and a "View larger" pill appears | Image links, with the image viewer | Decorative images | Pill shows, nothing rises | class `mk-door`, label in `data-mk-label` |
| Bounce | A solid button hops 2 px on a light spring and squashes (0.96 × 0.94) while pressed | Primary buttons on a site with some play in it | Dense tools where buttons are pressed all day; destructive buttons | No hop, no squash | class `mk-bounce` |
| Fill sweep | Colour sweeps across an outline button from its start edge, the label turns to the fill's ink, and a press gives 2 % | Secondary (outline) buttons | Buttons inside dense tables | Fill shows at once | class `mk-sweep`, `--mk-sweep-fill`, `--mk-sweep-ink` |
| Spring zoom | The viewer's picture lands with a soft spring (about 5 % overshoot, 520 ms) | Showcase images | Screenshots read as evidence many times a day (use the plain zoom) | Opens at once | `imageViewer(root, { open: 'spring' })` or `data-mk-open="spring"` |
| Scroll peek | A cropped screenshot of a tall page pans from its top to its bottom while the pointer rests on it | Thumbnails of long pages | Pictures that fit their box (nothing to show) | Stays at the top | class `mk-peek` on the link, `<img>` with `object-fit: cover` |
| Title morph | The clicked card's title becomes the next page's heading; Back turns it into the card again | Card lists leading to pages on a static site (docs, case studies) | Single-page apps (use `startViewTransition` or React's `<ViewTransition>`) | Page loads normally | `@view-transition { navigation: auto; }` plus `titleMorph({ links })` in a render-blocking module |

Notes from building them:

- **Image viewer** keeps the link a link: ctrl/cmd/middle-click still open the file, and "Open
  original" is in the viewer. Focus goes to Close on open and back to the link on close; page scroll is
  locked while it is open (`html.mk-viewer-open`). It never upscales a small image. A thumbnail far from the centre or much smaller than the picture
  would make a long, fast flight (a panel called 786 px at 0.4 scale "too much", and 225 px still
  ghosted), so the flight is capped at 14 % of the window's short side (about 125 px) and 0.6 of full
  size, and the picture is fully opaque a quarter of the way in. On touch screens the door's "View larger" label is always shown. The caption is
  `data-mk-caption`, else the figcaption, else the alt, so set `data-mk-caption` when a figcaption is
  only "Before" or "After".
- **Navigation line** is honest: it starts on the click and goes when the page goes (or comes back from
  the back-forward cache). Its delay is a CSS `animation-delay`, because a page whose navigation has
  begun may run no more script. Headless Chromium does not repaint the outgoing page, so screenshots
  cannot show it; check it with CDP `Animation.animationStarted` instead (the kit's test checks the
  class).
- **Hover parts** (lift, door, thread) sit inside `@media (hover: hover) and (pointer: fine)`, so a tap
  on a phone never leaves a card stuck up. Keyboard focus shows the same line or pill.
- **Title morph** needs both pages to opt in with `@view-transition { navigation: auto; }` (inside
  `@media (prefers-reduced-motion: no-preference)`) and `titleMorph()` in
  `<script type="module" blocking="render">` in the head, or the arriving page misses its
  `pagereveal`. Only the card title and the page heading are named; any other navigation is a 200 ms
  crossfade, and two headings never morph into each other.
- Set `--mk-thread` to the brand accent. Shadows go dark-on-dark in a dark theme: give the dark theme
  its own shadow token, or rely on the line, not the shadow.

## The motion budget

### The house budget: `motion-kit/budget.json`

There is one budget, kept as data: [`motion-kit/budget.json`](../../motion-kit/budget.json) (kind
`dostal-motion-budget`). It holds the rules and limits of Ariadne's UI motion guard
(`test/ui-motion-guard.test.ts` in Ariadne), with a stable id per rule, and it is the budget the catalogue's
labels use: an option's `budget.trips` names the rule ids it breaks, and `fits` is true only when it breaks none.
Ariadne tests that these limits equal its guard and that every label is true.

| Rule id | The rule |
|---|---|
| `max-duration` | A transition lasts 320 ms or less. |
| `max-travel` | Nothing moves more than 4 px, and travel is written in px. |
| `scale-range` | Scale stays between 0.95 and 1.05; only a line draws on one axis, from 0 to 1. |
| `properties` | Only transform, opacity, colours, box-shadow and background-size transition. |
| `no-keyframes` | No `@keyframes` and no `animation`: transitions only. |
| `no-view-transitions` | No view transitions and no smooth scrolling. |
| `no-rotate-skew-3d` | No rotation, skew, perspective or matrix transforms. |
| `hover-media` | A hover that moves sits inside `@media (hover: hover)`. |
| `reduced-motion` | A `@media (prefers-reduced-motion: reduce)` block sets `transition: none`. |

This is the strict one. Working tools (dashboards, editors, admin screens, Ariadne's own review UI) hold to it;
copy Ariadne's guard for any app that should keep it. An option outside it is still offered, with its trips on
its label, and a person may pick it.

### Wider advice for marketing and content pages

The advice below is wider than the house budget. It is what a 30-persona panel and the research below agreed
on, and it is meant for marketing, docs and story pages, where one moment may take more room. Use it there, and
expect the catalogue to label such an option outside the budget. In a working tool the house budget wins.

- **Durations:** 100 to 160 ms for feedback (press, hover tint), 200 to 320 ms for things that enter or
  open, 400 ms only for large travel. Enter a little slower than exit (320 in, 240 out). Nothing over
  500 ms in a working tool.
- **Distance:** lift 2 to 4 px, press scale 0.97, pop 0.96 to 1.04. No tilt, no magnetic pull, no
  bounce past the end state in a working tool; the panel marked those "too much" almost unanimously.
  A soft spring (`--mk-spring`) is fine for things the user moves.
- **Properties:** transform and opacity; colour, border and shadow for tints. Never width, height, top
  or margins.
- **Frequency:** the more often a thing is seen, the shorter and quieter its motion. Rows in a table
  the user scans all day get a tint or a line, not a lift.
- **Reduced motion replaces, it does not just delete:** states still change (the line shows, the pill
  shows), nothing travels.

Where this advice, and the kit built to it, differs from the house budget:

| Topic | House budget (`budget.json`) | Wider advice (marketing and content pages) |
|---|---|---|
| Duration | 320 ms at most (`max-duration`) | 400 ms for large travel; up to 520 ms for a showcase piece (the kit's `--mk-slow`, the spring zoom); "most transitions 160 to 520 ms" in the rules above. Longer only where the motion tracks time or a long pan: the navigation line (1.6 s while a page loads) and the scroll peek (2.2 s) |
| Travel | 4 px at most (`max-travel`) | Large travel where it is the point (the image viewer's flight, capped at about 125 px; scroll peek) |
| Scale and springs | 0.95 to 1.05 (`scale-range`) | A soft spring with a little overshoot for things the user moves or opens (spring zoom, bounce) |
| Properties | Transform, opacity, colours, box-shadow, background-size (`properties`) | Also `clip-path` and `filter` (rule 2 above; carousel depth blurs) |
| Keyframes | None (`no-keyframes`) | Allowed for a one-off moment (the navigation line uses them) |
| View transitions, smooth scroll | None (`no-view-transitions`) | Dark-mode wipe, title morph and cross-document page changes use view transitions; scroll-driven reveals |
| Rotation, skew, 3D | None (`no-rotate-skew-3d`) | The scroll and 3D effects below, on a marketing or story page only |

Both agree on the rest: hover motion inside `(hover: hover)`, a reduced-motion state for everything, and
no layout shift.

## When the kit is not enough: which library

Platform first: most of this needs no dependency now (Baseline dates from web-features, December 2026).

| Need | Use | Notes |
|---|---|---|
| Page-to-page transition on a static site | `@view-transition { navigation: auto; }` | Cross-document view transitions are Baseline since 2026-12-08 (Firefox 162). Browsers without it just navigate |
| Same-page state swap (theme, tab, panel) | `document.startViewTransition()` | Already used by the dark-mode wipe |
| Dialog, popover, toast enter and exit | `@starting-style` + `transition-behavior: allow-discrete` | No JS |
| Spring with a fixed duration | `linear()` easing (`--mk-spring`) | Widely available |
| Scroll reveal or progress | CSS scroll-driven animations inside `@supports (animation-timeline: view())` | Baseline since 2026-10-27 |
| Springs with velocity, gestures, layout animation, React exit animation | **Motion** (MIT, `motion` on npm) | The one JS engine to add. Vanilla `animate()`; in React, `MotionConfig reducedMotion="user"` |
| Add, remove, reorder a list with no setup | **AutoAnimate** (MIT) | Honours reduced motion by itself |
| Image gallery with pinch-zoom | **PhotoSwipe 5** (MIT) vanilla; **yet-another-react-lightbox** (MIT) in React | Single images: the kit's viewer |
| Complex scroll choreography, pinning, text splitting | GSAP | Free but a custom, non-OSI licence: fine for our own sites, never bundled into something we publish as MIT |

Do not adopt: Fancybox (paid licence), vanilla-tilt and Atropos (stale, no reduced motion; write the
tilt yourself if a page truly needs one), react-spring for new work, Barba and swup (the platform
covers static page transitions), Lenis smooth scroll (hijacks scrolling; only for one brand page that
asks for it).

## Scroll and 3D effects (named, not built yet)

These are heavier. Build them only for a marketing or story page, never in a working tool, and only
with a cheap still fallback.

| Name | What the user sees | Use it for | Build with | Reduced motion and fallback |
|---|---|---|---|---|
| Exploded view | A product or diagram separates into labelled layers as you scroll | Explaining how something is built | CSS scroll-driven animations (`animation-timeline: view()`), or GSAP ScrollTrigger | The exploded state as a still image with labels |
| Liquid distortion | An image ripples under the pointer or on scroll | One hero image | WebGL fragment shader (OGL or three.js), canvas over the image | The plain image |
| Particle portrait | A picture assembles from particles | A launch or brand moment | Canvas 2D or WebGL points sampled from the image | The picture |
| Spiral gallery | Cards arranged on a 3D helix that turns with scroll | A gallery of many items | CSS 3D transforms driven by scroll progress | A grid |
| ASCII art | An image or video rendered as characters, live | A playful developer-tool hero | Canvas sampling brightness to a character ramp | A static ASCII render in `<pre>` |
| Shader background (to build next) | A slow animated field behind a hero: gradient or aurora, grain or dither, halftone | A marketing hero or section background, never behind working UI | One small WebGL fragment shader per family on a single canvas, no dependencies | A still frame of the same shader (reuse it as the Open Graph image); pause when off screen (IntersectionObserver) and when the tab is hidden; under reduced motion show only the still |

Shader backgrounds: keep the text over them at full contrast in both themes (measure with Ariadne), cap the
frame rate, and keep the shader under a few kilobytes. Paid shader libraries are a menu of named looks only;
write our own, never copy their code or prompts.

## People choose; the panel advises

The wider advice above is what a panel of 30 AI personas agreed on. When Ariadne's owner judged the same five
option sets (2026-12-19), the owner agreed with the panel on cards and thumbnails and went the other way on the
other three, giving 5 of 5 to the bounce button (panel 3.1 of 10, all 30 "too much"), the spring zoom
(3.6, all 30 "too much" and "too slow") and the 2.2 s scroll peek (3.5, all 30 "too slow"). Taste is
real and differs by person, product and audience. So:

- **Offer options, do not decide.** For each kind of thing (cards, buttons, links, images, page
  changes, thumbnails, loading) show a set of options, live, with what each one does and costs. The
  catalogue holds these sets, ten or more per core kind, and `ariadne motion offer` picks the kinds a site
  has and ranks ten per kind (fewer with `--per-kind`). Do not build an options page by hand.
- **Put the panel and the measures beside each option**, as advice: its score, how many said too much,
  too slow or too subtle, and the measured timing and travel. The catalogue keeps each option's history (where
  it was offered, the panel's mean, whether it was picked, by role, never by name).
- **The person's pick is the decision**, and it is recorded with the panel's view next to it. People pick in
  the offer and Ariadne applies the picks ([docs/motion-offer.md](https://github.com/mdostal/ariadne/blob/dev/docs/motion-offer.md)).
  A pick outside the budget is fine: Ariadne marks it outside the budget, and it becomes a named preference,
  with its reason, only once Ariadne supports preferences, so a guard can allow it by name rather than loosen
  for everything.
- **Accessibility is not a preference.** Reduced motion, keyboard focus, touch and no layout shift hold
  for every option, whichever is picked.

## How to apply it

1. Add the page pieces first: image links open in the viewer, link cards get the thread edge, buttons
   press. Then read the page and name its one moment that matters. Pick at most one effect for it,
   and at most two small ones elsewhere (a checkmark on success, a wipe on the theme toggle).
2. Import or copy from `motion-kit/`, or take the option's code from the catalogue. Override the tokens (`--mk-fast`, `--mk-base`, `--mk-slow`,
   `--mk-spring`, shadows, toast colours) to fit the design system instead of editing the functions.
3. Check it: turn on reduced motion and confirm the end state is complete; tab through every control
   the effect touches; confirm no layout shift (Ariadne's layout-shift and motion checks, or the kit's
   own tests as a model).
4. When a site feels flat or asks for polish, crawl it with Ariadne and run `ariadne motion offer` and
   `ariadne judge` on the run: the offer gives the catalogue's options for the kinds the site has, the judge
   lists missing transitions and generic CTA labels. Let the owner judge the options live and apply what they
   pick. When a kind has too few options, add them to the catalogue (its README says how), not to a one-off page.
5. For a bigger pass, capture each interaction frame by frame (CDP `Animation.setPlaybackRate(0)`,
   then seek `document.getAnimations()`), put the filmstrips in front of a persona panel, and fix what
   most of them flag as too much, too slow or too subtle. The `ariadne-ui-overhaul` skill describes
   the panel.
6. Say in the change log which effect went where and why, and whose pick it was.

## Related skills

- `web-design-guidelines` and `frontend-design` for the page around the motion.
- `vercel-react-view-transitions` for route and shared-element transitions in React.
- Internal only (third-party, listed in dostal-tools-internal): `motion-director`,
  `site-motion-excellence-director`, `web-motion-auditor` for choreography, scroll systems and audits.
