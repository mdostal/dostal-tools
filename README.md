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

## What is in here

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

## Requirements

- Python 3 with numpy
- PipeWire with pipewire-pulse (`pactl`, `paplay`, `pw-record`) and alsa-utils (for the spoken test clips)
- ffmpeg and v4l2loopback (camera-flip only)
- Optional: EasyEffects, qpwgraph, pavucontrol, bluez, the `claude` CLI, KDE Plasma 6 for the widget

## Install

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

## Using the flipped camera

In each call app, pick the camera named "Flipped camera" (the label comes from
`/etc/modprobe.d/v4l2loopback.conf`). Apps cache their camera list, so one that was already running may
need a restart the first time. The real camera's light only comes on while an app is reading.

## Measurement caveat

The response curve is taken with whatever microphone is on the desk. It is good for finding a dead
channel, missing bass or a large peak. It is not a calibrated measurement.

## Related tools

[**Ariadne**](https://github.com/mdostal/ariadne) maps every screen of a web app, measures how complex
each one is, and shows the way through it. It crawls a running app per role and viewport, scores each
screen and flow, charts the whole app as a graph, and checks that a redesign loses no features. It lives
in its own repository (MIT): see its [site and docs](https://mdostal.github.io/ariadne/).

## Development

```sh
python3 -m unittest discover -s tests -v   # demo mode, server routes, design tokens
scripts/sync-tokens.py                     # write .pHive/brand/tokens.json into hub/ and docs/ CSS
python3 -m http.server 4173 --directory docs   # preview the site
```

Brand, tokens and logo notes are in `.pHive/brand/`.

## License

MIT. See [LICENSE](LICENSE).
