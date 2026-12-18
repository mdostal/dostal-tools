---
name: motion-vocabulary
description: Named UI transitions and scroll effects (dark-mode wipe, number odometer, text decode, drag lift, avatar fan-out, toast stack, swipe actions, checkmark draw, carousel depth, delete collapse; exploded view, liquid distortion, particle portrait, spiral gallery, ASCII art) with when to use each, its reduced-motion fallback, and a reference implementation in motion-kit/. Use when adding motion or polish to a web page or app, when someone names one of these effects, or when a design pass asks for "light motion".
---

# Motion vocabulary

An agent builds an effect well once it knows what it is called. This skill names the effects, says
when each one earns its place, and points at a reference implementation you can copy or import.

Reference implementation: [`motion-kit/`](../../motion-kit/) (MIT, no dependencies). `motion-kit.js`
exports one function per transition; `motion-kit.css` holds the styles and the timing tokens;
`index.html` is a demo of all ten. Run `npm run demo` in `motion-kit/` to see it, `npm test` to check it.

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

## How to apply it

1. Read the page and name its one moment that matters. Pick at most one effect for it, and at most two
   small ones elsewhere (a checkmark on success, a wipe on the theme toggle).
2. Import or copy from `motion-kit/`. Override the tokens (`--mk-fast`, `--mk-base`, `--mk-slow`,
   `--mk-spring`, shadows, toast colours) to fit the design system instead of editing the functions.
3. Check it: turn on reduced motion and confirm the end state is complete; tab through every control
   the effect touches; confirm no layout shift (Ariadne's layout-shift and motion checks, or the kit's
   own tests as a model).
4. Say in the change log which effect went where and why.

## Related skills

- `web-design-guidelines` and `frontend-design` for the page around the motion.
- `vercel-react-view-transitions` for route and shared-element transitions in React.
- Internal only (third-party, listed in dostal-tools-internal): `motion-director`,
  `site-motion-excellence-director`, `web-motion-auditor` for choreography, scroll systems and audits.
