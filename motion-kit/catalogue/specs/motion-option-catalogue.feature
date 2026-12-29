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
