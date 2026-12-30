# Story motion-catalogue-release (Ariadne epic motion-grading rev 4.2, slice S9, decision D24).
# Release the catalogue: file the hand-offs, turn the ten-per-kind rule on, build catalogue.json and
# catalogue.html into motion-kit/catalogue/dist/ and the Pages copy, and fold in the wave-2 review rules.
# The story: Ariadne .pHive/epics/motion-grading/stories/motion-catalogue-release.yaml (7 acceptance criteria).
# Tests: motion-kit/test/catalogue.test.mjs (validate, build, README, hand-offs, contrast, drift),
#        motion-kit/test/catalogue-browser.test.mjs (the floor on the built page, typed View Transitions, tabs keyboard),
#        motion-kit/test/catalogue-copy.test.mjs (each option's copyable code alone),
#        motion-kit/test/catalogue-sweep.test.mjs (every use.js, read without a browser),
#        motion-kit/test/catalogue-spread.test.mjs and catalogue-wcag222.test.mjs (new floor parts),
#        motion-kit/test/motion-kit.test.mjs (the kit demo), tests/test_site.py (the Pages copy and links).
# "Planted" means a test fixture with one fault; the check must fail on it and name the option.

Feature: Release the motion option catalogue

  Background:
    Given the merged sources in motion-kit/catalogue/{seed,harvest,new}/ and the budget in motion-kit/budget.json
    And the fifteen core kinds and six extra kinds of design 3.12

  Rule: Every core kind holds ten options by default (AC1)

    Scenario: validate with its defaults
      When "node motion-kit/catalogue/validate.mjs" runs with no options
      Then it exits 0
      And each of the fifteen core kinds has at least ten options of its own kind
      And every one of them has a demo on catalogue.html

    Scenario: The default minimum is ten
      Given a planted source where one core kind has nine options
      When validate runs from the command line with no options
      Then it fails and names that kind and the number ten

    Scenario: Extra kinds have no minimum
      Given the search kind with five options and the extra kinds with one option each
      When validate runs with its defaults
      Then no extra kind is named

    Scenario: The library default stays zero
      Given a one-option fixture source
      When validateCatalogue or build is called without minPerKind
      Then it passes, so test fixtures keep working

    Scenario: The build command uses the same default
      Given a planted source where one core kind has nine options
      When "node motion-kit/catalogue/build.mjs <out>" runs
      Then it fails and writes nothing

  Rule: validate knows motion a script repeats, element-led classes and site colours in any form (point 4)

    Scenario: A script that repeats motion trips no-keyframes
      Given an option whose spec.properties holds "script-repeat"
      Then its spec breaks no-keyframes and properties
      And new-loading-breathing-status carries the marker and trips max-duration, properties and no-keyframes

    Scenario: A label that leaves out the repeat fails
      Given a planted option with "script-repeat" in its spec and no no-keyframes in budget.trips
      When validate runs
      Then it fails and names no-keyframes

    Scenario: A class that leads after an element name belongs to one option
      Given two planted options that style dialog.x-a with different rules
      When validate runs
      Then it fails and names the class and both options
      And the real catalogue still passes with dialog.mk-viewer, html.mk-viewer-open, html.mk-wiping and dialog.imv-* counted

    Scenario Outline: A site colour is caught in every form
      Given a planted built file holding <colour>
      When the site-colour check runs
      Then it fails and names the file and the site colour it matches

      Examples:
        | colour                  |
        | #932c66                 |
        | #932C66                 |
        | rgb(147 44 102)         |
        | rgb(147, 44, 102)       |
        | rgba(147, 44, 102, 0.5) |
        | rgb(255 107 0 / 40%)    |
        | hsl(326 54% 37%)        |
        | hsl(326deg, 54%, 37%)   |
        | hsla(25, 100%, 50%, 1)  |
        | 25 100% 35%             |

    Scenario: Greys are not site colours
      Given the built files with rgb(0 0 0 / a), rgb(255 255 255 / a), rgb(128 128 128 / a), rgb(14 16 18 / a) and rgba(0,0,0,.35)
      Then the site-colour check passes
      And the kit demo's own motion-kit/demo/tower.svg still matches a site colour, so the check is still live

    Scenario: The words say four sites
      Then the site-colour test title and README "The built files" name Ariadne, tools.mdostal.com, audit.mdostal.com and mdostal.com
      And README no longer says the check is against Ariadne's colours alone

  Rule: The hand-offs are filed and empty (AC5)

    Scenario: Each hand-off item has a home
      Given the four notes in harvest/handoff-a.json and the eight forRelease items in harvest/handoff-b.json
      When the release is built
      Then each item is done in code, or written in README.md
      And the pull request lists each item and where it went

    Scenario: The files hold nothing left to file
      When the hand-off test reads every handoff-*.json in the sources
      Then each holds only lane, date and an empty handedOff list

    Scenario: A left-over item fails
      Given a planted handoff-x.json with one entry in handedOff, or a forRelease or notes key
      When the hand-off test runs
      Then it fails and names the file and the key

    Scenario: Hand-off files are still not kinds
      Given harvest/handoff-a.json in its emptied form
      When the catalogue is built
      Then it is not read as a kind

  Rule: The release is built into catalogue/dist and published to Pages (AC6, decision 2026-12-30)

    Scenario: The committed build is a fresh build
      When the catalogue is built into a temporary folder with version 1.0.0
      Then every file name and every byte equals motion-kit/catalogue/dist/
      And catalogue.json says version 1.0.0, schema 1 and kind dostal-motion-catalogue

    Scenario: A stale build fails
      Given a planted change to one option's sees with no rebuild
      When the drift test runs
      Then it fails and names catalogue.json and catalogue.html

    Scenario: The Pages copy is the same bytes
      When tests/test_site.py compares docs/motion-kit/catalogue/dist/ with motion-kit/catalogue/dist/
      Then every file matches
      And a planted edit to one docs file fails and names it

    Scenario: The kit demo is untouched
      When the release is built
      Then motion-kit/demo/tower.svg, motion-kit/motion-kit.js and motion-kit/index.html's demo are not overwritten
      And docs/motion-kit/index.html still equals motion-kit/index.html

    Scenario: The catalogue is linked
      Then motion-kit/index.html and docs/motion-kit/index.html link catalogue/dist/catalogue.html
      And docs/index.html's Motion kit card and "More tools" link motion-kit/catalogue/dist/catalogue.html
      And every relative link in docs/index.html resolves under docs/

    Scenario: The source loader ignores dist
      Given motion-kit/catalogue/dist/ beside seed/, harvest/ and new/
      When validate and the lanes test read the sources
      Then nothing in dist/ is read as a kind, a history or a demo picture

  Rule: README holds the folded-in rules (AC4, point 6)

    Scenario Outline: A rule is written down
      When README.md is read
      Then it says <rule>

      Examples:
        | rule                                                                                                      |
        | state goes in data- or aria- attributes, and a layout: stable option that toggles a class fails            |
        | every use.js with code starts with a comment that sketches its markup                                     |
        | each use.js is a block { }, an ES module pasted as type="module", or a comment for a CSS-only option        |
        | a script binds only to elements its option marks                                                          |
        | demo links may point at anchors inside the option's own demo                                              |
        | history date is the pick date on a picked sighting and the offer date otherwise                           |
        | a harvest lane may file its own new fillers under harvest/                                                |
        | history names sites as tools.mdostal.com, audit.mdostal.com, mdostal.com and Ariadne                       |
        | a revised history entry records a change to sees or spec and is not an offering                           |
        | dialogs do not lock page scroll, and the copier adds a lock if the page needs one                         |
        | menu glide's travelPx assumes the demo's four items, and which count or size each such number assumes     |
        | durationMs runs from the trigger until the last thing stops, delays, stagger and iterations included       |
        | a resize counts its largest edge travel as travelPx and its size ratio as scale                           |
        | a typed View Transition's root keeps the browser's 250 ms and only the option's own groups are timed        |
        | the script-repeat marker and the kit hook variables a block may read                                      |
        | the copy-alone test, the typed View Transition test, WCAG 2.2.2, data-motion, the spread and tabs checks  |
        | the release build goes to catalogue/dist and its Pages copy, checked by a drift test                      |

    Scenario: The command examples match the defaults
      Then README says the default --min-per-kind is 10 for core kinds
      And it shows the release build command with version 1.0.0

  Rule: The catalogue page is readable in light and dark (AC4, point 5)

    Scenario Outline: Contrast on the stage
      Given the built catalogue.html with a stage in <theme>
      Then <part> meets <ratio> against the stage and against a panel

      Examples:
        | theme | part                               | ratio |
        | light | link text (--cat-accent)            | 4.5:1 |
        | dark  | link text (--cat-accent)            | 4.5:1 |
        | light | cat-btn-line text                   | 4.5:1 |
        | dark  | cat-btn-line text                   | 4.5:1 |
        | light | cat-btn-line border                 | 3:1   |
        | dark  | cat-btn-line border                 | 3:1   |
        | light | cat-btn-solid and cat-act text      | 4.5:1 |
        | dark  | cat-btn-solid and cat-act text      | 4.5:1 |
        | light | focus ring (--cat-focus)            | 3:1   |
        | dark  | focus ring (--cat-focus)            | 3:1   |
        | light | delete and danger text              | 4.5:1 |
        | dark  | delete and danger text              | 4.5:1 |

    Scenario: The old accent on the dark stage fails
      Given a planted page whose dark stage keeps --cat-accent #2f5d8a
      When the contrast test runs
      Then it fails with a ratio near 2.6:1

    Scenario: No hard-coded accent is left
      Then .cat-act and .cat-del take their colours from the page tokens, not from fixed hex values
      And none of the new colours is a site colour

  Rule: Every option passes the floor on the built catalogue.html (AC6)

    Scenario Outline: Each option on its own page
      Given the built catalogue.html?only=<option> in Chromium
      Then under prefers-reduced-motion it shows its end state 50 ms after its trigger, with nothing running
      And with html[data-motion="reduce"] and no reduced-motion preference it does the same
      And Tab from its heading lands inside its demo with :focus-visible, and a hover option shows its twin
      And under touch a hover option looks the same with and without a left-behind :hover
      And at normal motion it looks different from rest at some point
      And the boxes outside its container, the page header and footer included, do not move

      Examples:
        | option          |
        | every option id |

    Scenario: The filter keeps one card
      Given catalogue.html?only=kit-thread-edge
      Then the page holds one demo stage, for kit-thread-edge
      And every demo's head() hook still ran

    Scenario: An unknown id is not a pass
      Given catalogue.html?only=no-such-option
      Then the page shows no card and marks itself as missing
      And the floor test fails for that id

    Scenario: The full page still loads whole
      Given catalogue.html with no filter, on a desktop and on a phone
      Then it holds one stage per option, unique ids, a name on every control, no sideways overflow and no errors

    Scenario: Motion that only script makes honours data-motion
      Given a planted option whose use.js runs element.animate and reads only prefers-reduced-motion
      When the floor runs with html[data-motion="reduce"]
      Then it fails that option, because something is still running

    Scenario Outline: Waits are on state, not on time
      Given the host is busy, emulated with Chromium CPU throttling at 4x
      When <test> runs
      Then it passes, because it waits for <state>

      Examples:
        | test                                   | state                                                     |
        | the kit title morph clears its name    | sessionStorage mk-morph set and viewTransitionName empty   |
        | the kit image viewer closes on Escape  | the viewer dialog closed and focus on its link            |
        | the kit image viewer steps to 2 of 4   | the count reads 2 of 4 and the picture's animations ended  |
        | the navigation line runs on the old page | the line's class recorded before the page leaves         |
        | a focus twin shows on a hover option   | the look differs from rest, then settles                  |

  Rule: A page change can run between two pages, typed (point 3)

    Scenario Outline: A typed page-to-page View Transition
      Given <option> with trigger change and navigate
      When its demo link to catalogue-next.html?option=<option> is followed
      Then the types at pageswap and at pagereveal are the option's types
      And :active-view-transition-type matches each of them when the transition is ready
      And the option's own named pseudo-elements animate on the next page, not only root
      And its longest own animation is at most its spec.durationMs
      And the root group is left out of that timing

      Examples:
        | option            |
        | h-pages-crossfade |
        | h-pages-rise      |
        | h-pages-slide     |
        | h-pages-settle    |
        | h-pages-wipe      |
        | h-pages-blur      |
        | h-pages-stagger   |
        | h-pages-picture   |
        | new-pages-turn    |

    Scenario: The same under reduced motion
      Given each of the nine page changes, under prefers-reduced-motion and then under html[data-motion="reduce"]
      When its link is followed
      Then no View Transition runs
      And the next page is at its end state at once

    Scenario: A lost type fails
      Given a planted page change whose pagereveal does not add its type
      When the typed test runs
      Then it fails and names the missing type

    Scenario: A wrong end state under reduced motion fails
      Given a planted page change that leaves the next page's main hidden under reduced motion
      When the typed test runs under reduced motion
      Then it fails

    Scenario: Another option's morph cannot make it pass
      Given the kit title morph also morphs its card's title on every link to catalogue-next.html
      When a page change is checked
      Then only that option's own named groups count as its motion

    Scenario: The next page with no option
      Given catalogue-next.html with no ?option, or an unknown one
      Then it shows the plain page with no option class and no types

    Scenario: Same-document demos still work
      Given a page change on catalogue.html
      When its Play runs
      Then the floor checks it as a change, as before

  Rule: Loaders stop or pause within five seconds (point 3, WCAG 2.2.2)

    Scenario Outline: A loader with a job that does not end
      Given <option>'s use.css, use.js and markup on a blank page, and a job that does not finish for 8 s
      When it is triggered
      Then from 5 s after the trigger nothing in its elements runs or changes

      Examples:
        | option                       |
        | new-loading-shimmer-capped   |
        | new-loading-hop-dots         |
        | new-loading-spinner-tick     |
        | new-loading-breathing-status |
        | new-loading-panel-line       |
        | new-loading-skeleton-handoff |
        | new-loading-stepped-bar      |
        | every other loading option   |

    Scenario: Something longer than five seconds can be paused
      Given new-toasts-undo-timer, which drains for 6 s
      When focus moves into the toast
      Then nothing in it changes for 1 s
      And its dismiss button hides it

    Scenario: A loader that keeps going fails
      Given a planted loader whose animation runs seven times 1100 ms
      When the 2.2.2 test runs
      Then it fails and names the option

  Rule: The options are a real choice, and tabs work from the keyboard (point 3)

    Scenario: Liveliness is spread in every core kind
      When the options of each core kind are counted
      Then each has at least three calm, one lively and one playful
      And extra kinds such as search are not counted

    Scenario: A flat kind fails
      Given a planted core kind with two calm options
      When the spread test runs
      Then it fails and names the kind

    Scenario Outline: Tabs from the keyboard
      Given every option whose demo has role="tablist", under <switch>
      Then Tab from the heading lands on the selected tab with :focus-visible
      And exactly one tab is in the Tab order
      And Right, Left, Home and End select and focus a tab, and wrap at the ends
      And only the selected panel is not inert
      And Tab from the tab reaches its panel and never an inert one
      And the page has no errors

      Examples:
        | switch                          |
        | normal motion                   |
        | prefers-reduced-motion: reduce  |
        | html[data-motion="reduce"]      |

    Scenario: Two tabs in the Tab order fail
      Given a planted tabs option where every tab has tabindex 0
      When the tabs test runs
      Then it fails and names the option

  Rule: Every use.js is a block or a module and binds only to its own elements (AC3, point 2)

    Scenario: The form of each use.js
      When the sweep reads every option's use.js, as the build sees it
      Then each is a block { }, an ES module, or a comment for a CSS-only option
      And kit-title-morph's is a module, not an HTML script tag

    Scenario: A classic script declares nothing at the top level
      Given a use.js that is not a module
      Then two copies of it parse as one classic script
      And no line at the top level starts with const, let, var, function, async function or class

    Scenario Outline: A top-level name is caught
      Given a planted classic use.js with <code> at the top level
      When the sweep runs
      Then it fails and names the option

      Examples:
        | code                          |
        | const fine = matchMedia(...)  |
        | function tabs() {}            |
        | async function load() {}      |
        | class Strip {}                |
        | for (const row of rows) {}    |

    Scenario Outline: A shared marker is caught
      Given a planted use.js that queries <selector> on the whole document
      When the sweep runs
      Then it fails and names the option and the selector

      Examples:
        | selector                  |
        | [data-thsw-toggle]        |
        | a[href][data-imv] > img   |
        | [data-say]                |
        | h1                        |
        | .row                      |
        | a[href]                   |

    Scenario: An option-marked selector passes
      Given a use.js that queries its own leading class, its own data value or an id its sketch shows
      Then the sweep passes it

    Scenario: Every script sketches its markup
      Given a use.js with code
      Then its comment holds at least one line of HTML markup
      And a planted use.js with code and no sketch fails

    Scenario: A script that reads the reduced-motion setting reads both switches
      Given a use.js that reads prefers-reduced-motion
      Then it also reads html[data-motion="reduce"]

  Rule: Each option's copyable code works alone and next to others (AC2, point 1)

    Background:
      Given a blank host page with a focusable control before and after, an unrelated logo link <a href="/home"><img alt="Home"></a> and a plain image link
      And the option's use.css block, its use.js loaded in its own form, and the markup its use.js comment sketches, wrapper line kept

    Scenario Outline: The floor on the copy
      Given <option> copied alone on a <host> host
      Then under prefers-reduced-motion and under html[data-motion="reduce"] it is at its end state 50 ms after its trigger
      And a hover has its focus twin, and a tap leaves no stuck hover on touch
      And nothing outside its own elements moves
      And at normal motion it moves
      And the page has no errors

      Examples:
        | option          | host  |
        | every option id | light |
        | every option id | dark  |

    Scenario Outline: Varied markup
      Given <option> copied with <markup>
      Then it behaves as with the demo's markup, with nothing running at load

      Examples:
        | option                  | markup                               |
        | every tabs option       | four tabs                            |
        | every tabs option       | the second tab selected in the markup |
        | new-tn-follow-highlight | a fifth link                         |
        | every menu option       | three items and nine items           |

    Scenario Outline: Three options and a logo on one page
      Given <group> pasted together with the logo link, as classic scripts and as modules
      When each option is driven in turn
      Then only that option's own elements change
      And the logo link still navigates to /home
      And no new name is left on window

      Examples:
        | group                                                  |
        | two theme-switch options and a dialog viewer           |
        | two dialog viewers and a scroll reveal                 |
        | two rows options and a search option                   |
        | h-cards-tilt, h-cards-magnetic and h-thumbs-loupe       |
        | two tabs options and a toggle                          |

    Scenario Outline: A collision is caught
      Given today's <fault>
      When the copy-alone test runs
      Then it fails and names the options

      Examples:
        | fault                                                                  |
        | two theme options cancel each other on one click                       |
        | one click opens two viewer dialogs                                     |
        | tilt, magnetic and loupe declare const fine at the top level           |
        | two rows options declare const still at the top level                  |
        | a rows announcement lands in a loading option's live region            |

    Scenario: Every var() has a source
      When a copied block's CSS and script are read
      Then every var() it uses is set in the block, set by its use.js, set inline in its sketch, set by the kit function it imports, or is a kit token or kit hook
      And no block reads a catalogue page token such as --cat-ink

    Scenario: A var() with no source fails
      Given a planted block that uses var(--x-gap) and never sets it
      When the copy-alone test runs
      Then it fails and names --x-gap

    Scenario: Focus comes back from the option's own code
      Given a copied dialog, menu, popover, viewer or toast
      When it closes from the keyboard
      Then focus returns through a focus() call the copy makes, not through the browser's own <dialog> restore
      And focus never lands on <body>

    Scenario: Leaving focus to the browser fails
      Given a planted dialog whose close handler does not call focus()
      When the copy-alone test runs
      Then it fails, even though Chromium put focus back on the opener

    Scenario: An opener that was <body> is not used
      Given new-toasts-saving-morph opened while focus sat on <body>
      When it closes
      Then focus goes to a real control, not to <body>

    Scenario: A promised announcement is made
      Given an option whose touch, sees or reducedMotion text promises an announcement
      When it is driven
      Then the text changes inside a live region that was on the page before the change
      And a region the sketch marks as hidden is visually hidden by the option's own CSS

    Scenario: Visible screen-reader text fails
      Given a copied rows option whose sketch uses class visually-hidden that its CSS does not define
      When the copy-alone test runs
      Then it fails, because the region shows as visible text

    Scenario: A missing live region fails
      Given a copied loading option whose live region is only in demoHtml
      When the copy-alone test runs
      Then it fails and names the option

    Scenario: Form fields are readable on a dark host
      Given every form-feedback option copied on the dark host
      Then field text meets 4.5:1 and field borders and states meet 3:1

    Scenario Outline: What a script really moves
      Given <option> copied alone at <size>
      When it is driven to its largest movement
      Then the measured travel is at most its spec.travelPx plus 1 px

      Examples:
        | option            | size                                |
        | h-cards-magnetic  | the pointer at a corner, diagonal    |
        | h-cards-tilt      | a 360 x 200 card, pointer at a corner |
        | h-thumbs-loupe    | the pointer at the picture's edge    |
        | new-dm-menu-glide | four items, Home to End              |

    Scenario: A travel past the spec fails
      Given a planted magnetic option that caps each axis but not the diagonal
      When it is measured
      Then it fails and gives the measured travel

    Scenario Outline: Under reduced motion the loupe keeps its function (decision 2026-12-30)
      Given h-thumbs-loupe copied alone at 192 x 128 under <switch>
      When the pointer moves onto the picture
      Then right after each pointermove the lens centre is at the pointer within 2 px
      And no animation is running, and the lens is shown at once

      Examples:
        | switch                         |
        | prefers-reduced-motion         |
        | html[data-motion="reduce"]     |

    Scenario: A loupe that holds still or glides under reduced motion fails
      Given a planted loupe that stays at the centre under reduced motion
      And a planted loupe that glides to the pointer over 200 ms
      When each is checked under both reduce switches
      Then each fails

    Scenario: The test is free of the three known artefacts
      Then the root view-transition-name on <html> does not count as an element named at rest
      And the menus keep the wrapper line their sketch starts with
      And a menu is held to what its use.js says (it opens below its button and does not flip), not to the viewport edge

    Scenario: Only the known navigation error is allowed
      Given a page change and the logo link on one page
      When the logo is followed
      Then the error "ViewTransition opt-in disabled" is allowed
      And any other page error fails the option

  Rule: Spec and text changes are recorded (decision 2026-12-30)

    Scenario: A revised entry
      Given an option whose sees or spec changed in this release
      Then its history holds an entry with site "motion catalogue", date 2026-12-30, offeredAs "revised: <what>", picked false and flags ["revised"]
      And the entry may sit anywhere in that history: history is merged in file read order, so the tests check presence, not position
      And a seed option's entry is in motion-kit/catalogue/history-release.json, never in seed/

    Scenario: A revised entry is not a pick
      When catalogue.html shows the option's card
      Then the "Picked" row does not list a revised entry
      And picks stay picked true, pickedBy "owner" with their date, with no notes or ratings

    Scenario: Every changed option is recorded
      Given the diff of the sources against base 1fda093
      When each option whose sees or spec differs is listed
      Then each has a revised entry naming what changed

  Rule: Hive leftovers stay out of the public repo (point 7)

    Scenario Outline: A hive run folder is ignored
      When git check-ignore reads .pHive/<folder>/x
      Then the path is ignored

      Examples:
        | folder         |
        | test-artifacts |
        | episodes       |
        | test-baseline  |

    Scenario: The brand files and the release stay tracked
      Then .pHive/brand/ files are not ignored
      And motion-kit/catalogue/dist/ is not ignored

  Rule: The whole suite is quick enough on dragon (AC7)

    Scenario: npm test under ten minutes
      Given the full catalogue and the load average recorded before the run
      When "cd motion-kit && npm ci && npm test" runs on dragon
      Then it finishes in under 10 minutes with every test passing

    Scenario: The browser file runs options in parallel
      Then the per-option tests run four options at a time, on catalogue.html?only=<id>
      And each option's own tests run one after another

    Scenario: A timeout under load is not hidden
      Given a test that times out while the load average is over 40
      Then that file is re-run alone and the report says so
      And no timeout is raised to make it pass
