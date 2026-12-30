# Story motion-catalogue-harvest-a (Ariadne epic motion-grading, slice S9).
# The options pages of 2026-12-19 (Ariadne) and 2026-12-22 (tools.mdostal.com, audit.mdostal.com, mdostal.com)
# become catalogue entries for solid-buttons, outline-buttons, cards and thumbnails, with every sighting kept as
# history. Written from the story's acceptance criteria before the options were built.

Feature: Harvest the options pages for solid buttons, outline buttons, cards and thumbnails

  Background:
    Given the sources snapshotted in the harvest scratch folder (the four options pages and their panel results)
    And the owner's picks, of which only "picked: true, pickedBy: owner" and the date may go public
    And the catalogue sources in motion-kit/catalogue/ with this lane's files in harvest/

  Scenario: Every radio of the four kinds lands in exactly one bucket
    Given the radios of the solid, outline, card and thumbnail sets on the four pages
    When the harvest runs
    Then harvest/report-motion-catalogue-harvest-a.md lists each radio once, in one bucket:
      | bucket      | meaning                                                                  |
      | option      | a sighting of an entry this lane adds to harvest/<kind>.json             |
      | merged      | a sighting of an idea the seed already holds, kept in history-a.json     |
      | baseline    | what the site had and the page says so, with no motion of its own        |
      | handed-off  | an option of a kind this lane does not own, written to handoff-a.json    |
    And the bucket counts add up to the number of radios per page
    And the mdostal.com menu-structure set is written up in harvest/ia-menus.md, not as options

  Scenario: An idea seen on several sites is one entry with one sighting per offer
    Given an idea offered on more than one page (for example the arrow nudge)
    When it is catalogued
    Then there is one entry for it
    And its history has a sighting for every radio that offered it, each with the site, the date, what it was offered as, the panel mean (or none when it was not judged), the panel's flags and picked true or false

  Scenario: The owner's picks are on the right entries
    Given every pick in picks.json for these four kinds
    When the catalogue is built
    Then each one is a history entry with picked true, pickedBy "owner" and the pick's date
    And no note or rating from picks.json is in any file of the repository

  Scenario: Each kind has at least ten options
    When "node catalogue/validate.mjs --min-per-kind 10 --kinds solid-buttons,outline-buttons,cards,thumbnails" runs
    Then it passes

  Scenario: Liveliness is spread
    When the options of each of the four kinds are listed
    Then at least three are calm
    And at least one is lively
    And at least one is playful

  Scenario Outline: Every option of the lane keeps the floor in the browser
    Given the built catalogue page in Chromium
    When the option "<check>" is checked
    Then it holds

    Examples:
      | check                                                                                              |
      | under reduced motion it is at its end state 50 ms after its trigger, with nothing running           |
      | Tab from its heading lands inside the demo with :focus-visible, and a hover's focus twin shows      |
      | a tap on a touch screen leaves no stuck hover, and a tap elsewhere puts it back at rest            |
      | the boxes outside its container (and, for layout stable, the layout inside it) do not move         |
      | its budget label names exactly the rules Ariadne's guard finds in its CSS plus those its spec breaks |

  Scenario: The source sites' brand colours never reach a built file
    Given SITE_COLOURS in motion-kit/test/catalogue.test.mjs lists the brand colours of tools.mdostal.com, audit.mdostal.com and mdostal.com, light and dark, each with where it came from
    When the catalogue is built
    Then no built file carries one of them
    And plain greys stay allowed
