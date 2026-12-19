# dostal-tools

**Check your camera, speakers and microphone before the call.** A local page for Linux desktops on
PipeWire that tests what callers see and hear, plus a corrected virtual camera for an upside-down webcam
and an echo-cancelled microphone for calls on speakers. MIT licensed, nothing leaves your machine unless you
ask.

![The overview: a verdict, and cards for camera, speakers, microphone and echo](docs/img/hub-overview.png)

[Site and quickstart](https://mdostal.github.io/dostal-tools/) · [tools.mdostal.com](https://tools.mdostal.com) ·
[Install](#install)

Try it first, on any machine, with made-up devices (nothing on your computer is touched):

```sh
DOSTAL_TOOLS_DEMO=1 python3 hub/server.py     # then open http://127.0.0.1:47800
```

Beyond the AV suite, the repository is a small catalog of game art utilities, a web UI analyzer and reusable agent skillsets.
Browse the [public catalog](REGISTRY.yaml) from a checkout with Python 3:

```sh
bin/dostal-tools list
bin/dostal-tools find sprite
bin/dostal-tools art --help
```

## Desktop AV suite

Check a Linux PipeWire setup before a call, fix an upside-down webcam, cancel speaker echo, and
measure and equalize desk speakers.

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

## Art pipeline

The [art tools](art-pipeline/) work on local files and require Python 3.10 or newer with Pillow
and NumPy. Install the packages in your Python environment with `python3 -m pip install Pillow numpy`.
You can run the tools via `bin/dostal-tools art` or call the Python scripts directly.

### Clean and check sprites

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

### Slice character sheets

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

### Review candidates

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

## Motion kit

**motion-kit/** has ten named UI transitions as small, dependency-free functions: dark-mode wipe,
number odometer, text decode, drag lift, avatar fan-out, toast stack, swipe actions, checkmark draw,
carousel depth and delete collapse. Each one has a still end state under reduced motion, keeps its
layout, stays readable for screen readers and has a keyboard path.

```sh
cd motion-kit && npm install && npm run demo   # the demo page on 127.0.0.1:4180
npm test                                        # drives the demo in Chromium
```

```js
import { themeWipe, odometer, textDecode } from './motion-kit/motion-kit.js';
button.addEventListener('click', (e) => themeWipe(() => root.classList.toggle('dark'), { from: e }));
```

When to use which effect, and the scroll and 3D effects not built yet, are in the
[motion-vocabulary skill](skills/motion-vocabulary/SKILL.md).

## Agent skillsets

Reusable skills for Claude Code and other agents live in [skills/](skills/README.md), which also has the
authoring guide: directory layout and how to register a skill in [REGISTRY.yaml](REGISTRY.yaml). Use
`dostal-tools list` and `dostal-tools find <query>` to discover registered tools and skills.

- Design, judge, iterate and ship product work: [design-lab](skills/design-lab/SKILL.md) (image-model art
  with character references), [judge-panel](skills/judge-panel/SKILL.md) (a 100-trial judge panel),
  [review-page](skills/review-page/SKILL.md) (tap-to-pick review pages),
  [design-iteration](skills/design-iteration/SKILL.md) (second passes),
  [print-ready](skills/print-ready/SKILL.md) (print files) and [ship-it](skills/ship-it/SKILL.md)
  (a shipping checklist).
- [motion-vocabulary](skills/motion-vocabulary/SKILL.md): named UI transitions, with a reference
  implementation in the [motion kit](#motion-kit).
- [ariadne-ui-overhaul](skills/ariadne-ui-overhaul/SKILL.md): three measured Ariadne passes with a
  30-persona panel; its [kit](skills/ariadne-ui-overhaul/kit/README.md) runs the measured passes.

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
python3 -m unittest discover -s tests -v   # demo mode, server routes, design tokens
scripts/sync-tokens.py                     # write .pHive/brand/tokens.json into hub/ and docs/ CSS
python3 -m http.server 4173 --directory docs   # preview the site
```

Brand, tokens and logo notes are in `.pHive/brand/`.

## License

MIT. See [LICENSE](LICENSE).
