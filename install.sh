#!/usr/bin/env bash
# Installs dostal-tools for the current user from wherever this checkout lives. Safe to rerun.
#
#   ./install.sh              user-level: hub page, echo-cancelled mic, speaker EQ service, Plasma widget
#   ./install.sh --system     also camera-flip: v4l2loopback config, system service, udev and polkit rules (sudo)
#   ./install.sh --uninstall  remove the user-level links and services
#
# Settings (environment variables):
#   BIN_DIR            where the dostal-tools and camera-flip commands are linked (default ~/.local/bin)
#   DOSTAL_MIC         PipeWire name of the microphone to echo-cancel (default: the current default mic)
#   DOSTAL_MIC_LABEL   name apps will show for the cleaned microphone (default "Microphone (echo cancelled)")
#   CAMERA_FLIP_SRC    --system: the real camera, a /dev/v4l/by-id/... path (default: the first one found)
#   CAMERA_FLIP_HIDE=0 --system: do not hide the real camera from desktop apps
set -euo pipefail
SUDO="${SUDO:-sudo}"      # override with e.g. SUDO="sudo -A" to use an askpass helper
R="$(cd "$(dirname "$0")" && pwd -P)"
BIN_DIR="${BIN_DIR:-$HOME/.local/bin}"
CONF="${XDG_CONFIG_HOME:-$HOME/.config}"; DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
UNITS="$CONF/systemd/user"; STATE="$CONF/dostal-tools"; GEN="$R/.generated"
WIDGET=io.github.mdostal.cameraflip
links=("$BIN_DIR/dostal-tools" "$BIN_DIR/camera-flip" "$UNITS/dostal-tools.service" "$UNITS/speaker-eq.service"
       "$UNITS/echo-cancel.service" "$UNITS/pipewire.service.wants/echo-cancel.service"
       "$DATA/applications/dostal-tools.desktop" "$DATA/plasma/plasmoids/$WIDGET")

if [ "${1:-}" = "--uninstall" ]; then
  systemctl --user disable --now echo-cancel.service 2>/dev/null || true
  systemctl --user stop dostal-tools.service speaker-eq.service 2>/dev/null || true
  rm -f "${links[@]}"; systemctl --user daemon-reload
  echo "Removed the user-level links. Settings in $STATE and anything installed with --system were left alone."
  exit 0
fi

# Check for everything the install uses before touching anything, and name each missing piece.
missing=""
need() { missing="$missing  - $1"$'\n'; }
have() { command -v "$1" >/dev/null 2>&1; }
have python3 || need "python3: install python3"
{ have python3 && python3 -c 'import numpy' 2>/dev/null; } ||
  need "numpy for Python 3: install python3-numpy (Debian, Ubuntu, Fedora) or python-numpy (Arch)"
have pipewire || need "PipeWire: install pipewire"
have pipewire-pulse || need "pipewire-pulse: install pipewire-pulse"
have pactl || need "pactl: install pulseaudio-utils (Debian, Ubuntu, Fedora) or libpulse (Arch)"
have paplay || need "paplay: install pulseaudio-utils (Debian, Ubuntu, Fedora) or libpulse (Arch)"
have pw-record || need "pw-record: install pipewire-bin (Debian, Ubuntu) or pipewire (Fedora, Arch)"
if ! have systemctl; then
  need "systemd: install systemd (the hub, speaker EQ and echo canceller run as systemd user services)"
elif ! systemctl --user show-environment >/dev/null 2>&1; then
  need "a systemd user session: run this from your desktop login, or enable one with: loginctl enable-linger ${USER:-\$USER}"
fi
if [ "${1:-}" = "--system" ]; then
  have ffmpeg || need "ffmpeg (camera-flip): install ffmpeg"
  have udevadm || need "udevadm (camera-flip): install udev (Debian, Ubuntu) or systemd-udev (Fedora)"
  [ -z "$SUDO" ] || have "${SUDO%% *}" || need "${SUDO%% *} (camera-flip root steps): install it, or set SUDO to another command"
fi
if [ -n "$missing" ]; then
  printf 'dostal-tools cannot install yet. Nothing was changed. Missing:\n%s' "$missing" >&2
  exit 1
fi

fill() { sed -e "s|@REPO@|$R|g" -e "s|@BIN@|$BIN_DIR|g" -e "s|@USER@|${USER:-$(id -un)}|g" -e "s|@CAMERA_FLIP@|$R/camera-flip/camera-flip|g" "$1"; }

mkdir -p "$BIN_DIR" "$UNITS/pipewire.service.wants" "$DATA/applications" "$DATA/plasma/plasmoids" "$STATE/eq" \
         "$GEN/plasmoid/$WIDGET/contents/ui"
fill "$R/hub/dostal-tools.service.in" > "$GEN/dostal-tools.service"
fill "$R/hub/dostal-tools.desktop.in" > "$GEN/dostal-tools.desktop"
cp "$R/camera-flip/plasmoid/$WIDGET/metadata.json" "$GEN/plasmoid/$WIDGET/metadata.json"
fill "$R/camera-flip/plasmoid/$WIDGET/contents/ui/main.qml.in" > "$GEN/plasmoid/$WIDGET/contents/ui/main.qml"

# Echo-cancelled microphone: written once, for the microphone in use now. Delete the file to pick again.
if [ ! -e "$STATE/echo-cancel.conf" ]; then
  mic="${DOSTAL_MIC:-$(pactl get-default-source 2>/dev/null || true)}"
  if [ -z "$mic" ] || [ "$mic" = echo-cancel-source ]; then
    mic="$(pactl list sources short 2>/dev/null | awk '$2 ~ /^alsa_input/ {print $2; exit}' || true)"
  fi
  if [ -n "$mic" ]; then
    sed -e "s|@MIC@|$mic|" -e "s|@MIC_LABEL@|${DOSTAL_MIC_LABEL:-Microphone (echo cancelled)}|" \
      "$R/echo-cancel/echo-cancel.conf.in" > "$STATE/echo-cancel.conf"
    echo "Echo canceller will clean up: $mic"
  else
    echo "No microphone found; skipped the echo canceller. Rerun with DOSTAL_MIC=<pipewire source name>." >&2
  fi
fi

ln -sfn "$R/bin/dostal-tools"                "$BIN_DIR/dostal-tools"
ln -sfn "$R/camera-flip/camera-flip"         "$BIN_DIR/camera-flip"
ln -sfn "$GEN/dostal-tools.service"          "$UNITS/dostal-tools.service"
ln -sfn "$R/hub/speaker-eq.service"          "$UNITS/speaker-eq.service"
ln -sfn "$GEN/dostal-tools.desktop"          "$DATA/applications/dostal-tools.desktop"
ln -sfn "$GEN/plasmoid/$WIDGET"              "$DATA/plasma/plasmoids/$WIDGET"
if [ -e "$STATE/echo-cancel.conf" ]; then
  ln -sfn "$R/echo-cancel/echo-cancel.service" "$UNITS/echo-cancel.service"
  ln -sfn "$R/echo-cancel/echo-cancel.service" "$UNITS/pipewire.service.wants/echo-cancel.service"
fi
systemctl --user daemon-reload
[ -e "$STATE/echo-cancel.conf" ] && systemctl --user restart echo-cancel.service || true
systemctl --user try-restart dostal-tools.service || true

if [ "${1:-}" = "--system" ]; then
  src="${CAMERA_FLIP_SRC:-}"
  [ -n "$src" ] || src="$(ls /dev/v4l/by-id/*-video-index0 2>/dev/null | head -1 || true)"
  [ -n "$src" ] || { echo "No camera found under /dev/v4l/by-id. Plug it in or set CAMERA_FLIP_SRC." >&2; exit 1; }
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  fill "$R/camera-flip/camera-flip.service.in" > "$tmp/camera-flip.service"
  fill "$R/camera-flip/polkit.rules.in" > "$tmp/49-camera-flip.rules"
  $SUDO install -m 644 "$tmp/camera-flip.service" /etc/systemd/system/camera-flip.service
  $SUDO install -m 644 "$tmp/49-camera-flip.rules" /etc/polkit-1/rules.d/49-camera-flip.rules
  [ -e /etc/camera-flip.conf ] || printf 'CAMERA_FLIP_SRC=%s\nCAMERA_FLIP_DEV=/dev/video10\n' "$src" | $SUDO tee /etc/camera-flip.conf >/dev/null
  if [ ! -e /etc/modprobe.d/v4l2loopback.conf ]; then
    $SUDO install -m 644 "$R/camera-flip/v4l2loopback.conf" /etc/modprobe.d/v4l2loopback.conf
    echo v4l2loopback | $SUDO tee /etc/modules-load.d/v4l2loopback.conf >/dev/null
    $SUDO modprobe v4l2loopback || echo "Could not load v4l2loopback: install it (v4l2loopback-dkms) and reboot." >&2
  fi
  if [ "${CAMERA_FLIP_HIDE:-1}" != 0 ]; then
    props="$(udevadm info -q property -n "$src")"
    vendor="$(sed -n 's/^ID_VENDOR_ID=//p' <<<"$props")"; product="$(sed -n 's/^ID_MODEL_ID=//p' <<<"$props")"
    if [ -n "$vendor" ] && [ -n "$product" ]; then
      sed -e "s|@VENDOR@|$vendor|" -e "s|@PRODUCT@|$product|" "$R/camera-flip/hide-raw-camera.rules.in" > "$tmp/72-camera-flip-hide-raw.rules"
      $SUDO install -m 644 "$tmp/72-camera-flip-hide-raw.rules" /etc/udev/rules.d/72-camera-flip-hide-raw.rules
      $SUDO udevadm control --reload
      for n in /sys/class/video4linux/video*; do    # drop the desktop ACL already on the raw camera's nodes
        if udevadm info -q property -p "$n" | grep -q "^ID_MODEL_ID=$product$"; then $SUDO setfacl -b "/dev/$(basename "$n")" 2>/dev/null || true; fi
      done
    else
      echo "Could not read the camera's USB ids; the real camera was not hidden." >&2
    fi
  fi
  $SUDO systemctl daemon-reload
  $SUDO systemctl enable camera-flip.service
  $SUDO systemctl restart camera-flip.service
  echo "camera-flip installed for $src. Add the 'Camera Flip' widget to a Plasma panel if you want a toggle."
fi
case ":$PATH:" in *":$BIN_DIR:"*) ;; *) echo "Note: $BIN_DIR is not on your PATH." ;; esac
echo "Done. Run: dostal-tools"
