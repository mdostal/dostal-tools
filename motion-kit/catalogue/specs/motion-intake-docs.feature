# Story motion-intake-docs (Ariadne epic motion-grading rev 4.2, slice S9, decision D24), the dostal-tools half.
# The docs of the motion intake: motion-vocabulary points to the catalogue and names the one budget behind its
# labels; ariadne-ui-overhaul's step 2 runs `ariadne judge` and `ariadne motion offer` instead of hand-built
# options pages; REGISTRY.yaml lists the catalogue. The dostal-tools-internal half (motion-transitions and
# cta-check skills) and the Ariadne half (CHANGELOG, README) are their own PRs.
# The story: Ariadne .pHive/epics/motion-grading/stories/motion-intake-docs.yaml (3 acceptance criteria).
# Tests: motion-kit/test/intake-docs.test.mjs (the skill text, no browser), tests/test_site.py (the registry).

Feature: The motion skills point to the catalogue, the offer and the judge

  Background:
    Given the released catalogue in motion-kit/catalogue/ (catalogue.json, tag motion-catalogue-v1)
    And the house budget in motion-kit/budget.json
    And Ariadne's `ariadne judge` (with its CTA part) and `ariadne motion offer` on Ariadne's dev branch

  Rule: Each skill names the catalogue, the offer and the judge's CTA part (AC1)

    Scenario Outline: A skill names all three
      When <skill> is read
      Then it links the catalogue path motion-kit/catalogue/
      And it names `ariadne motion offer`
      And it names `ariadne judge` and the judge's CTA part

      Examples:
        | skill                                |
        | skills/motion-vocabulary/SKILL.md    |
        | skills/ariadne-ui-overhaul/SKILL.md  |

    Scenario: ariadne-ui-overhaul's step 2 runs the judge and the offer
      When step 2 of skills/ariadne-ui-overhaul/SKILL.md is read
      Then its per-pass sequence runs `ariadne judge <RUN_DIR>` and `ariadne motion offer <RUN_DIR>`
      And it no longer asks for hand-built options pages
      And its "CTA check" section says `ariadne judge` runs that check as its CTA part, outside the score

    Scenario: People pick in the offer, Ariadne applies the picks
      When either skill describes choosing motion
      Then it says people pick from the offer and Ariadne applies the picks
      And it points to Ariadne's docs/motion-offer.md
      And it names no Ariadne route or command that is not on Ariadne's dev branch

  Rule: motion-vocabulary names the one budget and marks its wider advice (AC2)

    Scenario: budget.json is the house budget behind the labels
      When skills/motion-vocabulary/SKILL.md is read
      Then it names motion-kit/budget.json as the house budget the catalogue's labels use
      And it gives the budget's limits: 320 ms, 4 px, scale 0.95 to 1.05, no keyframes
      And the limits it gives equal the ones in motion-kit/budget.json

    Scenario: The wider advice is marked and the differences are named
      When skills/motion-vocabulary/SKILL.md is read
      Then its wider advice is marked as advice for marketing and content pages
      And it says where that advice differs from the house budget: duration, keyframes, view transitions and
        scroll effects, rotation and 3D

  Rule: Nothing private goes into the public skills

    Scenario: No private package or transition is named
      When either skill is read
      Then it names no private package and no private script
      And it names the internal repo only where it already did (the third-party skills line)
      And the private repo's own test checks it names none of the private transitions (their names stay private)

  Rule: Both REGISTRY.yaml entries hold and the tests pass (AC3)

    Scenario: The registry lists the catalogue and the updated skills
      When REGISTRY.yaml is read
      Then it parses and its ids are unique
      And it has a motion-catalogue tool whose path and entrypoint exist
      And the motion-vocabulary and ariadne-ui-overhaul summaries name the catalogue, the offer and the judge
      And `bin/dostal-tools find catalogue` lists motion-catalogue

    Scenario: The facts in the text are the release's
      When the catalogue counts in the skill and the registry are read
      Then they equal motion-kit/catalogue/dist/catalogue.json
      And with ARIADNE_DIR set, the tag equals Ariadne's catalogue pin and the offer facts are in docs/motion-offer.md

    Scenario: The repo's tests pass
      When "cd motion-kit && npm ci && npm test" and "python3 -m pytest tests" run
      Then both pass
