#!/usr/bin/env python3
"""dostal-tools hub: a local page for testing and setting up camera, speakers and microphone.

Serves hub/index.html on 127.0.0.1 and exposes a small fixed set of actions (no arbitrary commands):
status of audio devices, the flipped camera and the echo-cancelled mic; switching defaults; test
sounds; an echo measurement; and launching installed open-source tools.

Only this machine can reach it, and every API call must carry the token handed to the page, so other
web pages cannot drive it.
"""
import array
import http.server
import json
import math
import os
import re
import secrets
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import demo
import setup

sys.path.append(str(Path(__file__).resolve().parent.parent / "echo-cancel"))
import priority  # noqa: E402

HOST = "127.0.0.1"
PORT = int(os.environ.get("DOSTAL_TOOLS_PORT", "47800"))
ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DEMO = os.environ.get("DOSTAL_TOOLS_DEMO") == "1"   # made-up devices; touches nothing on this machine
TOKEN = secrets.token_urlsafe(24)
TMP = os.path.join(tempfile.gettempdir(), "dostal-tools")

CAMERA_FLIP = str(REPO / "camera-flip" / "camera-flip")
EC_UNIT = "echo-cancel.service"
EC_SOURCE = "echo-cancel-source"
EC_CONF = setup.STATE / "echo-cancel.conf"
SOUNDS = Path("/usr/share/sounds/alsa")
# The page is one file with its own paths, so every screen has an address that can be opened or bookmarked.
PAGES = {"/", "/camera", "/speakers", "/microphone", "/echo", "/assistant", "/tools"}
ASSETS = {"/favicon.svg": ("image/svg+xml", "favicon.svg"), "/favicon-32.png": ("image/png", "favicon-32.png"),
          "/apple-touch-icon.png": ("image/png", "apple-touch-icon.png")}
LAST = {}      # result of the most recent full check
CLIPS = {"left": "Front_Left.wav", "right": "Front_Right.wav", "center": "Front_Center.wav", "noise": "Noise.wav"}

# Open-source tools the page can launch. `pkg` is the package that usually provides it. `term` tools run
# in whichever terminal emulator is installed.
TOOLS = [
    {"id": "pavucontrol", "name": "Volume Control", "pkg": "pavucontrol", "cmd": ["pavucontrol"],
     "what": "Per-app volume, which device each app uses, and each sound card's profile."},
    {"id": "easyeffects", "name": "EasyEffects", "pkg": "easyeffects", "cmd": ["easyeffects"],
     "what": "System-wide equalizer and effects. EQ profiles from the setup assistant can be exported to it."},
    {"id": "qpwgraph", "name": "Patchbay", "pkg": "qpwgraph", "cmd": ["qpwgraph"],
     "what": "Shows every audio and video stream and what it is wired to."},
    {"id": "pwtop", "name": "Live audio monitor", "pkg": "pipewire", "cmd": ["pw-top"], "term": True,
     "what": "Which streams are running, at what rate, and whether any are glitching."},
    {"id": "alsamixer", "name": "Sound card mixer", "pkg": "alsa-utils", "cmd": ["alsamixer"], "term": True,
     "what": "Low-level levels on the sound card itself, for when something is muted below the desktop."},
    {"id": "sound-settings", "name": "Sound settings", "pkg": "plasma-pa", "cmd": ["systemsettings", "kcm_pulseaudio"],
     "what": "KDE Plasma's sound page."},
    {"id": "bt-settings", "name": "Bluetooth settings", "pkg": "bluedevil", "cmd": ["systemsettings", "kcm_bluetooth"],
     "what": "Pair or forget Bluetooth devices (KDE Plasma)."},
]
TERMINALS = [["konsole", "-e"], ["gnome-terminal", "--"], ["kitty"], ["alacritty", "-e"], ["foot"], ["xterm", "-e"]]


def terminal():
    return next((t for t in TERMINALS if shutil.which(t[0])), None)


def run(cmd, timeout=8):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return 1, ""


def pactl_json(what):
    rc, out = run(["pactl", "-f", "json", "list", what])
    try:
        return json.loads(out) if rc == 0 else []
    except ValueError:
        return []


def volume_pct(node):
    vals = [int(v.get("value_percent", "0%").rstrip("%")) for v in (node.get("volume") or {}).values()]
    return round(sum(vals) / len(vals)) if vals else 0


def tool_installed(t):
    return bool(shutil.which(t["cmd"][0])) and (not t.get("term") or terminal() is not None)


def tool_command(t):
    return (terminal() + t["cmd"]) if t.get("term") else t["cmd"]


def bluetooth_audio():
    """Paired Bluetooth devices that can play audio."""
    out = []
    for line in run(["bluetoothctl", "devices", "Paired"])[1].splitlines():
        m = re.match(r"Device (\S+) (.*)", line)
        if not m:
            continue
        info = run(["bluetoothctl", "info", m.group(1)])[1]
        if "Audio Sink" in info:
            out.append({"mac": m.group(1), "name": m.group(2), "connected": "Connected: yes" in info})
    return out


def status():
    if DEMO:
        return demo.status()
    dsink = run(["pactl", "get-default-sink"])[1]
    dsrc = run(["pactl", "get-default-source"])[1]
    sinks = [{"name": s["name"], "desc": s.get("description", s["name"]), "default": s["name"] == dsink,
              "volume": volume_pct(s), "mute": bool(s.get("mute"))} for s in pactl_json("sinks")]
    sources = [{"name": s["name"], "desc": s.get("description", s["name"]), "default": s["name"] == dsrc,
                "volume": volume_pct(s), "mute": bool(s.get("mute"))}
               for s in pactl_json("sources") if not s["name"].endswith(".monitor")]
    jacks = []
    for card in pactl_json("cards"):
        ports = card.get("ports") or {}
        for port in (ports.values() if isinstance(ports, dict) else ports):
            if port.get("type") in ("Line", "Headphones", "Mic") and port.get("availability") != "availability unknown":
                jacks.append({"desc": port.get("description", port.get("name")),
                              "plugged": port.get("availability") == "available"})
    try:
        cam = json.loads(run([CAMERA_FLIP, "status", "--json"])[1])
    except ValueError:
        cam = {"installed": False, "state": "unknown", "label": "Cam ?", "tip": "", "warning": "camera-flip did not answer"}
    return {
        "camera": cam,
        "echo": {"active": run(["systemctl", "--user", "is-active", EC_UNIT])[1] == "active",
                 "source": EC_SOURCE, "isDefault": dsrc == EC_SOURCE},
        "priority": priority.check(priority.threads()),
        "sinks": sinks, "sources": sources, "jacks": jacks, "bluetooth": bluetooth_audio(), "eq": setup.eq_state(),
        "tools": [{"id": t["id"], "name": t["name"], "what": t["what"], "pkg": t["pkg"],
                   "installed": tool_installed(t)} for t in TOOLS],
    }


def raw_mic():
    """The real microphone the echo canceller listens to (from its config)."""
    try:
        m = re.search(r'target\.object\s*=\s*"([^"]+)"', EC_CONF.read_text())
        if m:
            return m.group(1)
    except OSError:
        pass
    for s in pactl_json("sources"):
        if s["name"].startswith("alsa_input.usb"):
            return s["name"]
    return None


def level_db(path, seconds):
    """RMS level of the last `seconds` of a 16-bit mono 48 kHz recording, in dB relative to full scale."""
    data = Path(path).read_bytes()
    i = data.find(b"data")
    pcm = data[i + 8:] if i >= 0 else data[44:]
    pcm = pcm[-(seconds * 48000 * 2):]
    pcm = pcm[: len(pcm) // 2 * 2]
    if not pcm:
        return None
    samples = array.array("h", pcm)
    rms = math.sqrt(sum(x * x for x in samples) / len(samples))
    return round(20 * math.log10(max(rms, 1e-3) / 32768), 1)


def echo_test():
    """Play clips through the speakers while recording the raw mic and the echo-cancelled mic."""
    mics = {"raw": raw_mic()}
    if run(["systemctl", "--user", "is-active", EC_UNIT])[1] == "active":
        mics["cancelled"] = EC_SOURCE
    if not mics["raw"]:
        return {"error": "No microphone found to record from."}
    os.makedirs(TMP, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TMP) as d:
        recs = {k: subprocess.Popen(["pw-record", "--target", name, "--rate", "48000", "--channels", "1",
                                     "--format", "s16", f"{d}/{k}.wav"],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                for k, name in mics.items()}
        time.sleep(1.0)
        for clip in ("left", "right", "noise", "left", "right"):   # the canceller adapts during the first clips
            subprocess.run(["paplay", str(SOUNDS / CLIPS[clip])], timeout=15)
        time.sleep(0.3)
        for p in recs.values():
            p.send_signal(signal.SIGINT)
        for p in recs.values():
            try:
                p.wait(3)
            except subprocess.TimeoutExpired:
                p.kill()
        out = {k: level_db(f"{d}/{k}.wav", 3) for k in mics}
    if "cancelled" in out and out["raw"] is not None and out["cancelled"] is not None:
        out["reduction"] = round(out["raw"] - out["cancelled"], 1)
    return out


def act(action, arg):
    if DEMO:
        return demo.act(action, arg)
    if action == "camera-toggle":
        return {"ok": run([CAMERA_FLIP, "toggle"], 15)[0] == 0}
    if action in ("echo-on", "echo-off"):
        verb = "start" if action == "echo-on" else "stop"
        return {"ok": run(["systemctl", "--user", verb, EC_UNIT], 15)[0] == 0}
    if action in ("default-sink", "default-source"):
        kind = "sinks" if action == "default-sink" else "sources"
        if arg not in [n["name"] for n in pactl_json(kind)]:
            return {"ok": False, "error": "unknown device"}
        ok = run(["pactl", "set-" + action, arg])[0] == 0
        if ok and kind == "sinks":      # move what is already playing, too
            for line in run(["pactl", "list", "sink-inputs", "short"])[1].splitlines():
                run(["pactl", "move-sink-input", line.split()[0], arg])
        return {"ok": ok}
    if action == "volume":
        try:
            pct = max(0, min(100, int(arg)))
        except (TypeError, ValueError):
            return {"ok": False, "error": "bad volume"}
        return {"ok": run(["pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{pct}%"])[0] == 0}
    if action == "say":
        if arg not in CLIPS:
            return {"ok": False, "error": "unknown clip"}
        # The clips are mono, so without a channel map both speakers say them.
        pin = {"left": ["--channel-map=front-left"], "right": ["--channel-map=front-right"]}.get(arg, [])
        subprocess.Popen(["paplay", *pin, str(SOUNDS / CLIPS[arg])], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return {"ok": True}
    if action in ("bt-connect", "bt-disconnect"):
        if arg not in [d["mac"] for d in bluetooth_audio()]:
            return {"ok": False, "error": "That is not a paired Bluetooth audio device."}
        return {"ok": run(["bluetoothctl", action[3:], arg], 20)[0] == 0}
    if action == "launch":
        tool = next((t for t in TOOLS if t["id"] == arg), None)
        if not tool or not tool_installed(tool):
            return {"ok": False, "error": "not installed"}
        subprocess.Popen(tool_command(tool), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        return {"ok": True}
    if action == "echo-test":
        return echo_test()
    if action == "check":            # measure, judge and build the report an LLM can read
        goal = arg if arg in setup.GOALS else "calls"
        mic = raw_mic()
        m = setup.measure(mic, TMP) if mic else {"error": "No microphone found to record from."}
        echo = echo_test()
        st = status()
        findings = setup.judge(st, m, echo)
        others = sorted({i.get("properties", {}).get("application.name") or "an app" for i in pactl_json("sink-inputs")
                         if not i.get("corked") and i.get("properties", {}).get("application.name") != "paplay"})
        if others:
            findings.insert(0, {"level": "warn", "text": "Other sound was playing during the test (" + ", ".join(others) + "). Pause it for a cleaner measurement."})
        LAST.update(measure=m, echo=echo, findings=findings, report=setup.report(st, m, echo, findings, goal))
        return dict(LAST)
    if action == "ask":
        if not LAST.get("report"):
            return {"error": "Run the check first."}
        return setup.ask(LAST["report"], TMP)
    if action == "eq-save-apply":
        profile = setup.eq_save(arg)
        return setup.eq_apply(profile["name"])
    if action == "eq-apply":
        return setup.eq_apply(str(arg))
    if action == "eq-off":
        return setup.eq_off()
    if action == "eq-export":
        return setup.eq_export_easyeffects(str(arg))
    return {"ok": False, "error": "unknown action"}


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "dostal-tools"

    def log_message(self, *args):
        pass

    def send_json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def local(self):
        """Refuse anything not addressed to this page by name (blocks DNS-rebinding pages)."""
        return self.headers.get("Host", "") in (f"{HOST}:{PORT}", f"localhost:{PORT}")

    def authed(self):
        return self.local() and secrets.compare_digest(self.headers.get("X-DT-Token", ""), TOKEN)

    def do_GET(self):
        if not self.local():
            return self.send_json({"error": "forbidden"}, 403)
        path = self.path.split("?")[0]
        if path in PAGES:
            if DEMO:
                demo.reset()      # every page load starts from the same made-up desk
            body = (ROOT / "index.html").read_text().replace("__TOKEN__", TOKEN).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        elif path in ASSETS:
            ctype, name = ASSETS[path]
            body = (ROOT / name).read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "max-age=3600")
            self.end_headers()
            self.wfile.write(body)
        elif path == "/api/status":
            if not self.authed():
                return self.send_json({"error": "forbidden"}, 403)
            self.send_json(status())
        else:
            self.send_json({"error": "not found"}, 404)

    def do_POST(self):
        if not self.authed():
            return self.send_json({"error": "forbidden"}, 403)
        if self.path != "/api/act":
            return self.send_json({"error": "not found"}, 404)
        try:
            req = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0)) or 0) or b"{}")
        except ValueError:
            return self.send_json({"error": "bad request"}, 400)
        self.send_json(act(req.get("action"), req.get("arg")))


if __name__ == "__main__":
    http.server.ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
