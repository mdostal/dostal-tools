# Story motion-catalogue-harvest-b (Ariadne epic motion-grading rev 4.2, slice S9, decision D24).
# Harvest the options built and judged on the 2026-12-19 and 2026-12-22 options pages for page-changes,
# images-viewer, theme-switch and scroll-reveals, with panel means and picks as history, and build new options
# until each of the four kinds holds at least ten.
# Sources: motion-kit/catalogue/harvest/{page-changes,images-viewer,theme-switch,scroll-reveals}.{json,css,js},
#          harvest/history-b.json, harvest/handoff-b.json, harvest/report-motion-catalogue-harvest-b.md.
# Tests: node catalogue/validate.mjs --min-per-kind 10 --kinds page-changes,images-viewer,theme-switch,scroll-reveals
#        test/catalogue.test.mjs and test/catalogue-browser.test.mjs (every option, in Chromium).

Feature: Harvest B: page changes, images and viewer, theme switch, scroll reveals

  Background:
    Given the options pages of 2026-12-19 (Ariadne) and 2026-12-22 (tools.mdostal.com, audit.mdostal.com, mdostal.com)
    And each page's panel results
    And the owner's picks, kept privately

  Rule: Every radio of the four kinds is accounted for once

    Scenario: The report buckets every radio
      When the harvest report is read
      Then each radio of the four kinds on the four pages is in exactly one bucket: option, merged, baseline or handed-off
      And a merged radio names the option id it went into
      And the bucket counts add up to the number of radios

    Scenario: A baseline that describes real motion becomes an option
      Given mdostal.com's reveal "Rise 20 px (live today)"
      When it is catalogued
      Then it is an option named for what it does, not a baseline

    Scenario: A no-motion choice is a baseline
      Given a radio that is "none", "live today" with no motion, or "instant"
      When it is catalogued
      Then it is a baseline and has no entry

  Rule: One idea, one entry, one sighting per site

    Scenario: An idea seen on several sites
      Given the crossfade offered on the Ariadne page, tools.mdostal.com, audit.mdostal.com and mdostal.com
      When it is catalogued
      Then there is one crossfade entry
      And its history has one sighting per site, each with its panel mean and picked true or false

    Scenario: An idea the seed already holds
      Given a sighting of the title morph, the navigation line, the zoom, the spring zoom or the 560 ms dark-mode wipe (W3)
      When it is catalogued
      Then it is not a new entry
      And it is in harvest/history-b.json under the seed option's id

  Rule: The owner's picks are labelled, never the owner's words

    Scenario: Every pick is on the right entry
      When the history is built
      Then each pick of the four kinds is picked true with pickedBy "owner" and the pick's date
      And no history entry carries a note, a rating or a person's name

  Rule: Each kind is full and spread

    Scenario Outline: Ten options a kind
      When validate runs with --min-per-kind 10 --kinds <kind>
      Then it passes
      And <kind> has at least three calm options, at least one lively and at least one playful

      Examples:
        | kind          |
        | page-changes  |
        | images-viewer |
        | theme-switch  |
        | scroll-reveals |

  Rule: Every option keeps the floor and labels its budget truly

    Scenario: The browser floor
      Given every option of the four kinds in the built catalogue.html
      When the catalogue browser test runs
      Then under reduced motion each shows its end state within 50 ms with nothing running
      And Tab from its heading lands inside its demo with :focus-visible
      And driving it changes the demo at normal motion
      And nothing outside its demo moves, and a layout: stable option does not reflow inside it

    Scenario: The budget label
      When validate runs
      Then each option's budget.trips is exactly what Ariadne's guard finds in its CSS plus what its spec breaks

    Scenario: Neutral and public
      Then no option's CSS, demo or picture carries a site's colour, font, logo or picture
      And no option names the private transitions package or its repository
      And each option cites where it came from
