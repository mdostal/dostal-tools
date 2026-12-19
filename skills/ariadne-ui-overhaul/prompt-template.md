# Copy-Paste Session Kickoff Prompt

Replace `{{TARGET_REPO}}`, `{{APP_URL}}`, and `{{GH_PAGES_URL}}` (or pass a list of repos to run sequentially/in parallel worktrees):

```markdown
Load and follow the `ariadne-ui-overhaul` skill (`skills/ariadne-ui-overhaul/SKILL.md` and `personas-30.md`) for **{{TARGET_REPO}}**.

- **App URL:** {{APP_URL}}
- **GitHub Pages URL:** {{GH_PAGES_URL}}
- **Scope:**
  1. Audit `dev` vs `main`, open PRs, and GitHub Pages build source, and inventory all shipped features.
  2. Run a full **3-pass Ariadne Triplet** (`crawl`, `contrast`, `digest`, `measure`, `chart`) + **30-Agent Persona Evaluation** on the App UI — fixing structure/clarity/a11y after Pass 1, elevating visual craft + intentional motion (`prefers-reduced-motion` safe) after Pass 2, and proving measurable improvement across all metrics and all 6 persona cohorts (30/30) on Pass 3.
  3. Run the **same 3-pass Ariadne Triplet + 30-Persona Evaluation** on the repository's **GitHub Pages (`/docs`)**, adding every shipped capability with crisp interactive demos, clean motion, and zero stale assets.
  4. Verify tests/typecheck/build, open clean PR(s) to `dev`, prepare the `dev -> main` release PR so GitHub Pages publishes cleanly, and report the Pass 1 -> Pass 2 -> Pass 3 metrics & 30-persona scorecard table.
```
