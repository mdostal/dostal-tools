#!/usr/bin/env bash
# Links dostal-tools into place on dragon. Safe to rerun. Needs sudo only for the camera-flip system pieces.
set -euo pipefail
R="$(cd "$(dirname "$0")" && pwd)"
ln -sfn "$R/bin/dostal-tools"            /pantheon/bin/dostal-tools
ln -sfn "$R/camera-flip/camera-flip"     /pantheon/bin/camera-flip
ln -sfn "$R/camera-flip/camera-flipd"    /pantheon/bin/camera-flipd
mkdir -p ~/.config/systemd/user/pipewire.service.wants ~/.local/share/applications ~/.local/share/plasma/plasmoids
ln -sfn "$R/hub/dostal-tools.service"        ~/.config/systemd/user/dostal-tools.service
ln -sfn "$R/hub/dostal-tools.desktop"        ~/.local/share/applications/dostal-tools.desktop
ln -sfn "$R/hub/speaker-eq.service"           ~/.config/systemd/user/speaker-eq.service
ln -sfn "$R/echo-cancel/echo-cancel.service" ~/.config/systemd/user/echo-cancel.service
ln -sfn "$R/echo-cancel/echo-cancel.service" ~/.config/systemd/user/pipewire.service.wants/echo-cancel.service
ln -sfn "$R/camera-flip/plasmoid/com.dragon.camera" ~/.local/share/plasma/plasmoids/com.dragon.camera
systemctl --user daemon-reload
if [ "${1:-}" = "--system" ]; then   # camera: system service, hide the raw BRIO, passwordless toggle
  sudo install -m 644 "$R/camera-flip/camera-flip.service"       /etc/systemd/system/camera-flip.service
  sudo install -m 644 "$R/camera-flip/72-brio-raw-hidden.rules"  /etc/udev/rules.d/72-brio-raw-hidden.rules
  sudo install -m 644 "$R/camera-flip/49-camera-flip.rules"      /etc/polkit-1/rules.d/49-camera-flip.rules
  sudo systemctl daemon-reload && sudo udevadm control --reload && sudo systemctl enable --now camera-flip.service
fi
echo "linked. Run: dostal-tools"
