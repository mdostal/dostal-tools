# dostal-tools

Desktop audio and video tools for a Linux PC running PipeWire and KDE Plasma 6. They were written for one
machine, so some paths and device names are specific to it (see "Adapting it" below).

## What is in here

**hub/** is a local web page for checking a setup before a call and for tuning it.

- Camera: live preview as callers see it, with resolution and frame rate.
- Speakers: output picker, volume, spoken left/right, tones, a 20 Hz to 20 kHz sweep, bass steps, pink
  noise and a phase check.
- Microphone: default-mic picker, level meter, record and play back.
- Echo: plays test sound and measures how much of it the plain and the echo-cancelled mic pick up.
- Setup assistant: measures room noise, each speaker and a third-octave response through the
  microphone, lists findings in plain language, and can send the report to the `claude` CLI for advice
  and a proposed speaker EQ. EQ profiles run as a PipeWire filter-chain sink and can be exported as
  EasyEffects presets.
- Tools: buttons that open pavucontrol, EasyEffects, qpwgraph, pw-top, alsamixer and the Plasma sound
  and Bluetooth settings.

The page is served on `127.0.0.1:47800` only. Every API call needs a token the server hands to the page,
and the server runs a fixed list of actions, never arbitrary commands.

**camera-flip/** gives a webcam that is mounted upside down a right-way-up virtual camera
(v4l2loopback). A small daemon stays attached to the loopback device so every app always sees the
flipped camera, and it only opens the real camera while an app is reading. It includes the systemd unit,
a udev rule that hides the raw camera from desktop apps, a polkit rule for a passwordless toggle, and a
Plasma panel widget.

**echo-cancel/** is a PipeWire echo-cancelled microphone (WebRTC) run as a user service, for calls on
speakers.

## Requirements

Python 3 with numpy, PipeWire with pipewire-pulse (`pactl`, `paplay`, `pw-record`), ffmpeg, and
v4l2loopback for the camera part. Optional: EasyEffects, qpwgraph, pavucontrol, the `claude` CLI.

## Install

```sh
./install.sh            # user-level links and services
./install.sh --system   # also the camera service, udev and polkit rules (uses sudo)
dostal-tools            # open the page
```

## Adapting it

- Paths assume the checkout lives at `/pantheon/code/dostal-tools` and that `/pantheon/bin` is on `PATH`.
  They appear in `install.sh`, the `.service` files and the Plasma widget.
- `camera-flip/camera-flipd` and the udev rule name one Logitech BRIO (USB id `046d:085e`). Change
  `CAMERA_FLIP_SRC` and the rule for another camera.
- `echo-cancel/echo-cancel.conf` names the microphone to clean up in `target.object`.
- The polkit rule and the camera unit name the user account.

## Measurement caveat

The response curve is taken with whatever microphone is on the desk. It is good for finding a dead
channel, missing bass or a large peak. It is not a calibrated measurement.

## License

MIT
