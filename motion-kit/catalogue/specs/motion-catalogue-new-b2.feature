# Story motion-catalogue-new-b2 (Ariadne epic motion-grading rev 4.1, slice S9, decision D24).
# New options for the core kind toasts-notices (at least ten) and the extra kinds toggles-switches and
# search (no minimum; several each), in motion-kit/catalogue/new/.
# Tests: motion-kit/test/catalogue.test.mjs and motion-kit/test/catalogue-browser.test.mjs (every option of
# the catalogue, so these too), plus validate.mjs with --min-per-kind.

Feature: New toasts and notices, toggles and switches, and search options

  Background:
    Given the catalogue format in motion-kit/catalogue/README.md
    And the budget in motion-kit/budget.json
    And the story's options in motion-kit/catalogue/new/{toasts-notices,toggles-switches,search}.{json,css,js}

  Rule: Toasts and notices hold ten options or more

    Scenario: The validator counts the core kind
      When `node catalogue/validate.mjs --min-per-kind 10 --kinds toasts-notices` runs in motion-kit/
      Then it exits 0

    Scenario: The whole catalogue still validates
      When `node catalogue/validate.mjs` runs in motion-kit/
      Then it exits 0
      And it lists toggles-switches and search with five options each

  Rule: The core kind spreads its liveliness (extra kinds have no minimum, as with the ten)

    Scenario: Calm, lively and playful toasts and notices
      Given the options of kind "toasts-notices" made by this story
      Then at least three are calm
      And at least one is lively
      And at least one is playful

    Scenario: The extra kinds still offer a range
      Given the options of kind "toggles-switches" or "search" made by this story
      Then at least three are calm and at least one is playful

  Rule: Notices are announced and can be dismissed

    Scenario: A notice demo is accessible
      Given any toasts-notices option of this story
      When its demo shows a notice
      Then the notice sits in a role="status", role="alert" or aria-live="polite" region
      And the notice has a button that dismisses it
      And a demo whose stack behaviour matters shows at least two notices

  Rule: Every option keeps the floor (the browser test)

    Scenario: Reduced motion
      Given any option of this story
      When reduced motion is on and its demo is played
      Then 50 ms later the demo is at its end state and no animation is running

    Scenario: Keyboard
      Given any option of this story
      When Tab is pressed from the option's heading, on a desktop and on a touch screen
      Then focus lands inside the demo and matches :focus-visible
      And an option with a hover trigger shows its focus twin

    Scenario: Touch
      Given an option of this story with a hover trigger
      When its target is tapped under touch emulation
      Then no hover look is left behind, and a tap elsewhere returns it to rest

    Scenario: Layout
      Given any option of this story
      When its demo plays
      Then no element outside the demo's container moves
      And an option labelled layout "stable" does not reflow inside its container either

    Scenario: It moves
      Given any option of this story at normal motion
      When its demo is played
      Then the demo looks different from rest at some point

  Rule: Labels are honest

    Scenario: The budget label
      Given any option of this story
      Then budget.trips is exactly what Ariadne's guard finds in its CSS plus what its spec breaks
      And budget.fits is true only when trips is empty

    Scenario: Public, neutral and cited
      Given any option of this story
      Then its classes start with its kind's prefix (nt-, ntg-, ns-) and its ids with new-<kind>-
      And it uses kit tokens, currentColor and neutral greys, no site's brand
      And its sources name motion-vocabulary, Emil Kowalski's skills (MIT) or Vercel's interface guidelines (MIT), ideas only
      And nothing in it names the private transitions package or its repository
