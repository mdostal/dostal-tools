# Story motion-catalogue-new-b1 (Ariadne epic motion-grading rev 4.2, slice S9, decision D24).
# New options for two core kinds: loading-progress and rows-lists, at least ten each, made for the catalogue.
# Sources: motion-kit/catalogue/new/{loading-progress,rows-lists}.{json,css,js}; notes in
# motion-kit/catalogue/new/motion-catalogue-new-b1.md.
# Tests: motion-kit/catalogue/validate.mjs (format, labels, counts) and
#        motion-kit/test/catalogue-browser.test.mjs (the floor, in Chromium, for every option).

Feature: New loading-progress and rows-lists options

  Background:
    Given the budget in motion-kit/budget.json
    And the new options in motion-kit/catalogue/new/loading-progress.json and motion-kit/catalogue/new/rows-lists.json

  Rule: Each kind is full

    Scenario Outline: At least ten options of the kind
      When "node motion-kit/catalogue/validate.mjs --min-per-kind 10 --kinds <kind>" runs
      Then it exits 0
      And the story's new tier alone holds at least ten options of kind <kind>

      Examples:
        | kind             |
        | loading-progress |
        | rows-lists       |

  Rule: A person has a real choice, from calm to playful

    Scenario Outline: Liveliness is spread
      When the new options of kind <kind> are listed
      Then at least three are calm
      And at least one is lively
      And at least one is playful
      And each one's "sees" says in one plain sentence what a person sees

      Examples:
        | kind             |
        | loading-progress |
        | rows-lists       |

  Rule: Every option keeps the accessibility floor

    Scenario: Reduced motion goes to the end state
      Given any of the story's options under prefers-reduced-motion: reduce
      When its demo is played
      Then 50 ms later it is at its end state and nothing is running
      And it is still the same a second later

    Scenario: A loader never moves on its own for more than five seconds (WCAG 2.2.2)
      Given any loading-progress option
      Then nothing in its demo moves until a person starts it
      And once started, every animation in it has ended within five seconds
      And under reduced motion nothing in it animates at all

    Scenario: Keyboard reaches every demo
      Given any of the story's options, on a desktop and on a touch screen with a keyboard
      When Tab is pressed from the option's heading
      Then focus lands inside its demo and matches :focus-visible
      And for an option with a hover, the focus twin shows

    Scenario: A tap leaves no stuck hover
      Given an option with a hover trigger, on a touch screen
      When its target is tapped
      Then it looks the same with and without the :hover a phone leaves behind
      And a tap elsewhere brings it back to rest

    Scenario: Nothing outside the demo moves
      Given any of the story's options
      When its demo plays
      Then the boxes of every element outside its container are the same before and after
      And an option with layout "stable" keeps every layout box inside its container too

    Scenario: Rows that insert, remove or reorder say so
      Given a rows-lists option that inserts, removes or reorders rows
      Then its layout is "changes"
      And it resizes or reorders only inside its own container
      # The undo strip deletes without removing: its strip takes the row's own grid cell, so it is "stable".

    Scenario: The copyable code keeps the same floor as the demo
      Given any of the story's options, its CSS, its use.js and its markup on a blank page
      When it runs under prefers-reduced-motion: reduce, and again under <html data-motion="reduce">
      Then no Web Animation and no transition runs, and nothing blinks
      And a loader's motion has ended within five seconds even when the load goes on longer
      And what its card says is announced, is announced by the copied code
      And a load that fails leaves nothing busy, dimmed or disabled

  Rule: Every label is honest

    Scenario: The budget label matches the rules
      Given any of the story's options
      When validate runs
      Then its budget.trips is exactly what Ariadne's guard finds in its CSS plus what its spec breaks
      And its budget.fits is true exactly when budget.trips is empty

    Scenario: It says where it came from, and nothing private
      Given any of the story's options
      Then its sources name motion-vocabulary, Emil Kowalski's skills or Vercel's interface guidelines (all MIT) with what was taken
      And it names no private package or repository and carries no site's colours, fonts, logos or pictures
