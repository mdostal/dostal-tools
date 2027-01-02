# Evaluation of five public UI design skills (PANT-4923, 2027-01-01)

Five public repos were reviewed for licence, quality, overlap with the skills in this repo and Ariadne, and
supply-chain risk. Each was cloned at the commit below and read; no script, installer or hook was run.

| Repo | Commit | Licence | Verdict |
|---|---|---|---|
| [anthropics/skills](https://github.com/anthropics/skills) (`frontend-design`) | `719bc4d` | Apache-2.0 | Install `frontend-design` as is for builds; its plan-review-build process and list of generated-page tells are folded into [SKILL.md](SKILL.md). |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | `a4c4862` | Apache-2.0 | Rules adapted. The detector is useful as a pinned, offline external tool on a build machine. Do not install the skill whole. |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | `033b4aa` | MIT | Craft numbers and copy rules adapted. Do not install: its Stop hook can hold an agent session. |
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `57b7b61` | MIT | A few UX rules adapted. Its data is usable only as a lookup; its style recommendations push trend defaults. Skip the CLI. |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | `f5ea3bc` | MIT | Motion and layout-shift numbers adapted. Markdown only, safe to install the generic skills as is. |

## What each one is

**Anthropic `frontend-design`** (71 lines). A design-lead brief: name the subject, write a compact token plan,
check it against the brief for defaults, build, critique from screenshots. Its list of the five looks that
generated pages cluster around (cream + serif + terracotta; near-black + acid accent; broadsheet hairlines;
the SaaS card kit; template chrome such as eyebrows, middle dots and appended arrows) is the best short
statement of the problem. Other UI-adjacent skills in the repo: `webapp-testing` (Playwright helpers; its
`with_server.py` runs `--server` through a shell, so only pass trusted commands), `theme-factory` (a pattern,
needs our tokens), `web-artifacts-builder` (installs about 40 unpinned packages and unpacks a bundled
tarball; do not run unreviewed), `brand-guidelines` (Anthropic's own brand; skip).

**Impeccable.** A large skill (24 sub-commands, about 4,800 lines of references, 5 subagents) plus a Rust
detector with about 63 deterministic rules (`npx impeccable detect --json <dir|url>`; ids such as
`gradient-text`, `side-tab`, `bounce-easing`, `overused-font`, `ai-color-palette`). The best file is
`reference/craft-floor.md`: a short Verify list and a Refuse list. Risks: the repo's `.claude/settings.json`
sets SessionStart, PostToolUse and Stop hooks that run its engine, so never open a clone as a Claude Code
project; the launcher downloads a prebuilt binary (checksummed) from GitHub releases; opt-in telemetry and a
daily update check (off with `DO_NOT_TRACK=1`, `IMPECCABLE_OFFLINE=1`, `IMPECCABLE_NO_UPDATE_CHECK=1`); a
server-side "Pro" rule set outside the repo. `extension/walks/consent-rules.js` is MPL-2.0; not taken.

**Taste Skill.** A 68-line skill over 43 reference files, about 700 scripts (129k lines) and 111 MB of assets:
art direction pickers, generators and a headless-Chrome check at 1440/390/320 px (overflow, overlap, tap
size, empty bands, placeholders, console errors). `references/craft.md` has the most concrete finishing
numbers of the five (nested radii, one focal colour five to eight times, display tracking). The separate
`taste-copywriting` skill is short and good. Risks: a Stop hook in the skill's front matter runs
`gate.mjs` and, once a build is armed, can block the agent from stopping for minutes at a time (which
conflicts with Multica run rules); `install.sh` symlinks, so an upstream pull changes live code. Network is
allowlisted to nine hosts and used only on explicit commands; no telemetry found. Not fully audited (129k
lines; greps plus the core libraries).

**UI UX Pro Max.** A Python (standard library) search over 3.1 MB of CSVs: 194 palettes, 74 font pairings,
89 styles, 141 UX rules, 194 product-to-style rules, 23 stack files. The UX rules and `pro-rules.md` are
specific and good (dvh, paste and passkeys, reserved space, 3:1 non-text contrast, measured scrims). The
data is weaker: pairings lean on overused families (Inter, Poppins, Space Grotesk), 36 of 194 palettes use
the default indigo/violet, some rows are inconsistent (the "Dental" palette's "smile yellow" accent is its
primary blue), and the reasoning table recommends glassmorphism for general SaaS and pushes aurora,
neumorphism, gradients and parallax. Risks: the CLI self-updates with `npm install -g ...@latest`; the
sibling `design` skill loads every key in `~/.claude/.env`; the `stack/` kit runs three unpinned MCP servers
and allows `Read(//home/**)`.

**Emil Kowalski.** 18 Markdown skills, no scripts, no hooks. Generic and strong: `emil-design-eng`,
`improve-animations` (one rule catalogue), `choreograph`, `gestures`, `mobile-native`, `break-ui`,
`fix-layout-shift`. Product-tied: `ask-sonner`, `pick-ui-library`, `find-me-a-prompt` (runs third-party
prompts verbatim; treat as untrusted), `animate-expo`, `write-swift`. Two skills explicitly tell the agent
to treat repository content as data.

## Overlap with this repo and Ariadne

- **motion-vocabulary** agrees with Emil on press scale 0.97, transform and opacity only, reduced motion,
  no layout shift, exits faster than entrances. It had no shared easing tokens and no stagger number;
  ui-craft-review now gives both. Differences: Emil caps UI at 300 ms (our budget allows 320, and 400 for
  large travel); the Bounce effect's squash (0.96 × 0.94) is below the 0.95 floor that the same skill
  says Ariadne's motion guard enforces. Not verified yet whether the guard flags it; left for a follow-up.
- **ariadne-ui-overhaul** Pass 2 asked for "staggered list reveals" everywhere, which the sources list as a
  generated-page tell. It now points to ui-craft-review instead.
- **design-lab / judge-panel** cover art direction and scoring. The Refuse list in ui-craft-review is a
  ready set of criteria for a judge-panel lens ("looks generated").
- **Ariadne** already decides by code overflow, target size, unnamed controls, ambiguous links, overlap and
  contrast, which covers Taste Skill's browser check. Rules code could add from live styles (eyebrow
  labels, gradient text, one-sided borders on rounded boxes, `transition: all`, `ease-in`, undefined easing
  tokens) are proposed as a follow-up ticket rather than built here.

## Not taken

Whole installs of Impeccable, Taste Skill and UI UX Pro Max (hooks, binaries, self-updaters); all scripts
and assets; the palette and style data as defaults; Emil's product-tied skills; Anthropic's brand skill.
The two non-repo links saved with the request are not UI skills. The gitconnected article ("AI Services
Beat Building AI Apps in 2027") returned HTTP 403 to the fetcher and was not read. The Instagram reel
(@itsvinayakg) is about landing clients with cold outreach: pitch one idea tied to a company's current plan
and start with the smallest company on the list. That belongs with icp-prospecting, not here.
