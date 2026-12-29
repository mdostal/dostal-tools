# Story motion-catalogue-new-a2 (Ariadne epic motion-grading rev 4.2, slice S9, decision D24).
# New options for two core kinds: dialogs-menus and form-feedback, at least ten each, in
# motion-kit/catalogue/new/. The story: Ariadne .pHive/epics/motion-grading/stories/motion-catalogue-new-a2.yaml.
# Tests: motion-kit/catalogue/validate.mjs (format, labels, counts),
#        motion-kit/test/catalogue-browser.test.mjs (the floor, every option),
#        motion-kit/test/catalogue-new-a2.test.mjs (liveliness spread; focus in, Escape, focus back).

Feature: New dialog, menu and form-feedback options

  Background:
    Given the budget in motion-kit/budget.json
    And the sources motion-kit/catalogue/new/dialogs-menus.{json,css,js} and new/form-feedback.{json,css,js}

  Rule: Each kind holds at least ten options that validate

    Scenario Outline: The validator passes with a minimum of ten
      When "node motion-kit/catalogue/validate.mjs --min-per-kind 10 --kinds <kind>" runs
      Then it exits 0
      And motion-kit/catalogue/new/<kind>.json alone holds at least ten options

      Examples:
        | kind          |
        | dialogs-menus |
        | form-feedback |

    Scenario: Every label is true against budget.json
      When validate reads each new option
      Then its budget.trips is exactly what Ariadne's guard finds in its CSS plus what its spec breaks
      And budget.fits is true only when budget.trips is empty

    Scenario: Names stay in their lane
      When the new options are read
      Then every id starts with "new-dm-" or "new-ff-"
      And every class that leads a selector starts with "dm-" or "ff-"
      And every :root token they set starts with "--dm-", "--ff-" or is a kit token with the kit's value

  Rule: The options are a real choice, from calm to playful

    Scenario Outline: Liveliness is spread
      When the options of <kind> are listed
      Then at least three are calm
      And at least one is lively
      And at least one is playful

      Examples:
        | kind          |
        | dialogs-menus |
        | form-feedback |

    Scenario: Each option says what a person sees and where it came from
      When an option is read
      Then "sees" is one plain sentence of what happens on screen
      And "sources" names motion-vocabulary, Emil Kowalski's skills or Vercel's interface guidelines, each MIT
      And no source is dostal-tools-internal or a vendor skill

  Rule: The accessibility floor holds for every option

    Scenario: Reduced motion shows the end state at once
      Given the page under prefers-reduced-motion: reduce
      When an option is driven (Play, focus or press)
      Then 50 ms later it is at its end state and nothing is running

    Scenario: Keyboard reaches every demo
      When Tab is pressed from an option's heading, on a desktop and on a touch screen
      Then focus lands inside its demo and matches :focus-visible

    Scenario: Every demo moves at normal motion
      When an option is driven at normal motion
      Then the demo looks different from rest at some point

    Scenario: Nothing outside the demo moves
      When an option plays
      Then the boxes of every element outside its container are unchanged
      And a layout: stable option keeps every layout box inside its container too

    Scenario: No stuck hover on touch
      Given an option that tints a control on hover
      Then the hover sits inside @media (hover: hover) and has a focus twin outside it with the same look
      # The twin is :focus-visible, or :focus for a menu item, where script moves focus and the tint must show.

    Scenario: A tap leaves no tint on a menu item
      Given a menu opened by a tap on a touch screen
      When the :hover a phone leaves behind sits on an item
      Then the item looks the same as without it

  Rule: Dialogs and menus keep focus right

    Scenario Outline: Focus moves in, Escape closes, focus returns
      Given the <kind of surface> demo <option>
      And keyboard focus on its opening button
      When Enter is pressed
      Then the surface is open and focus is inside it
      When Escape is pressed
      Then the surface is closed once it settles
      And focus is back on the opening button

      Examples:
        | kind of surface | option                      |
        | every dialog    | each new-dm- dialog option  |
        | every menu      | each new-dm- menu option    |
        | every popover   | each new-dm- popover option |

    Scenario: The same holds under reduced motion
      Given the page under prefers-reduced-motion: reduce
      When a dialog or menu is opened with Enter and closed with Escape
      Then focus moved in on open and is back on the opening button on close

    Scenario: A menu is a menu for the keyboard
      Given an open menu
      When ArrowDown is pressed
      Then focus moves to the next item
      And the opening button says aria-expanded="true" while open and "false" when closed

    Scenario: Play opens it and the Play button gets focus back
      When the page's Play button opens a dialog and Escape closes it
      Then focus is back on the Play button
