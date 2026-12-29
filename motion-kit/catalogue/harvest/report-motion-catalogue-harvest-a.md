# Harvest report: motion-catalogue-harvest-a

Story `motion-catalogue-harvest-a` (Ariadne epic motion-grading, slice S9), 2026-12-28. The options pages of 2026-12-19 (Ariadne) and
2026-12-22 (tools.mdostal.com, audit.mdostal.com, mdostal.com) become catalogue entries for **solid-buttons, outline-buttons, cards and
thumbnails**, with every sighting kept as history. The pages, their panel results and the picks were snapshotted on the build host before
the harvest; they are not public. Only `picked: true, pickedBy: "owner"` and the pick's date come from the picks; no note or rating does.

## What this lane adds

| Kind | Seed | Harvested | Made for the catalogue | Total | Calm | Lively | Playful |
|---|---|---|---|---|---|---|---|
| solid-buttons | 2 | 7 | 1 | 10 | 5 | 3 | 2 |
| outline-buttons | 1 | 7 | 2 | 10 | 5 | 4 | 1 |
| cards | 1 | 11 | 0 | 12 | 7 | 2 | 3 |
| thumbnails | 2 | 6 | 2 | 10 | 5 | 4 | 1 |

Files: `harvest/{solid-buttons,outline-buttons,cards,thumbnails}.{json,css}`, `harvest/cards.js` and `harvest/thumbnails.js` (the three
pointer-driven options), `harvest/demo/thumbnails-hills.svg` (a neutral picture for the spotlight row), `harvest/history-a.json` (every
sighting), `harvest/handoff-a.json`, `harvest/ia-menus.md` and this report. Ids: `h-<kind>-…` for a harvested idea, `ha-new-<kind>-…`
for one this lane made because the harvest fell short (outline buttons had no playful option; thumbnails had eight).

## The buckets

Every radio of the four kinds is in exactly one bucket:

- **option**: a sighting of an idea this lane adds as a new entry in `harvest/<kind>.json` (named in the table). The same idea seen on
  several pages is one entry; each radio that offered it is one history sighting.
- **merged**: a sighting of an idea the seed already holds (bounce, press, fill sweep, thread edge, thread underline, door, scroll peek);
  its history is in `history-a.json` keyed by the seed id.
- **baseline**: what the site had, with no motion of its own, and the page says so (`*-live`, `*-none`, or a "Live today" mark).
  Two baselines describe real motion and so became options named for what they do: tools.mdostal.com `c2` (a 2 px lift, in
  `h-cards-lift`) and `c6` (a card's screenshot zooming inside its frame, in `h-thumbs-zoom`, which also fits cards). One offer that
  the page did not mark became a baseline: tools.mdostal.com `c1` (border colour only) is the still card audit.mdostal.com and
  mdostal.com list as what they had, and the soft ring already covers a border that changes (see the judgement calls).
- **handed-off**: an option of a kind this lane does not own. None: the two such radios (Ariadne `b5`, tools `o5`, a thread underline
  for text links) are sightings of the seed's `kit-thread-underline` (text-links, also fits outline buttons), so they are merged.

The 2026-12-19 page had vote sets, not radios: each of its options counts as one radio.

| Page | Date | Radios on the page | This lane's kinds | option | merged | baseline | handed-off | Sum | Other kinds on the page |
|---|---|---|---|---|---|---|---|---|---|
| Ariadne options page | 2026-12-19 | 25 | 15 | 8 | 7 | 0 | 0 | 15 | 10: nav 5 and viewer 5 (harvest-b: page-changes, images-viewer) |
| tools.mdostal.com options page | 2026-12-22 | 34 | 21 | 10 | 7 | 4 | 0 | 21 | 13: pages 7, viewer 3 and theme 3 (harvest-b) |
| audit.mdostal.com options page | 2026-12-22 | 39 | 31 | 17 | 10 | 4 | 0 | 31 | 8: page 8 (harvest-b) |
| mdostal.com options page | 2026-12-22 | 60 | 36 | 25 | 8 | 3 | 0 | 36 | 24: menu structure 8 (not motion: ia-menus.md), reveals 6 and page transitions 10 (harvest-b) |
| **All** | | 158 | 103 | 60 | 32 | 11 | 0 | 103 | |

92 sightings land on 38 entries (31 harvested, 7 seed); the 11 baselines carry no history.

## Every radio

Panel: the 30-persona panel's mean (0 to 10) and its flags (how many of 30 said too much, too slow or too subtle). "Picked" is the
owner's pick, by role.

| Page | Set | Radio | Offered as | Bucket | Entry (or what the baseline was) | Panel mean | Flags | Picked |
|---|---|---|---|---|---|---|---|---|
| Ariadne | buttons | `b1` | Press | merged | `kit-press` | 6.73 | none | no |
| Ariadne | buttons | `b2` | Arrow nudge | option | `h-solid-arrow-nudge` | 6.03 | too subtle 30/30 | no |
| Ariadne | buttons | `b3` | Fill sweep | merged | `kit-fill-sweep` | 4.83 | too much 6/30 | owner |
| Ariadne | buttons | `b4` | Bounce | merged | `kit-bounce` | 3.13 | too much 30/30 | owner |
| Ariadne | buttons | `b5` | Thread underline | merged | `kit-thread-underline` | 7.13 | too subtle 11/30 | no |
| Ariadne | cards | `c1` | Lift | option | `h-cards-lift` | 7.57 | none | no |
| Ariadne | cards | `c2` | Spring lift | option | `h-cards-spring-lift` | 4.07 | too much 27/30, too slow 30/30 | no |
| Ariadne | cards | `c3` | Tilt toward the pointer | option | `h-cards-tilt` | 2.53 | too much 30/30 | no |
| Ariadne | cards | `c4` | Thread edge | merged | `kit-thread-edge` | 8.07 | none | owner |
| Ariadne | cards | `c5` | Magnetic | option | `h-cards-magnetic` | 3 | too much 28/30 | no |
| Ariadne | shots | `s1` | Zoom inside the frame | option | `h-thumbs-zoom` | 5.23 | too subtle 30/30 | no |
| Ariadne | shots | `s2` | Scroll peek | merged | `kit-scroll-peek` | 3.47 | too much 15/30, too slow 30/30 | owner |
| Ariadne | shots | `s3` | Lift and label | merged | `kit-door` | 8.4 | none | owner |
| Ariadne | shots | `s4` | Spotlight | option | `h-thumbs-spotlight` | 5.17 | too much 11/30 | no |
| Ariadne | shots | `s5` | Loupe | option | `h-thumbs-loupe` | 4.9 | too much 13/30 | no |
| tools.mdostal.com | pick-solid | `s1` | Colour only | baseline | colour only, nothing moves; the page marks it "Live today" | 5.53 | too subtle 21/30 | no |
| tools.mdostal.com | pick-solid | `s2` | Press | merged | `kit-press` | 6.4 | too subtle 12/30 | no |
| tools.mdostal.com | pick-solid | `s3` | Bounce | merged | `kit-bounce` | 4.6 | too much 26/30, too slow 20/30 | owner |
| tools.mdostal.com | pick-solid | `s4` | Shadow lift | option | `h-solid-lift` | 6.33 | none | no |
| tools.mdostal.com | pick-solid | `s5` | Arrow nudge | option | `h-solid-arrow-nudge` | 5.2 | too subtle 28/30 | no |
| tools.mdostal.com | pick-solid | `s6` | Glow ring | option | `h-solid-glow-ring` | 5.77 | none | no |
| tools.mdostal.com | pick-outline | `o1` | Border only | baseline | border colour only, nothing moves; the page marks it "Live today" | 5.8 | too subtle 17/30 | no |
| tools.mdostal.com | pick-outline | `o2` | Press | merged | `kit-press` | 6.43 | too subtle 4/30 | no |
| tools.mdostal.com | pick-outline | `o3` | Fill sweep with a light press | merged | `kit-fill-sweep` | 5.53 | too much 14/30, too slow 5/30 | owner |
| tools.mdostal.com | pick-outline | `o4` | Tint fade | option | `h-outline-tint` | 6.5 | too subtle 5/30 | no |
| tools.mdostal.com | pick-outline | `o5` | Thread underline | merged | `kit-thread-underline` | 5 | too subtle 16/30 | no |
| tools.mdostal.com | pick-outline | `o6` | Border draw | option | `h-outline-border-thicken` | 5.17 | too subtle 25/30 | no |
| tools.mdostal.com | pick-cards | `c1` | Border only | baseline | border colour only, nothing moves: the still card audit.mdostal.com and mdostal.com list as what they had | 5.57 | too subtle 22/30 | no |
| tools.mdostal.com | pick-cards | `c2` | Lift 2 px | option | `h-cards-lift` | 6.47 | none | no |
| tools.mdostal.com | pick-cards | `c3` | Thread edge | merged | `kit-thread-edge` | 6.9 | too much 2/30 | owner |
| tools.mdostal.com | pick-cards | `c4` | Spring lift | option | `h-cards-spring-lift` | 4.33 | too much 26/30, too slow 21/30 | no |
| tools.mdostal.com | pick-cards | `c5` | Shadow bloom | option | `h-cards-shadow` | 5.4 | too subtle 23/30 | no |
| tools.mdostal.com | pick-cards | `c6` | Zoom inside the frame | option | `h-thumbs-zoom` | 4.7 | too slow 25/30, too subtle 28/30 | no |
| tools.mdostal.com | pick-thumbs | `t1` | Still | baseline | no hover state; the page marks it "Live today" | 3.13 | too subtle 30/30 | no |
| tools.mdostal.com | pick-thumbs | `t2` | Zoom inside the frame | option | `h-thumbs-zoom` | 4.83 | too subtle 29/30 | no |
| tools.mdostal.com | pick-thumbs | `t3` | Lift and label | merged | `kit-door` | 7.9 | none | owner |
| audit.mdostal.com | pick-solid | `solid-live` | Colour tint | baseline | fill darkens 10 %, nothing moves (live today) | 6.73 | too subtle 9/30 | no |
| audit.mdostal.com | pick-solid | `solid-bounce` | Bounce | merged | `kit-bounce` | 4.37 | too much 27/30 | owner |
| audit.mdostal.com | pick-solid | `solid-press` | Press only | merged | `kit-press` | 5.73 | too subtle 25/30 | no |
| audit.mdostal.com | pick-solid | `solid-lift` | Lift and shadow | option | `h-solid-lift` | 6.4 | none | no |
| audit.mdostal.com | pick-solid | `solid-glow` | Glow ring | option | `h-solid-glow-ring` | 6.63 | too much 1/30 | no |
| audit.mdostal.com | pick-solid | `solid-arrow` | Arrow nudge | option | `h-solid-arrow-nudge` | 6.63 | too subtle 15/30 | no |
| audit.mdostal.com | pick-solid | `solid-shine` | Shine pass | option | `h-solid-shine` | 3.77 | too much 23/30, too slow 5/30 | no |
| audit.mdostal.com | pick-solid | `solid-darkpress` | Tint and press | option | `h-solid-tint-press` | 7.53 | too subtle 1/30 | no |
| audit.mdostal.com | pick-outline | `outline-live` | Background tint | baseline | background turns muted grey, nothing moves (live today) | 6.27 | too subtle 22/30 | no |
| audit.mdostal.com | pick-outline | `outline-sweep` | Fill sweep and press | merged | `kit-fill-sweep` | 5.77 | too much 3/30, too slow 5/30 | owner |
| audit.mdostal.com | pick-outline | `outline-fill` | Fade fill | option | `h-outline-fade-fill` | 6.57 | too much 2/30 | no |
| audit.mdostal.com | pick-outline | `outline-border` | Border thicken | option | `h-outline-border-thicken` | 6.8 | too subtle 5/30 | no |
| audit.mdostal.com | pick-outline | `outline-press` | Press only | merged | `kit-press` | 5.83 | too subtle 24/30 | no |
| audit.mdostal.com | pick-outline | `outline-underline` | Underline draw | merged | `kit-thread-underline` | 5.53 | too much 5/30, too subtle 8/30 | no |
| audit.mdostal.com | pick-outline | `outline-lift` | Lift | option | `h-outline-lift` | 5.97 | none | no |
| audit.mdostal.com | pick-outline | `outline-sweep-muted` | Neutral sweep | merged | `kit-fill-sweep` | 5.67 | too slow 5/30, too subtle 10/30 | no |
| audit.mdostal.com | pick-card | `card-live` | Border tint | baseline | border turns the accent colour, nothing moves (live today) | 6.37 | too subtle 18/30 | no |
| audit.mdostal.com | pick-card | `card-thread` | Thread edge | merged | `kit-thread-edge` | 6.33 | too much 6/30 | owner |
| audit.mdostal.com | pick-card | `card-thread-still` | Thread edge, no rise | merged | `kit-thread-edge` | 7.07 | too subtle 1/30 | no |
| audit.mdostal.com | pick-card | `card-lift` | Lift 4 px | option | `h-cards-lift` | 5.83 | too much 11/30 | no |
| audit.mdostal.com | pick-card | `card-ring` | Accent ring | option | `h-cards-ring` | 6.83 | none | no |
| audit.mdostal.com | pick-card | `card-corner` | Corner arrow | option | `h-cards-corner-arrow` | 6.87 | too subtle 5/30 | no |
| audit.mdostal.com | pick-card | `card-tint` | Surface tint | option | `h-cards-tint` | 5.57 | too subtle 28/30 | no |
| audit.mdostal.com | pick-card | `card-topbar` | Top bar sweep | option | `h-cards-top-bar` | 5.73 | too much 1/30, too slow 5/30 | no |
| audit.mdostal.com | pick-card | `card-scale` | Grow 2 % | option | `h-cards-grow` | 3.7 | too much 28/30 | no |
| audit.mdostal.com | pick-thumb | `thumb-live` | Always-on label | baseline | always-on label, underline on hover, nothing moves (live today) | 7.73 | too subtle 5/30 | no |
| audit.mdostal.com | pick-thumb | `thumb-door` | Lift and label | merged | `kit-door` | 7.53 | none | owner |
| audit.mdostal.com | pick-thumb | `thumb-label` | Label only | option | `h-thumbs-label` | 6.5 | too subtle 6/30 | no |
| audit.mdostal.com | pick-thumb | `thumb-zoom` | Zoom inside the frame | option | `h-thumbs-zoom` | 5.33 | too much 3/30, too subtle 24/30 | no |
| audit.mdostal.com | pick-thumb | `thumb-dim` | Dim and icon | option | `h-thumbs-dim-icon` | 5.17 | too much 10/30, too subtle 5/30 | no |
| audit.mdostal.com | pick-thumb | `thumb-peek` | Scroll peek | merged | `kit-scroll-peek` | 3.3 | too much 7/30, too slow 21/30 | no |
| mdostal.com | pick-solid | `b-none` | Colour only | baseline | fill darkens, nothing moves (what the site had) | 6.0 | too subtle 9/30 | no |
| mdostal.com | pick-solid | `b-press` | Press | merged | `kit-press` | 5.4 | too subtle 19/30 | no |
| mdostal.com | pick-solid | `b-bounce` | Bounce | merged | `kit-bounce` | 5.3 | too much 9/30, too slow 4/30, too subtle 2/30 | owner |
| mdostal.com | pick-solid | `b-lift` | Lift | option | `h-solid-lift` | 7.5 | too much 1/30, too subtle 3/30 | no |
| mdostal.com | pick-solid | `b-glow` | Glow ring | option | `h-solid-glow-ring` | 6.8 | too much 3/30, too subtle 3/30 | no |
| mdostal.com | pick-solid | `b-shine` | Shine | option | `h-solid-shine` | 4.3 | too much 13/30, too slow 14/30, too subtle 8/30 | no |
| mdostal.com | pick-solid | `b-arrow` | Arrow nudge | option | `h-solid-arrow-nudge` | 6.4 | too subtle 11/30 | no |
| mdostal.com | pick-solid | `b-pop` | Pop | option | `h-solid-spring-grow` | 5.9 | too much 6/30, too subtle 1/30 | no |
| mdostal.com | pick-solid | `b-fill` | Fill rise | option | `h-solid-fill-rise` | 6.6 | too much 2/30, too slow 1/30, too subtle 5/30 | no |
| mdostal.com | pick-solid | `b-spring` | Spring grow | option | `h-solid-spring-grow` | 5.5 | too much 8/30, too slow 4/30, too subtle 1/30 | no |
| mdostal.com | pick-outline | `o-tint` | Tint | option | `h-outline-tint` | 6.4 | too subtle 8/30 | no |
| mdostal.com | pick-outline | `o-sweep` | Fill sweep | merged | `kit-fill-sweep` | 6.6 | too much 4/30, too slow 3/30 | owner |
| mdostal.com | pick-outline | `o-up` | Fill from below | option | `h-outline-fill-grow` | 6.4 | too much 4/30, too slow 3/30 | no |
| mdostal.com | pick-outline | `o-center` | Fill from centre | option | `h-outline-fill-grow` | 6.2 | too much 5/30, too slow 3/30 | no |
| mdostal.com | pick-outline | `o-border` | Thicker border | option | `h-outline-border-thicken` | 5.0 | too subtle 17/30 | no |
| mdostal.com | pick-outline | `o-ring` | Outer ring | option | `h-outline-ring` | 5.9 | too much 1/30, too subtle 5/30 | no |
| mdostal.com | pick-outline | `o-lift` | Lift | option | `h-outline-lift` | 5.6 | too much 1/30, too subtle 9/30 | no |
| mdostal.com | pick-outline | `o-arrow` | Tint and arrow | option | `h-outline-tint-arrow` | 6.9 | too subtle 6/30 | no |
| mdostal.com | pick-outline | `o-fade` | Fade to solid | option | `h-outline-fade-fill` | 7.3 | too much 2/30 | no |
| mdostal.com | pick-outline | `o-press` | Press only | merged | `kit-press` | 3.6 | too subtle 26/30 | no |
| mdostal.com | pick-card | `c-none` | Border only | baseline | border turns the accent colour, nothing moves (what the site had) | 6.3 | too subtle 5/30 | no |
| mdostal.com | pick-card | `c-thread` | Thread edge | merged | `kit-thread-edge` | 7.9 | too much 2/30, too slow 1/30, too subtle 3/30 | owner |
| mdostal.com | pick-card | `c-lift` | Lift | option | `h-cards-lift` | 6.9 | too much 3/30, too subtle 2/30 | no |
| mdostal.com | pick-card | `c-shadow` | Shadow | option | `h-cards-shadow` | 5.4 | too subtle 14/30 | no |
| mdostal.com | pick-card | `c-glow` | Border glow | option | `h-cards-ring` | 5.6 | too much 8/30, too subtle 2/30 | no |
| mdostal.com | pick-card | `c-title` | Title underline | option | `h-cards-title-underline` | 6.2 | too much 1/30, too slow 2/30, too subtle 6/30 | no |
| mdostal.com | pick-card | `c-arrow` | Corner arrow | option | `h-cards-corner-arrow` | 6.8 | too subtle 8/30 | no |
| mdostal.com | pick-card | `c-scale` | Grow | option | `h-cards-grow` | 4.6 | too much 14/30, too slow 1/30 | no |
| mdostal.com | pick-card | `c-bar` | Top bar | option | `h-cards-top-bar` | 7.0 | too much 1/30, too slow 1/30, too subtle 4/30 | no |
| mdostal.com | pick-card | `c-tint` | Tint and thread | merged | `kit-thread-edge` | 7.5 | too much 4/30, too slow 1/30, too subtle 2/30 | no |
| mdostal.com | pick-thumb | `t-none` | Nothing | baseline | cursor only, nothing moves (what the site had) | 4.3 | too subtle 22/30 | no |
| mdostal.com | pick-thumb | `t-door` | Lift and label | merged | `kit-door` | 8.0 | too much 3/30, too subtle 2/30 | owner |
| mdostal.com | pick-thumb | `t-zoom` | Zoom inside | option | `h-thumbs-zoom` | 6.3 | too subtle 10/30 | no |
| mdostal.com | pick-thumb | `t-caption` | Caption slides up | option | `h-thumbs-caption` | 6.6 | too much 5/30, too subtle 3/30 | no |
| mdostal.com | pick-thumb | `t-dim` | Dim and icon | option | `h-thumbs-dim-icon` | 6.0 | too much 8/30, too subtle 3/30 | no |
| mdostal.com | pick-thumb | `t-peek` | Scroll peek | merged | `kit-scroll-peek` | 4.9 | too much 12/30, too slow 24/30, too subtle 1/30 | no |

## The owner's picks for these kinds (17)

From the picks snapshot (2026-12-28): Ariadne 2026-12-19 (buttons `b4` bounce and `b3` fill sweep, cards `c4`, screenshots `s3` lift and
label and `s2` scroll peek on long ones: the second pick of the buttons and screenshots sets is in the owner's words, was built in pass 4
and is recorded in the design discussion, section 3.10); mdostal.com 2026-12-23 (solid
`b-bounce`, outline `o-sweep`, card `c-thread`, thumbnail `t-door`); tools.mdostal.com and audit.mdostal.com 2026-12-23, where the owner
kept each set's house pick (tools `s3`, `o3`, `c3`, `t3`; audit `solid-bounce`, `outline-sweep`, `card-thread`, `thumb-door`). Each is a
history entry with `picked: true`, `pickedBy: "owner"` and that date, on `kit-bounce`, `kit-fill-sweep`, `kit-thread-edge`, `kit-door` and
`kit-scroll-peek`. A sighting's date is the day its page was offered (2026-12-19 or 2026-12-22), except a picked one, which carries the
day of the pick (the 2026-12-22 pages were picked on 2026-12-23).
The picks of the other sets on these pages (navigation, viewer, page transitions, theme, reveals, menus) belong to harvest-b or to
`ia-menus.md`.

## Judgement calls

- **Variants merged into one idea.** audit `card-thread-still` (thread, no rise) and mdostal.com `c-tint` (tint and thread) are the
  thread edge; audit `outline-sweep-muted` (the sweep in grey) is the fill sweep; audit `outline-underline` draws the thread underline
  under an outline button's label. So a site that offered two variants has two sightings on one entry, each with what it was offered
  as; the "one sighting per site" reading of the story becomes "one sighting per radio", so no judged offer is dropped.
- **Variants that became a setting.** mdostal.com offered a pop (`b-pop`) and a spring grow (`b-spring`): one entry,
  `h-solid-spring-grow`, whose `.hs-grow-plain` setting gives the plain pop. It offered a fill from below (`o-up`) and from the centre
  (`o-center`): one entry, `h-outline-fill-grow`, whose `.ho-fill-from-centre` setting opens it from the middle. Each keeps both sightings.
- **A border that only changes colour is not an entry.** tools.mdostal.com `c1` (border only) is the same still change audit.mdostal.com
  and mdostal.com list as their live card, and `h-cards-ring` covers a border that changes; so `c1` is a baseline with no history.
- **Press in two kinds.** tools, audit and mdostal.com offered press in both their solid and outline sets: both sightings are on
  `kit-press` (solid buttons, also fits outline buttons).
- **One value where sightings differed.** Lifts were offered at 2, 3 and 4 px: `h-cards-lift` uses 3 px (inside the budget); the
  spring lift uses the tools.mdostal.com 380 ms and 3 px, not the 2026-12-19 450 ms and 5 px; the zoom uses 1.04.
- **Re-expressed without site colours.** Tints on solid buttons and card surfaces are inset shadows (they work on any fill); rings,
  borders and outline tints mix `currentColor`; fills default to a neutral dark grey (`--ho-fill`, `--ho-ink` override them); bars use
  `--mk-thread`. The 2026-12-19 tilt's glare and the shine are white at low opacity. No font, logo or site picture is used.
- **Touch and keyboard.** The label and caption thumbnails are always shown on touch screens, so their focus state adds something
  there too (an outlined label, a deeper caption): a keyboard on a touch screen still sees a twin. The tilt, magnetic and loupe scripts
  answer only a mouse (`pointerType` "mouse") where `(hover: hover) and (pointer: fine)` matches, and reset on `pointercancel`.
- **New options.** `ha-new-solid-label-roll` (lively; the words travel a full line, over the budget), `ha-new-outline-squish`
  (playful, outside the budget on purpose), `ha-new-outline-trace` (lively), `ha-new-thumbs-frame-ring` (calm) and `ha-new-thumbs-stack`
  (lively) fill the gaps the harvest left, each a different idea from the harvested ones. They sit in `harvest/` because this lane may
  write only there.
- **Colour-only baselines.** The fill that only darkens was live on all three 2026-12-22 sites (tools `s1`, audit `solid-live`,
  mdostal.com `b-none`) and moves nothing, so it is a baseline everywhere and not an entry; `h-solid-tint-press` keeps the tint with a press.
- **Names.** One offer's name named a site's accent colour; its history calls it "Accent ring".

## Labels against the budget

| Entry | Liveliness | Fits | Trips |
|---|---|---|---|
| `h-solid-tint-press` | calm | yes | - |
| `h-solid-lift` | calm | yes | - |
| `h-solid-arrow-nudge` | calm | yes | - |
| `h-solid-glow-ring` | calm | yes | - |
| `h-solid-shine` | lively | no | max-duration, max-travel |
| `h-solid-fill-rise` | lively | yes | - |
| `h-solid-spring-grow` | playful | yes | - |
| `ha-new-solid-label-roll` | lively | no | max-travel |
| `h-outline-tint` | calm | yes | - |
| `h-outline-border-thicken` | calm | yes | - |
| `h-outline-ring` | calm | yes | - |
| `h-outline-lift` | calm | yes | - |
| `h-outline-fade-fill` | lively | yes | - |
| `h-outline-fill-grow` | lively | yes | - |
| `h-outline-tint-arrow` | calm | yes | - |
| `ha-new-outline-squish` | playful | no | max-duration, scale-range |
| `ha-new-outline-trace` | lively | yes | - |
| `h-cards-lift` | calm | yes | - |
| `h-cards-spring-lift` | playful | no | max-duration |
| `h-cards-tilt` | playful | no | max-travel, no-rotate-skew-3d |
| `h-cards-magnetic` | playful | yes | - |
| `h-cards-shadow` | calm | yes | - |
| `h-cards-ring` | calm | yes | - |
| `h-cards-corner-arrow` | calm | yes | - |
| `h-cards-tint` | calm | yes | - |
| `h-cards-top-bar` | lively | yes | - |
| `h-cards-grow` | lively | yes | - |
| `h-cards-title-underline` | calm | yes | - |
| `h-thumbs-zoom` | calm | yes | - |
| `h-thumbs-label` | calm | yes | - |
| `h-thumbs-spotlight` | lively | no | properties |
| `h-thumbs-loupe` | playful | yes | - |
| `h-thumbs-dim-icon` | lively | yes | - |
| `h-thumbs-caption` | lively | no | max-travel |
| `ha-new-thumbs-frame-ring` | calm | yes | - |
| `ha-new-thumbs-stack` | lively | yes | - |

Each label is what `validate.mjs` (`labelProblems`) accepts: the rules Ariadne's guard finds in the option's CSS plus those its spec
breaks. The tilt's lean is in its CSS (`perspective`, `rotateX`, `rotateY`), so the guard finds `no-rotate-skew-3d`; its spec states
how far a corner moves at the full lean on the demo card, which is over 4 px, so it also trips `max-travel` (a wider card moves further).
The magnetic drift is capped at 4 px as a distance, so a diagonal stays at 4 px too (140 ms), and the loupe (moved with the pointer,
not animated) stays inside the budget.

## Site colours for the catalogue test

`SITE_COLOURS` in `motion-kit/test/catalogue.test.mjs` now also lists the three source sites' brand colours, light and dark, each with
the file and commit it came from: tools.mdostal.com (`src/app/globals.css` at 1c97d4d: `#ff6b00`, `#ff8a3d`, `#b34a00`),
audit.mdostal.com (its `apps/web/app/globals.css` at b90e3fb5: `#ff6b00`, `#c25100`) and mdostal.com (its `app/globals.css` at
40ea196: HSL channels `25 100% 35%`, `25 100% 38%` and `24 100% 50%`, listed as written and as hex, `#b34a00`, `#c25100`, `#ff6600`). Plain greys
stay allowed. No built file may carry one; harvest-b's options are checked against them once both lanes merge.

## Sources cited by the options

- dostal-tools motion-kit and the motion-vocabulary skill (MIT): kit tokens, the budget, the liveliness words.
- Emil Kowalski, skills (MIT, https://github.com/emilkowalski/skills): gate hover motion behind a fine pointer, short ease-out press
  feedback, never scale from nothing.
- Vercel, Web Interface Guidelines (MIT, https://github.com/vercel-labs/web-interface-guidelines): honour reduced motion, list the
  properties that transition, focus as clear as hover, transform-origin where the motion starts.

No code or text was copied from those sources or from any private repository; the ideas are re-expressed here.
