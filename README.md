# dostal-tools

Small MIT-licensed tools that run on your own machine, in two groups: fixes for a **Linux desktop**, and a shelf of
**other tools and kits** for art, design, motion, UI work and video.

| Section | What it is | Start here |
|---|---|---|
| [Linux desktop](#linux-desktop) | Check your camera, speakers and microphone before a call, fix an upside-down webcam and cancel speaker echo. | [Quickstart](#quickstart) |
| [Other tools and kits](#other-tools-and-kits) | A toolkit catalog, a sprite art pipeline, design skills, a motion kit, a UI overhaul kit, a walkthrough video pipeline, a Gemini Deep Research CLI and a secret scan. | `bin/dostal-tools list` |

[Site](https://mdostal.github.io/dostal-tools/) · [tools.mdostal.com](https://tools.mdostal.com)

## Linux desktop

**Check your camera, speakers and microphone before the call.** A local page for Linux desktops on PipeWire that
tests what callers see and hear, plus a corrected virtual camera for an upside-down webcam and an echo-cancelled
microphone for calls on speakers. Nothing leaves your machine unless you ask.

![The overview: a verdict, and cards for camera, speakers, microphone and echo](docs/img/hub-overview.png)

What is in it:

- **hub/**: the local test page for camera, speakers, microphone and echo, with a setup assistant and speaker EQ.
- **camera-flip/**: a corrected virtual camera (v4l2loopback) for a webcam mounted upside down, with a KDE Plasma 6 widget.
- **echo-cancel/**: an echo-cancelled PipeWire microphone for calls on speakers.
- **install.sh**: links all of it into place for your user (the camera needs `--system`); `--uninstall` removes it.

### Quickstart

Try it first, on any machine, with made-up devices (nothing on your computer is touched):

```sh
DOSTAL_TOOLS_DEMO=1 python3 hub/server.py     # then open http://127.0.0.1:47800
```

On a Linux desktop, install it and open the page (details under [Install](#install)):

```sh
./install.sh && dostal-tools
```

### What each part does

**hub/** is a local web page for checking and tuning a setup. It opens on an overview that says whether the
desk is ready for a call; camera, speakers, microphone, echo, setup assistant and tools each have their own
view and address (`/camera`, `/speakers`, `/microphone`, `/echo`, `/assistant`, `/tools`).

- Camera: live preview as callers see it, with resolution and frame rate.
- Speakers: output picker, volume, spoken left/right, tones, a 20 Hz to 20 kHz sweep, bass steps, pink
  noise and a phase check. Shows which jacks are plugged in.
- Microphone: default-mic picker, level meter, record and play back.
- Echo: plays test sound and measures how much of it the plain and the echo-cancelled mic pick up.
- Setup assistant: measures room noise, each speaker and a third-octave response through the
  microphone, lists findings in plain language, and can send the report to the `claude` CLI (or copy it
  for any assistant) for advice and a proposed speaker EQ. EQ profiles run as a PipeWire filter-chain
  sink and can be exported as EasyEffects presets.
- Bluetooth speakers: connect or disconnect paired ones.
- Tools: buttons that open pavucontrol, EasyEffects, qpwgraph, pw-top, alsamixer and the KDE sound and
  Bluetooth settings, when they are installed.

The page is served on `127.0.0.1:47800` only. Every API call needs a token the server hands to the page,
and the server runs a fixed list of actions, never arbitrary commands.

**camera-flip/** gives a webcam that is mounted upside down a corrected virtual camera (v4l2loopback). A
small daemon stays attached to the loopback device so every app always sees the corrected camera, and it
only opens the real camera while an app is reading. It comes with a system unit, a udev rule that hides
the raw camera from desktop apps (so nothing can grab it and block the corrected one), a polkit rule for
a passwordless on/off, and a KDE Plasma 6 panel widget.

**echo-cancel/** is a PipeWire echo-cancelled microphone (WebRTC) run as a user service, for calls on
speakers without a headset.

### Requirements

- Python 3 with numpy
- PipeWire with pipewire-pulse (`pactl`, `paplay`, `pw-record`) and alsa-utils (for the spoken test clips)
- ffmpeg and v4l2loopback (camera-flip only)
- Optional: EasyEffects, qpwgraph, pavucontrol, bluez, the `claude` CLI, KDE Plasma 6 for the widget

### Install

Clone it anywhere and run the installer from the checkout. It links things into place, so keep the
checkout where it is.

```sh
./install.sh            # hub page, echo-cancelled mic, speaker EQ service, Plasma widget
./install.sh --system   # also camera-flip (uses sudo)
dostal-tools            # open the page
./install.sh --uninstall
```

Settings are environment variables read by the installer:

| Variable | Meaning | Default |
|---|---|---|
| `BIN_DIR` | where the `dostal-tools` and `camera-flip` commands are linked | `~/.local/bin` |
| `DOSTAL_MIC` | PipeWire name of the microphone to echo-cancel | the current default mic |
| `DOSTAL_MIC_LABEL` | name apps show for the cleaned mic | `Microphone (echo cancelled)` |
| `CAMERA_FLIP_SRC` | the real camera, a `/dev/v4l/by-id/...` path | the first camera found |
| `CAMERA_FLIP_HIDE` | `0` keeps the real camera visible to apps | `1` |
| `SUDO` | command used for the root steps | `sudo` |

Your settings live in `~/.config/dostal-tools/`: the echo canceller's config, saved EQ profiles, and an
optional `env` file for the hub (`TMPDIR`, `DOSTAL_TOOLS_PORT`). Camera settings are in
`/etc/camera-flip.conf`: source, loopback device, size, frame rate and the ffmpeg filter. The default
filter is `hflip,vflip` (rotate 180 degrees); use `transpose=1` or `transpose=2` for a sideways camera.

### Using the flipped camera

In each call app, pick the camera named "Flipped camera" (the label comes from
`/etc/modprobe.d/v4l2loopback.conf`). Apps cache their camera list, so one that was already running may
need a restart the first time. The real camera's light only comes on while an app is reading.

### Measurement caveat

The response curve is taken with whatever microphone is on the desk. It is good for finding a dead
channel, missing bass or a large peak. It is not a calibrated measurement.

## Other tools and kits

Building blocks that are not tied to Linux. Run them from a checkout. `bin/dostal-tools list` and
`bin/dostal-tools find <query>` search one catalog that covers these and the Linux tools above.

### Toolkit catalog

**One place to find every tool and skill in this repository.** [REGISTRY.yaml](REGISTRY.yaml) is the public
catalog (JSON-compatible YAML) and `bin/toolkit.py` reads it with the Python standard library only.

```sh
bin/dostal-tools list
bin/dostal-tools find motion
```

The [skill authoring guide](skills/README.md) explains how to register a new tool or skill.

### Sprite art pipeline

**Turn a generated image into a clean game sprite, slice a character sheet into rig parts and review
candidates.** Three tools in [art-pipeline/](art-pipeline/): `clean-sprite`, `slice-parts` and
`build-contact-sheet`. Quickstart: `bin/dostal-tools art --help`.

The [art tools](art-pipeline/) work on local files and require Python 3.10 or newer with Pillow
and NumPy. Install the packages in your Python environment with `python3 -m pip install Pillow numpy`.
You can run the tools via `bin/dostal-tools art` or call the Python scripts directly.

#### Clean and check sprites

```sh
bin/dostal-tools art clean-sprite source.png sprite.png \
  --bg '#FFFFFF' --tolerance 30 --feather 1 --trim --pad 2 --extrude \
  --silhouette silhouette.png --check --max-size 256x256
bin/dostal-tools art clean-sprite sprite.png --check --max-size 256x256
```

Background keying follows matching pixels connected to the canvas border. When all four corners
are opaque, the tool can infer the background from corners with similar colors. Set `--bg` to
supply the key directly.
Edge recovery estimates opacity and removes background color from the edge using nearby foreground
pixels. Increase `--feather` for a wider blended edge, or set it to zero to skip edge recovery.
`--silhouette` writes a solid black mask of visible pixels on transparency. Use
`--silhouette-bg '#FFFFFF'` for a white backdrop.

Trim and padding use alpha to find the visible bounds. Extrusion extends RGB through transparent
padding while keeping alpha at zero. A check by itself validates an existing PNG. With a transform
or output, the check runs on the prepared sprite and reports opaque pixels at the canvas edge,
detached regions made entirely of semi-transparent pixels, and dimensions above the requested limit.

#### Slice character sheets

```sh
bin/dostal-tools art slice-parts character-sheet.png parts/ --manifest parts.json --pad 2
bin/dostal-tools art slice-parts character-sheet.png auto-parts/ --pad 2
```

The optional manifest is a JSON array. Each `bbox` is `[left, top, right, bottom]` in sheet
pixels with exclusive right and bottom edges. The input pivots `ox` and `oy` are pixel coordinates
measured from the upper-left of the box.

```json
[{"id": "arm", "bbox": [4, 2, 28, 44], "ox": 12, "oy": 8}]
```

Without a manifest, the tool detects regions of nonzero alpha after removing the sheet background
and assigns center pivots. Every output part is trimmed and padded. `rig-skin.json` records the
original sheet dimensions and each part's id, PNG filename, output dimensions and pivot normalized
to those output dimensions. Pivots outside a trimmed part can fall outside the interval from zero
to one.

#### Review candidates

```sh
bin/dostal-tools art build-contact-sheet candidates/ review/index.html --silhouettes
bin/dostal-tools art build-contact-sheet candidates.json review/index.html
```

The JSON spec can be an array of candidates or an object with a `title` and `candidates` array.
Candidate paths resolve relative to the spec. An optional `silhouette` image enables the silhouette
strip and lets you supply a mask. The tool makes any remaining silhouettes from image alpha.

```json
{"title": "Character review", "candidates": [
  {"id": "draft-a", "image": "draft-a.png", "silhouette": "draft-a-mask.png"}
]}
```

The HTML embeds its images and works offline. The tool creates `selected.yaml` alongside the
sheet with a selection field and space for notes, preserving any existing notes file.

Run the synthetic-image tests with `python3 -m unittest discover -s art-pipeline -v`.

### Design skills

**Claude Code skills that take product art from a first idea to shipped.** Six skills in [skills/](skills/README.md):
[design-lab](skills/design-lab/SKILL.md) (image-model art with character references),
[judge-panel](skills/judge-panel/SKILL.md) (a 100-trial judge panel),
[review-page](skills/review-page/SKILL.md) (tap-to-pick review pages),
[design-iteration](skills/design-iteration/SKILL.md) (second passes),
[print-ready](skills/print-ready/SKILL.md) (print files) and [ship-it](skills/ship-it/SKILL.md) (a shipping
checklist). Quickstart: link the skill folders into `~/.claude/skills`, as described in the
[skills README](skills/README.md#install).

### Decide together

**One page for everything that needs an answer, with a conversation on each item.** Agree or disagree, type, record, or
paste a screenshot. Sound is saved every few seconds, so a closed tab costs seconds instead of the whole recording, and
it is turned into text on your own machine. Start with [skills/decide-together](skills/decide-together/SKILL.md).

### Motion kit

**Ten named UI transitions and the small pieces every page needs, as dependency-free functions.** See
them in the [live demo](https://mdostal.github.io/dostal-tools/motion-kit/).

[motion-kit/](motion-kit/) has the dark-mode wipe,
number odometer, text decode, drag lift, avatar fan-out, toast stack, swipe actions, checkmark draw,
carousel depth and delete collapse. The page pieces: an image viewer (image links open in place, the
picture grows out of its thumbnail, plainly or on a soft spring), a navigation line for slow page
loads, a title morph between pages (cross-document View Transitions), and hover affordances (thread
edge for cards, thread underline for links, press, bounce or fill sweep for buttons, door and scroll
peek for image links). The skill says which to offer and that the person choosing decides. Each one
has a still end state under reduced motion, keeps its layout, stays readable for screen readers and has
a keyboard path.

```sh
cd motion-kit && npm install && npm run demo   # the demo page on 127.0.0.1:4180
npm test                                        # drives the demo in Chromium
```

```js
import { themeWipe, odometer, textDecode } from './motion-kit/motion-kit.js';
button.addEventListener('click', (e) => themeWipe(() => root.classList.toggle('dark'), { from: e }));
```

When to use which effect, the motion budget, which library to add when the kit is not enough, and the
scroll and 3D effects not built yet are in the [motion-vocabulary skill](skills/motion-vocabulary/SKILL.md).

### Ariadne UI overhaul kit

**Run a measured redesign of a web app and its Pages site.** The [ariadne-ui-overhaul](skills/ariadne-ui-overhaul/SKILL.md)
skill runs three crawl-improve-verify passes with [Ariadne](#related-tools), judged by a 30-persona panel after each
pass. Its [kit](skills/ariadne-ui-overhaul/kit/README.md) has the scripts: `pass.sh` (crawl, contrast, digest, measure and
chart on desktop and mobile), the panel judge pack and scorecard, and logo exploration.

```sh
ARIADNE_REPO=/path/to/ariadne KIT_SCRATCH=/path/to/scratch \
  skills/ariadne-ui-overhaul/kit/pass.sh my-app.config.json before
```

Start from the configs in [kit/examples](skills/ariadne-ui-overhaul/kit/examples/).

### Sound kit

**Find and repair rough sound in audio and video files.** [sound-kit/](sound-kit/) needs Python 3.10 or newer; checking and
cleaning also need ffmpeg and NumPy.

```sh
python3 sound-kit/sound.py check public/audio clip.mp4     # noise bursts, hard starts and ends, clipping, clicks
python3 sound-kit/sound.py clean clip.mp4 -o clip-clean.mp4 # a repaired copy; the picture is not encoded again
python3 sound-kit/sound.py strip voice.wav voice-only.wav   # only the sound of a WAV file, bit for bit
```

`check` ends with 1 when it finds an error (with `--strict` also for a warning), so it can stand in a build. `--json` gives
the list to a script and `--jobs` sets how many files are read at once. A hard start or end is right for a loop, so it is a
warning.

Google's Gemini speech appends a signed certificate after the sound of a WAV file. Code that skips 44 bytes and plays the
rest plays the certificate: about 0.16 s of full-volume noise at the end. Do not cut 44 bytes; use `pcm()` from
`sound-kit/sound.py` or `soundOnly()` from `sound-kit/wav.mjs`, which has no dependencies. `check` knows the certificate
Google uses today (valid to October 2027); a new one needs a new sample in `sound.py`.

### Walkthrough video

**Turn a scripted browser session into a narrated MP4.** [walkthrough-video/](walkthrough-video/README.md) records
one Playwright session with a visible cursor, makes the narration with Gemini text to speech through the Vercel AI
Gateway, and assembles the video with ffmpeg and chapter timestamps. Needs Node 20+, ffmpeg and a Gateway key.

```sh
cd walkthrough-video && npm install && npm run check
```

### Deep research

**Run Google's Gemini Deep Research agent from a brief and get a cited report.** [deep-research/](deep-research/README.md)
starts the run, waits for it and writes `report.md` with every citation pointing at the real page (Google's redirect
links expire), plus token and search counts. The [deep-research skill](skills/deep-research/SKILL.md) is the method
around it: one brief, Gemini and a Claude pass in parallel, claims checked at primary sources, one verdict doc.
Needs Node 20+ and a Gemini API key; a run costs about $1 to $7.

```sh
node deep-research/gemini-deep-research.mjs run --brief deep-research/brief-template.md --out research/my-topic
```

### DealFrame ICP & prospecting

**Safe DealFrame MCP + REST client, CLI, and offline ICP qualifier.** [dealframe/](dealframe/README.md) connects
to DealFrame's MCP server and REST API using a key file (`DEALFRAME_API_KEY_FILE`), keeps paid search tools in
preview/dry-run mode unless `--spend` and `--max-actions` are passed, hard-blocks outbound sends and deletes, and
filters recruiter/off-ICP noise offline with an explicit `"nothing_fits"` verdict. The
[icp-prospecting skill](skills/icp-prospecting/SKILL.md) holds the workflow around it. Zero dependencies; Node 20+.

```sh
node dealframe/dealframe.mjs icps validate dealframe/icp-template.json
node dealframe/dealframe.mjs qualify dealframe/icp-template.json --input candidates.json
node --test dealframe/test/dealframe.test.mjs
```

### Secret scan

**Fail if a key or token pattern is in a repo or its built client.** Zero dependencies. This is the working-tree
and bundle gate (including Census/BLS/FBI/EIA/BEA/AirNow/NASS/HUD/Dataverse keys anchored to their env-var names).
[oss-audit](https://github.com/mdostal/oss-audit) is the full-history GO/NO-GO audit and does not replace this.

```sh
node secret-scan/secret-scan.mjs --root . --build .next
node --test secret-scan/test/secret-scan.test.mjs
```

### Repo checks

**Shared gates that Cardea and Kuebiko call from their own `scripts/`.** Zero dependencies (bash, git, node).
`container-check` builds a repo's image, runs it locked down (read-only root, every capability dropped,
no-new-privileges, no published port, non-root uid), proves the health route, the data volume's owner and modes,
and that a planted secret is in no layer, history entry or config. `check-pr-body` fails unless a PR body names
a ticket and holds one current `pantheon-gate` block (`GATE-PASS base=<origin/dev> head=<HEAD>` and a
`| verify | pass |` row), per pantheon-v2 `docs/build-lane-pr-contract.md` section 8. Repos pin them as a git
dev dependency (`"dostal-tools": "github:mdostal/dostal-tools#<sha>"`); `DOSTAL_TOOLS_DIR` overrides the path.
`repo-checks/test/fake-engine` ships too: a docker stand-in (its `FAKE_*` variables break one property at a time,
`FAKE_EXEC_HOOK` answers a repo's own probe) so a repo can prove a broken image fails without an engine.

```sh
repo-checks/container-check --context . --name myapp --start node --start server.js \
  --health-path /health --port 8080 --secret-generate sk-myapp-check-
repo-checks/check-pr-body pr-body.md --base-branch dev --ticket-prefix PANT
node --test repo-checks/test/*.test.mjs
```

## Related tools

[**Ariadne**](https://github.com/mdostal/ariadne) maps every screen of a web app, measures how complex
each one is, and shows the way through it. It crawls a running app per role and viewport, scores each
screen and flow, charts the whole app as a graph, guides people and agents through flows, and checks that
a redesign loses no features. It lives in its own repository (MIT): see its
[site and docs](https://mdostal.github.io/ariadne/). Try it:

```sh
git clone https://github.com/mdostal/ariadne.git && cd ariadne
npm ci && npx playwright install chromium && npm run demo
```

## Development

```sh
python3 -m unittest discover -s tests -v   # demo mode, server routes, design tokens, site links, catalog
scripts/sync-tokens.py                     # write .pHive/brand/tokens.json into hub/ and docs/ CSS
python3 -m http.server 4173 --directory docs   # preview the site
```

The site's motion demo in `docs/motion-kit/` is a copy of `motion-kit/index.html`, `motion-kit.css` and `motion-kit.js`
(Pages serves only `docs/`); copy them again after changing the kit. A test fails if they drift.

Brand, tokens and logo notes are in `.pHive/brand/`.

## License

MIT. See [LICENSE](LICENSE).
