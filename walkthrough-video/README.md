# walkthrough-video

Make a narrated product walkthrough from a scripted browser session. Generic: nothing in here knows about any one client or site.

Pipeline, in order:

1. `tts.mjs` — one WAV per narration line. Gemini TTS (`google/gemini-3.8-flash-tts`, voice Sulafat by default) through the Vercel AI Gateway via the AI SDK. Key comes from the env var `AI_GATEWAY_API_KEY`, read from a Portunus tempfile in the same shell; never from argv or a file in the repo.
2. `capture-lib.mjs` — `record({ id, outDir, size|device, headers, cookies, lines, ttsDir, build })`. One continuous Playwright recording per video. Inside `build`, call `step(lineId, async () => { ... })`: the step runs its actions, then holds until it is at least as long as that line's WAV (voice-first), and logs its real start/end to `steps.json`. Helpers: `moveTo`, `click`, `tap`, `type`, `scroll`, `goto`, `pause`. A red cursor overlay is injected on every document so viewers can follow the pointer (Playwright's recorder does not draw one).
3. `assemble.mjs out/<id> tts/<id> "Title" [--chapters chapters.json]` — lays each WAV at its step's start, mixes, encodes `<id>.mp4` (h264/aac) and `<id>-720p.mp4`, grabs `poster.jpg`, writes `chapters.json` with real timestamps.
4. `login-session.mjs <userDataDir> <url>` — headed browser on a persistent profile so a human signs in once; `record({ userDataDir })` then reuses it headlessly. For Meta, Google and other logins that cannot be scripted. Keep the profile directory outside every repo.
5. `record({ routes })` — answer write calls with fixtures (`[{ match, handler }]`) so a recording never mutates a real account.
6. `pgenv.py` — prints `export PG*=...` from a connection-string file so `psql` can run with no secret in argv. Used to check fixture data before recording.

Requirements: Node 20+, ffmpeg/ffprobe on PATH, Playwright browsers installed (`npx playwright install chromium`), Python 3 for `pgenv.py`.

Lessons baked in (from the Nov–Dec 2026 CADEX walkthroughs):
- Pre-set the site's consent cookie or the cookie banner eats clicks.
- `waitForURL(/\/parent\//)` also matches `/parent/login`; match the destination page.
- Target a form's own `<input type=file>` with `setInputFiles`; don't click the styled button.
- Write every scene script and narration file into a repo before the first recording. A scratchpad copy was lost to a kernel panic once.
- For a site behind Vercel deployment protection, pass the project's automation-bypass secret as the `x-vercel-protection-bypass` header. Never loosen the protection itself.

Scene scripts, narration lines, and client assets live in the private `dostal-tools-internal` repo under `clients/<client>/walkthroughs/` and import this package by path (`DOSTAL_TOOLS` env var, default sibling checkout).
