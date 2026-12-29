# Story motion-option-catalogue (Ariadne epic motion-grading rev 4.2, slice S8, decision D24).
# The catalogue format: source layout, budget.json, validator, build script, browser floor test and
# catalogue.html, seeded with the pieces motion-kit.js already exports.
# Tests: motion-kit/test/catalogue.test.mjs (validator, build, seed) and
#        motion-kit/test/catalogue-browser.test.mjs (the built page in Chromium).

Feature: The motion option catalogue

  Background:
    Given the budget in motion-kit/budget.json, with one id per rule of Ariadne's UI motion guard
    And option sources in motion-kit/catalogue/{seed,harvest,new}/<kind>.json with <kind>.css and <kind>.js beside them

  Rule: The budget is Ariadne's UI motion guard, as data

    Scenario: The limits equal the guard's
      When budget.json is read
      Then it holds max-duration 320 ms, max-travel 4 px, scale-range 0.95 to 1.05
      And the allowed transition properties are the guard's list
      And it has rules no-keyframes, no-view-transitions, no-rotate-skew-3d, hover-media and reduced-motion

  Rule: The validator refuses a broken source and says where

    Scenario: A required field is missing
      Given a source file with an option that has no "sees"
      When validate runs
      Then it fails
      And the error names the option id and the field "sees"

    Scenario: A hover with no keyboard twin
      Given an option whose trigger includes hover and that has no hoverTwin
      When validate runs
      Then it fails and names hoverTwin

    Scenario: A budget label that is not a rule
      Given an option whose budget.trips holds an id that is not in budget.json
      When validate runs
      Then it fails and names the unknown rule id

    Scenario: A label that hides a break of the budget
      Given an option whose CSS has a 600 ms transition and whose budget.trips is empty
      When validate runs
      Then it fails and names max-duration

    Scenario: Too few options in a kind
      Given a kind with one option
      When validate runs with --min-per-kind 2 --kinds <that kind>
      Then it fails and names the kind
      But with the default --min-per-kind 0 it passes

  Rule: The build writes catalogue.json and catalogue.html to the directory it is given

    Scenario: The same id in two source files
      Given two options with the same id in seed/cards.json and new/cards.json
      When build runs
      Then it fails and names the id and both files

    Scenario: History for a known option
      Given a history-site.json file with entries for an existing option id
      When built
      Then the entries are appended to that option's history

    Scenario: History for an unknown option
      Given a history-site.json file with an entry for an id that no option has
      When build runs
      Then it fails and names the id

    Scenario: A person's notes never reach the public file
      Given a history entry with a field that is not in the format (a note or a rating)
      When build runs
      Then it fails and names the field

  Rule: The seed holds every piece motion-kit.js exports

    Scenario: Every exported piece is in exactly one option
      Given the seed
      When built
      Then every function motion-kit.js exports for a piece appears in exactly one option's use.js
      And that option's kind, or one of its alsoFits, is the kind the story files it under
      And every class-only piece (bounce, press, fill sweep, thread edge, door, scroll peek, thread underline) is in exactly one option's use.css
      And no option names the private @dostal/motion-transitions package

    Scenario: The seed CSS is the kit's CSS
      Given a rule in a seed <kind>.css whose selector motion-kit.css also styles in the same media context
      Then its declarations are among motion-kit.css's declarations for that selector

  Rule: The built page holds every demo to the floor

    Scenario Outline: Each seed demo on catalogue.html
      Given the built catalogue.html in Chromium
      Then under reduced motion the <option> demo shows its end state at once (50 ms after its trigger), with nothing running
      And Tab from the option's heading lands inside its demo with :focus-visible, and a hover option shows its twin
      And under touch emulation a hover option looks the same with and without the :hover a tap leaves behind, and is back at rest after a tap elsewhere
      And the boxes of every element outside the demo's container are the same before and after it plays

      Examples:
        | option          |
        | every seed id   |

  # Added for the review of PR #21 (2026-12-28): lane-ready sources, true labels, the floor that moves.

  Rule: Parallel lanes can add files without breaking the format or the seed's checks

    Scenario: History and handoff files in a tier folder
      Given harvest/history-x.json naming an option, and harvest/handoff-x.json and harvest/report-x.md beside it
      When the catalogue is built
      Then the history is appended to that option
      And the handoff and report files are not read as kinds

    Scenario: A later option reuses a kit function and history names a seed option
      Given a new toasts option whose use.js calls toastStack, and a history file naming kit-toast-stack
      When the seed's checks run
      Then they still pass, because they look at the seed tier only

  Rule: A label is true by the owner's rule (2026-12-28)

    Scenario: Guard findings and spec breaks, nothing else
      Given an option whose budget.trips misses a rule Ariadne's guard finds in its CSS, or a rule its spec breaks
      When validate runs
      Then it fails and names the rule
      And an option whose trips name a rule neither the guard nor the spec explains fails too

    Scenario: Reduced motion is judged on each option's own CSS
      Given an option whose CSS has no reduced-motion block of its own
      Then it must trip reduced-motion, whatever its script does

  Rule: No site colour reaches a built file

    Scenario: Every built file
      When the seed is built
      Then no built file, the demo pictures included, holds a colour of Ariadne's brand system

  Rule: The floor catches demos that do nothing or reflow

    Scenario: A demo that does nothing
      Given a demo whose Play does nothing
      Then the floor test fails it at normal motion

    Scenario: A stable option that reflows inside its demo
      Given a layout: stable option whose press changes its button's size
      Then the floor test fails it

    Scenario: A focus twin on a touch screen with a keyboard
      Given a hover option whose focus twin sits inside (hover: hover)
      When Tab lands on it under touch emulation
      Then the floor test fails it
