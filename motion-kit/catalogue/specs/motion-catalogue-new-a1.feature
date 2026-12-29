# Story motion-catalogue-new-a1 (Ariadne epic motion-grading rev 4.2, slice S9, decision D24).
# New options for two core kinds: text-links and tabs-navigation, at least ten each, in
# motion-kit/catalogue/new/. Written from the story's acceptance criteria before any option was built.
# Tests: motion-kit/catalogue/validate.mjs (format, labels, counts), motion-kit/test/catalogue-browser.test.mjs
#        (the floor in Chromium) and the liveliness count below (a node one-liner over the sources).

Feature: New text-link and tabs-and-navigation options

  Background:
    Given the catalogue format, validator and floor test merged in dostal-tools PR #21
    And the house budget in motion-kit/budget.json
    And the story's sources in motion-kit/catalogue/new/{text-links,tabs-navigation}.{json,css,js}

  Rule: Each kind holds at least ten options that validate

    Scenario Outline: The kind is full
      When `node motion-kit/catalogue/validate.mjs --min-per-kind 10 --kinds <kind>` runs
      Then it exits 0
      And it counts at least 10 options of kind <kind>

      Examples:
        | kind            |
        | text-links      |
        | tabs-navigation |

    Scenario: Both kinds together
      When `node motion-kit/catalogue/validate.mjs --min-per-kind 10 --kinds text-links,tabs-navigation` runs
      Then it exits 0

    Scenario: Names never clash with another lane
      Given every new text-link option's id starts with "new-tl-" and its classes with "ntl-"
      And every new tabs-navigation option's id starts with "new-tn-" and its classes with "ntn-<option>"
      And every part of an option is styled only under a child selector of that option's own root
      And every :root token the options set is a kit token with the kit's value, or starts with "--ntl-" or "--ntn-"
      When the whole catalogue validates
      Then no class, token, id or demo picture is shared with another option
      And two options copied onto one page (one inside the other) do not change each other's look
      And no copied rule styles a person's own content inside the option (demo spacing lives in the demo markup)

  Rule: Liveliness is spread from calm to playful

    Scenario Outline: The spread in a kind
      When the options of kind <kind> are listed by liveliness
      Then at least three are calm
      And at least one is lively
      And at least one is playful

      Examples:
        | kind            |
        | text-links      |
        | tabs-navigation |

    Scenario: Each option says what someone sees
      Then every option has a one-sentence "sees" in plain words
      And no two options of a kind have the same name

  Rule: Every option keeps the accessibility floor (the browser test)

    Scenario: Reduced motion shows the end state at once
      Given the page under prefers-reduced-motion: reduce
      When an option is driven (Play, hover, or focus)
      Then 50 ms later it is at its end state and no animation is running
      And its CSS has its own @media (prefers-reduced-motion: reduce) block that sets transition: none
      And an html[data-motion="reduce"] copy of it

    Scenario: A focus twin for every hover
      Given an option whose trigger includes hover
      Then its hover rules sit inside @media (hover: hover)
      And its :focus-visible twin sits outside that media query
      When Tab moves from the option's heading into its demo, on a desktop and on a touch screen
      Then focus lands inside the demo with :focus-visible
      And the demo looks different from rest

    Scenario: A tap leaves no stuck hover
      Given the touch emulation, which has no hover
      When the hovered element is tapped and the :hover a phone leaves is put on it
      Then the demo looks the same as without that hover
      And after a tap elsewhere it is back at rest

    Scenario: Tabs work from the keyboard
      Given a tabs demo
      Then it is a tablist with one tab in the Tab order (the selected one)
      And Left, Right, Home and End select and focus a tab
      And only the selected panel can be reached; the others are inert

    Scenario Outline: The copied tabs work with any tab count and any starting tab
      Given a tab option's use.css and use.js, with the markup sketched at the top of its use.js
      And <tabs> tabs, of which tab <start> is marked aria-selected="true" in the markup
      When the page loads
      Then the tabs sit in one row and the indicator and panel are on tab <start>, with nothing animating
      And they look as they do after clicking tab <start> on a page that starts on the first tab
      And after End the indicator is under the last tab

      Examples:
        | tabs | start |
        | 3    | 2     |
        | 4    | 3     |
        | 4    | 4     |

    Scenario: Nothing outside the demo moves
      When an option plays
      Then the boxes of every element outside its demo container are the same before and after
      And for a layout: stable option the layout boxes inside it are the same too

    Scenario: It moves
      When an option is driven at normal motion
      Then the demo looks different from rest at some point

  Rule: Labels are true and sources are honest

    Scenario: The budget label is true
      Given travel is how far a visible thing moves: an indicator that crosses the tabs travels whether it is
        translated or clipped, and a line that grows in place does not
      Then an option's budget.trips holds every rule Ariadne's guard finds in its CSS
      And every rule its spec breaks (motion a script drives)
      And nothing else
      And budget.fits is true exactly when trips is empty

    Scenario: The options cite where their ideas came from
      Then every option lists its sources with an https url, a licence and what it took
      And the sources are motion-vocabulary (dostal-tools, MIT), Emil Kowalski's design-engineering skill (MIT)
        and Vercel's web interface guidelines (MIT)
      And no code or text comes from dostal-tools-internal or from a source that is not MIT

    Scenario: Neutral demos only
      Then demos use kit tokens, currentColor and neutral greys, and no site's colour, font, logo or picture
      And demo links point at #demo-<id>, an id inside the demo, or catalogue-next.html
      And any demo picture is in new/demo/ with a name that starts with its kind

    Scenario: Nothing built is committed
      Then catalogue.json and catalogue.html are not in the branch
