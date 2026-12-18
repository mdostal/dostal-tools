"""Demo mode for the hub: `DOSTAL_TOOLS_DEMO=1 python3 hub/server.py`.

Serves the same page with made-up devices and canned measurements. Nothing here touches PipeWire,
Bluetooth, systemd or the camera, so it is safe for screenshots, UI tests and trying the page on a machine
that has no audio stack. State changes (defaults, volume, toggles, EQ) live in memory only.
"""
import copy
import time

import setup

_SINKS = [
    {"name": "demo_sink_desk", "desc": "Desk speakers (line out)", "volume": 55, "mute": False},
    {"name": "demo_sink_usb", "desc": "USB headset (example)", "volume": 70, "mute": False},
    {"name": "demo_sink_hdmi", "desc": "Monitor speakers (HDMI)", "volume": 40, "mute": False},
]
_SOURCES = [
    {"name": "demo_source_desk", "desc": "Desk microphone (USB)", "volume": 80, "mute": False},
    {"name": "echo-cancel-source", "desc": "Microphone (echo cancelled)", "volume": 100, "mute": False},
]
_TOOLS = [
    ("pavucontrol", "Volume Control", "pavucontrol", "Per-app volume, which device each app uses, and each sound card's profile.", True),
    ("easyeffects", "EasyEffects", "easyeffects", "System-wide equalizer and effects. EQ profiles from the setup assistant can be exported to it.", True),
    ("qpwgraph", "Patchbay", "qpwgraph", "Shows every audio and video stream and what it is wired to.", True),
    ("pwtop", "Live audio monitor", "pipewire", "Which streams are running, at what rate, and whether any are glitching.", True),
    ("alsamixer", "Sound card mixer", "alsa-utils", "Low-level levels on the sound card itself, for when something is muted below the desktop.", True),
    ("sound-settings", "Sound settings", "plasma-pa", "KDE Plasma's sound page.", False),
    ("bt-settings", "Bluetooth settings", "bluedevil", "Pair or forget Bluetooth devices (KDE Plasma).", False),
]
# Response of an imaginary pair of desk speakers: dB relative to the midrange, thin below 60 Hz, a bump at 160 Hz.
_CURVE = {25: -26, 31.5: -22, 40: -17, 50: -11, 63: -6, 80: -3, 100: -1, 125: 2, 160: 7, 200: 3, 250: 0.5, 315: 0, 400: 0,
          500: 0, 630: -0.5, 800: 0, 1000: 0.5, 1250: 0, 1600: 0.5, 2000: 1, 2500: 1.5, 3150: 2, 4000: 1, 5000: -1,
          6300: -2, 8000: -3.5, 10000: -5, 12500: -8, 16000: -14}
_ANSWER = {
    "summary": "Both speakers play and are well balanced. The bass is thin below 60 Hz and there is a boomy bump around 160 Hz, "
               "which is typical of small desk speakers near a wall. The echo canceller removes most of the speaker sound.",
    "advice": ["Pull the speakers about 10 cm away from the wall behind them to ease the 160 Hz bump.",
               "Keep the volume near 55% for calls so the microphone does not clip.",
               "Make the echo-cancelled microphone the default so call apps pick it up."],
    "eq": {"name": "Desk speakers example", "preamp": 0.0,
           "filters": [{"type": "peaking", "freq": 160, "gain": -4.0, "q": 1.2},
                       {"type": "highshelf", "freq": 8000, "gain": 1.5, "q": 0.7}]},
}


def _fresh():
    return {
        "sinks": copy.deepcopy(_SINKS), "sources": copy.deepcopy(_SOURCES), "default_sink": "demo_sink_desk",
        "default_source": "demo_source_desk", "camera_on": True, "echo_active": True,
        "eq": {"profiles": [], "active": None}, "last": {},
    }


S = _fresh()


def reset():
    S.clear()
    S.update(_fresh())


def status():
    cam = ({"installed": True, "state": "on", "label": "Cam on", "tip": "Pick \"Flipped camera\" in your call app.", "warning": ""}
           if S["camera_on"] else
           {"installed": True, "state": "off", "label": "Cam off", "tip": "The raw camera is visible to apps.", "warning": ""})
    return {
        "camera": cam,
        "echo": {"active": S["echo_active"], "source": "echo-cancel-source", "isDefault": S["default_source"] == "echo-cancel-source"},
        "sinks": [dict(s, default=s["name"] == S["default_sink"]) for s in S["sinks"]],
        "sources": [dict(s, default=s["name"] == S["default_source"]) for s in S["sources"]],
        "jacks": [{"desc": "Line Out", "plugged": True}, {"desc": "Headphones", "plugged": False}],
        "bluetooth": [],
        "eq": copy.deepcopy(S["eq"]),
        "tools": [{"id": i, "name": n, "what": w, "pkg": p, "installed": ok} for i, n, p, w, ok in _TOOLS],
    }


def _bands():
    bands = [{"hz": hz, "db": round(-30 + rel, 1), "rel": rel, "reliable": hz >= 40} for hz, rel in _CURVE.items()]
    return bands


def act(action, arg):
    if action == "camera-toggle":
        S["camera_on"] = not S["camera_on"]
        return {"ok": True}
    if action in ("echo-on", "echo-off"):
        S["echo_active"] = action == "echo-on"
        return {"ok": True}
    if action in ("default-sink", "default-source"):
        key = "sinks" if action == "default-sink" else "sources"
        if arg not in [d["name"] for d in S[key]]:
            return {"ok": False, "error": "unknown device"}
        S[action.replace("-", "_")] = arg
        return {"ok": True}
    if action == "volume":
        try:
            pct = max(0, min(100, int(arg)))
        except (TypeError, ValueError):
            return {"ok": False, "error": "bad volume"}
        next(s for s in S["sinks"] if s["name"] == S["default_sink"])["volume"] = pct
        return {"ok": True}
    if action in ("say", "launch"):
        return {"ok": True}
    if action == "echo-test":
        time.sleep(0.6)
        out = {"raw": -31.2}
        if S["echo_active"]:
            out.update(cancelled=-58.4, reduction=27.2)
        else:
            out["cancelled"] = None
        return out
    if action == "check":
        time.sleep(0.8)
        goal = arg if arg in setup.GOALS else "calls"
        st = status()
        m = {"floor": -66.0, "floor_mid": -68.0, "left": -31.0, "right": -32.5, "balance": 1.5, "level": -30.0,
             "clipped": False, "bands": _bands(), "mic": "demo_source_desk"}
        echo = {"raw": -31.2, "cancelled": -58.4, "reduction": 27.2} if S["echo_active"] else {"raw": -31.2, "cancelled": None}
        findings = setup.judge(st, m, echo)
        S["last"] = {"measure": m, "echo": echo, "findings": findings, "report": setup.report(st, m, echo, findings, goal)}
        return dict(S["last"])
    if action == "ask":
        if not S["last"].get("report"):
            return {"error": "Run the check first."}
        time.sleep(0.5)
        return copy.deepcopy(_ANSWER)
    if action == "eq-save-apply":
        profile = setup.clean_eq(arg)
        S["eq"]["profiles"] = [p for p in S["eq"]["profiles"] if p["name"] != profile["name"]] + [profile]
        S["eq"]["active"] = profile["name"]
        return {"ok": True, "profile": profile}
    if action == "eq-apply":
        if arg not in [p["name"] for p in S["eq"]["profiles"]]:
            return {"ok": False, "error": "No such EQ profile."}
        S["eq"]["active"] = arg
        return {"ok": True}
    if action == "eq-off":
        S["eq"]["active"] = None
        return {"ok": True}
    if action == "eq-export":
        if arg not in [p["name"] for p in S["eq"]["profiles"]]:
            return {"ok": False, "error": "No such EQ profile."}
        return {"ok": True, "preset": arg, "path": "(demo: nothing was written)"}
    return {"ok": False, "error": "unknown action"}
