"""Setup assistant for the hub: measure the speakers through the microphone, judge the result, hand a
report to an LLM for a proposed fix, and keep speaker EQ profiles (a PipeWire filter-chain sink).

The microphone is whatever the echo canceller listens to (usually a webcam or desk mic), so the curve is a
rough guide: good for spotting a dead channel, missing bass or a harsh peak, not for precision tuning.
"""
import glob
import json
import math
import os
import re
import shutil
import signal
import subprocess
import tempfile
import time
import wave
from pathlib import Path

import numpy as np

SR = 48000
STATE = Path(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config")) / "dostal-tools"
EQ_DIR = STATE / "eq"
EQ_UNIT = "speaker-eq.service"
EQ_SINK = "speaker-eq"
BANDS = [25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
         2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000]
SWEEP = (20.0, 20000.0, 12.0)           # from Hz, to Hz, seconds
# Timeline of the test signal, in seconds from the start of the marker burst.
MARKER = 0.1                              # seconds of 1 kHz tone used to line the recording up
T_FLOOR = (0.35, 1.05)
T_LEFT, T_RIGHT, T_SWEEP = 1.1, 3.4, 5.7
GOALS = {
    "calls": "Video and voice calls on speakers: clear speech, no echo back to the other side, no boom.",
    "music": "Music listening at the desk: balanced and full, without harshness.",
    "games": "Games and films: impact and clear dialogue at moderate volume.",
}


def run(cmd, timeout=8, **kw):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, **kw)
        return p.returncode, p.stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return 1, ""


def db(x):
    return 20 * math.log10(max(float(x), 1e-3) / 32768)


def rms(a):
    return math.sqrt(float(np.mean(np.square(a.astype(np.float64))))) if len(a) else 0.0


# ---------------------------------------------------------------------------------- measurement

def test_signal():
    """Stereo int16 test signal: marker burst, silence, pink noise left, pink noise right, log sweep."""
    rng = np.random.default_rng(7)

    def silence(sec):
        return np.zeros((int(sec * SR), 2))

    def fade(x, ms=20):
        n = int(SR * ms / 1000)
        env = np.ones(len(x))
        env[:n] = np.linspace(0, 1, n)
        env[-n:] = np.linspace(1, 0, n)
        return x * env

    def pink(sec):
        n = int(sec * SR)
        spec = np.fft.rfft(rng.standard_normal(n))
        f = np.fft.rfftfreq(n, 1 / SR)
        f[0] = f[1]
        spec = spec / np.sqrt(f)
        spec[f < 40] = 0
        x = np.fft.irfft(spec, n)
        return fade(x / np.sqrt(np.mean(x ** 2)) * 0.18)

    def stereo(left=None, right=None):
        n = len(left if left is not None else right)
        z = np.zeros(n)
        return np.stack([left if left is not None else z, right if right is not None else z], axis=1)

    t = np.arange(int(MARKER * SR)) / SR
    burst = fade(0.5 * np.sin(2 * np.pi * 1000 * t), 3)
    f0, f1, dur = SWEEP
    t = np.arange(int(dur * SR)) / SR
    k = math.log(f1 / f0)
    sweep = fade(0.4 * np.sin(2 * np.pi * f0 * dur / k * (np.exp(t / dur * k) - 1)))
    noise = pink(2.0)
    parts = [silence(0.5), stereo(burst, burst), silence(1.0), stereo(left=noise), silence(0.3),
             stereo(right=noise), silence(0.3), stereo(sweep, sweep), silence(0.4)]
    return (np.concatenate(parts) * 32767).astype("<i2")


def measure(mic, tmp):
    """Play the test signal on the default output and record `mic`. Returns levels and a response curve."""
    os.makedirs(tmp, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=tmp) as d:
        sig = test_signal()
        with wave.open(f"{d}/play.wav", "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(sig.tobytes())
        rec = subprocess.Popen(["pw-record", "--target", mic, "--rate", str(SR), "--channels", "1",
                                "--format", "s16", f"{d}/rec.wav"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(0.8)
        subprocess.run(["paplay", f"{d}/play.wav"], timeout=60)
        time.sleep(0.5)
        rec.send_signal(signal.SIGINT)
        try:
            rec.wait(3)
        except subprocess.TimeoutExpired:
            rec.kill()
        raw = Path(f"{d}/rec.wav").read_bytes()
    i = raw.find(b"data")
    x = np.frombuffer(raw[i + 8:] if i >= 0 else raw[44:], dtype="<i2")
    x = x[: len(x) // 2 * 2]
    if len(x) < SR * 10:
        return {"error": "The recording came back too short. Is the microphone working?"}

    x = x.astype(np.float64)

    # Line up on the marker: where a 1 kHz detector, averaged over the marker's length, peaks in the
    # first 2.6 s (the marker plays at about 1.3 s; the next sound starts a second after it).
    head = x[: int(2.6 * SR)]
    n = int(MARKER * SR)
    tone = head * np.exp(-2j * np.pi * 1000 * np.arange(len(head)) / SR)
    csum = np.concatenate([[0], np.cumsum(tone)])
    det = np.abs(csum[n:] - csum[:-n])
    t0 = int(np.argmax(det))
    if t0 + int((T_SWEEP + SWEEP[2] + 0.2) * SR) > len(x):
        return {"error": "Could not line the recording up with the test signal. Pause other sound and try again."}

    def seg(a, b):
        return x[t0 + int(a * SR): t0 + int(b * SR)]

    def band_ms(part, lo, hi):
        """Mean-square level of `part` inside lo..hi Hz only, so out-of-band noise does not count."""
        spec = np.fft.rfft(part)
        f = np.fft.rfftfreq(len(part), 1 / SR)
        return float(np.sum(np.abs(spec[(f >= lo) & (f <= hi)]) ** 2) * 2 / len(part) ** 2)

    def level(ms):
        return 10 * math.log10(max(ms, 1e-6) / 32768 ** 2)

    quiet = seg(*T_FLOOR)
    floor = level(float(np.mean(quiet ** 2)))
    floor_mid = level(band_ms(quiet, 200, 4000))
    left = level(band_ms(seg(T_LEFT + 0.3, T_LEFT + 1.9), 200, 4000))
    right = level(band_ms(seg(T_RIGHT + 0.3, T_RIGHT + 1.9), 200, 4000))
    f0, f1, dur = SWEEP
    pad = 0.08                              # room for latency and reverb around each band's time slot
    bands = []
    for fc in BANDS:
        lo, hi = fc / 2 ** (1 / 6), fc * 2 ** (1 / 6)
        a = T_SWEEP + dur * math.log(lo / f0) / math.log(f1 / f0)
        b = T_SWEEP + dur * math.log(hi / f0) / math.log(f1 / f0)
        part = seg(a - pad, b + pad)
        scale = len(part) / ((b - a) * SR)      # the sweep is in this band for (b - a) seconds of the slot
        lvl = level(band_ms(part, lo * 0.97, hi * 1.03) * scale)
        noise = level(band_ms(quiet, lo * 0.97, hi * 1.03) * scale)
        bands.append({"hz": fc, "db": round(lvl, 1), "reliable": lvl > noise + 8})
    mids = sorted(b["db"] for b in bands if 250 <= b["hz"] <= 4000)
    ref = mids[len(mids) // 2]
    for b in bands:
        b["rel"] = round(b["db"] - ref, 1)
    return {"floor": round(floor, 1), "floor_mid": round(floor_mid, 1), "left": round(left, 1), "right": round(right, 1),
            "balance": round(left - right, 1), "level": round(ref, 1),
            "clipped": bool(np.max(np.abs(x)) >= 32700), "bands": bands, "mic": mic}


# ---------------------------------------------------------------------------------- judgement

def judge(st, m, echo):
    """Plain-language findings from the system state, the measurement and the echo test."""
    out = []

    def add(level, text):
        out.append({"level": level, "text": text})

    sink = next((s for s in st["sinks"] if s["default"]), None)
    if not sink:
        add("bad", "No default output is set.")
    elif sink["name"].startswith("bluez_"):
        add("warn", "Sound is going out over Bluetooth. It adds a shifting delay that makes echo cancelling unreliable. Use the wired input for calls.")
    if sink and sink["mute"]:
        add("bad", "The default output is muted.")
    jack = next((j for j in st["jacks"] if j["desc"] == "Line Out"), None)
    if sink and "analog" in sink["name"] and jack and not jack["plugged"]:
        add("bad", "The output is the line out, but nothing is plugged into that jack.")
    if st.get("priority", {}).get("state") == "lost":
        add("warn", st["priority"]["text"])
    if not st["echo"]["active"]:
        add("warn", "The echo canceller is off. On speakers, callers will hear themselves.")
    elif not st["echo"]["isDefault"]:
        add("warn", "The echo-cancelled microphone is running but is not the default microphone.")

    if m and not m.get("error"):
        if m["clipped"]:
            add("warn", "The microphone clipped during the test. Lower the speaker volume and run it again.")
        usable = sum(1 for b in m["bands"] if b["reliable"] and 100 <= b["hz"] <= 8000)
        total = sum(1 for b in m["bands"] if 100 <= b["hz"] <= 8000)
        if usable < total * 0.7:
            add("warn", f"Only {usable} of {total} bands between 100 Hz and 8 kHz rose clearly above the room noise. Turn the speakers up or pause other sound, then run it again.")
        if m["floor"] > -50:
            add("warn", f"The room or microphone is noisy ({m['floor']:.0f} dB with nothing playing).")
        quiet = m["floor_mid"] + 8
        if m["left"] < quiet and m["right"] < quiet:
            add("bad", "The microphone heard neither speaker. Check the output device and the cable.")
        elif m["left"] < quiet:
            add("bad", "The left speaker is silent. Check its cable and the link between the two speakers.")
        elif m["right"] < quiet:
            add("bad", "The right speaker is silent. Check its cable and the link between the two speakers.")
        elif abs(m["balance"]) > 4:
            side = "left" if m["balance"] > 0 else "right"
            add("info", f"The {side} speaker measures {abs(m['balance']):.0f} dB louder at the microphone. That is normal if the mic sits closer to it; otherwise check placement.")
        else:
            add("good", f"Both speakers play and are balanced within {abs(m['balance']):.0f} dB at the microphone.")
        good = [b for b in m["bands"] if b["reliable"]]
        low = next((b["hz"] for b in good if b["rel"] > -10), None)
        if low:
            add("info", f"Usable bass starts at about {low:g} Hz (the point where the response comes within 10 dB of the midrange).")
        peaks = [b for b in good if 200 <= b["hz"] <= 8000 and b["rel"] >= 6]
        dips = [b for b in good if 200 <= b["hz"] <= 8000 and b["rel"] <= -8]
        if peaks:
            add("warn", "Peaks: " + ", ".join(f"{b['hz']:g} Hz ({b['rel']:+.0f} dB)" for b in peaks) + ". These can sound boomy or harsh.")
        if dips:
            add("info", "Dips: " + ", ".join(f"{b['hz']:g} Hz ({b['rel']:+.0f} dB)" for b in dips) + ". Often the desk or wall reflecting; EQ rarely fixes a dip.")
        if not peaks and not dips:
            add("good", "No large peaks or dips between 200 Hz and 8 kHz.")

    if echo and not echo.get("error"):
        red = echo.get("reduction")
        if red is None:
            pass
        elif red >= 25:
            add("good", f"Echo cancelling removes {red:.0f} dB of speaker sound from the microphone.")
        elif red >= 10:
            add("warn", f"Echo cancelling only removes {red:.0f} dB. Lower the speaker volume or check the output is wired.")
        else:
            add("bad", f"Echo cancelling is not working ({red:.0f} dB removed).")
    return out


def report(st, m, echo, findings, goal):
    """Everything an LLM needs to advise, as plain text."""
    lines = ["# Desktop audio check", "", f"Goal: {GOALS.get(goal, GOALS['calls'])}", "",
             "## System", f"- PipeWire: {run(['pipewire', '--version'])[1].splitlines()[-1] if run(['pipewire', '--version'])[1] else '?'}"]
    for s in st["sinks"]:
        lines.append(f"- Output{' (default)' if s['default'] else ''}: {s['desc']} [{s['name']}] volume {s['volume']}%{' muted' if s['mute'] else ''}")
    for s in st["sources"]:
        lines.append(f"- Input{' (default)' if s['default'] else ''}: {s['desc']} [{s['name']}] volume {s['volume']}%")
    lines.append("- Jacks: " + ", ".join(f"{j['desc']} {'plugged' if j['plugged'] else 'empty'}" for j in st["jacks"]))
    bt = st.get("bluetooth") or []
    lines.append("- Bluetooth audio devices: " + (", ".join(f"{d['name']} ({'connected' if d['connected'] else 'paired, not connected'})" for d in bt) or "none"))
    lines.append(f"- Echo canceller (PipeWire webrtc, monitor mode): {'on' if st['echo']['active'] else 'off'}, default mic: {'yes' if st['echo']['isDefault'] else 'no'}")
    lines.append(f"- Speaker EQ profile active: {st['eq']['active'] or 'none'}")
    if m and not m.get("error"):
        lines += ["", "## Measurement", f"Microphone used: {m['mic']} (an ordinary desk or webcam microphone, not a calibrated measurement mic).",
                  f"- Room noise: {m['floor']} dBFS", f"- Pink noise, left only: {m['left']} dBFS; right only: {m['right']} dBFS",
                  f"- Sweep midrange level: {m['level']} dBFS; clipped: {'yes' if m['clipped'] else 'no'}", "",
                  "Third-octave response from a 20 Hz to 20 kHz sweep, dB relative to the 250 Hz to 4 kHz median (speaker + room + mic combined):"]
        lines += [f"  {b['hz']:>7g} Hz  {b['rel']:+6.1f}{'' if b['reliable'] else '   (at the noise floor, ignore)'}" for b in m["bands"]]
    if echo and not echo.get("error"):
        lines += ["", "## Echo test", f"- Plain mic picked up the speakers at {echo.get('raw')} dBFS; echo-cancelled mic at {echo.get('cancelled')} dBFS; reduction {echo.get('reduction')} dB."]
    lines += ["", "## Automatic findings"] + [f"- [{f['level']}] {f['text']}" for f in findings]
    return "\n".join(lines)


# ---------------------------------------------------------------------------------- LLM hand-off

PROMPT = """You are helping set up desktop audio on a Linux PC (PipeWire). Below is a report produced by a local \
test tool. Advise the owner and propose a speaker EQ.

Rules for the EQ:
- The curve comes from an uncalibrated microphone, so treat it as a rough guide. Correct broad trends only.
- Prefer cuts to boosts. No boost above +4 dB, no cut below -10 dB, at most 8 filters, Q between 0.4 and 4.
- Do not boost below the frequency where usable bass starts, and ignore bands marked as at the noise floor.
- Set preamp to minus the largest boost (0 if there are no boosts).
- If the measurement is unreliable or already fine, return an empty filter list and say so.

Reply with ONE JSON object and nothing else, in this shape:
{"summary": "two or three plain sentences on the state of the setup",
 "advice": ["short, concrete step", "..."],
 "eq": {"name": "short profile name", "preamp": 0.0,
        "filters": [{"type": "peaking" | "lowshelf" | "highshelf", "freq": 120, "gain": -3.0, "q": 1.0}]}}

REPORT
"""


def find_claude():
    cands = [os.environ.get("DOSTAL_TOOLS_CLAUDE"), shutil.which("claude")]
    cands += sorted(glob.glob(os.path.expanduser("~/.nvm/versions/node/*/bin/claude")), reverse=True)
    cands += [os.path.expanduser("~/.local/bin/claude"), os.path.expanduser("~/.claude/local/claude")]
    return next((c for c in cands if c and os.access(c, os.X_OK)), None)


def clean_eq(eq):
    """Clamp whatever came back to safe values; never trust the shape."""
    eq = eq if isinstance(eq, dict) else {}
    filters = []
    for f in (eq.get("filters") or [])[:8]:
        try:
            kind = str(f.get("type", "peaking")).lower()
            if kind not in ("peaking", "lowshelf", "highshelf"):
                continue
            filters.append({"type": kind, "freq": round(min(20000.0, max(20.0, float(f["freq"]))), 1),
                            "gain": round(min(4.0, max(-10.0, float(f["gain"]))), 1),
                            "q": round(min(4.0, max(0.4, float(f.get("q", 1.0)))), 2)})
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
    try:
        preamp = min(0.0, max(-12.0, float(eq.get("preamp", 0.0))))
    except (TypeError, ValueError):
        preamp = 0.0
    boost = max([f["gain"] for f in filters] + [0.0])
    name = re.sub(r"[^A-Za-z0-9 _-]", "", str(eq.get("name") or "Speakers"))[:40].strip() or "Speakers"
    return {"name": name, "preamp": round(min(preamp, -boost), 1), "filters": filters}


def ask(report_text, tmp):
    claude = find_claude()
    if not claude:
        return {"error": "The claude command was not found. Use Copy report and paste it into any assistant."}
    env = dict(os.environ, PATH=os.path.dirname(claude) + os.pathsep + os.environ.get("PATH", "/usr/bin"))
    os.makedirs(tmp, exist_ok=True)
    try:
        p = subprocess.run([claude, "-p", "--tools", "", "--no-session-persistence", "--output-format", "text"],
                           input=PROMPT + report_text, capture_output=True, text=True, timeout=300, cwd=tmp, env=env)
    except subprocess.TimeoutExpired:
        return {"error": "Claude took too long to answer."}
    except OSError as e:
        return {"error": f"Could not run claude: {e}"}
    text = p.stdout.strip()
    a, b = text.find("{"), text.rfind("}")
    try:
        data = json.loads(text[a:b + 1])
    except ValueError:
        return {"error": "Claude did not return a usable answer.", "raw": (text or p.stderr.strip())[:1500]}
    advice = [str(x)[:400] for x in (data.get("advice") or [])[:10] if isinstance(x, (str, int, float))]
    return {"summary": str(data.get("summary", ""))[:1200], "advice": advice, "eq": clean_eq(data.get("eq"))}


# ---------------------------------------------------------------------------------- EQ profiles

def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "speakers"


def eq_state():
    try:
        active = json.loads((EQ_DIR / "active.json").read_text())
    except (OSError, ValueError):
        active = {}
    running = run(["systemctl", "--user", "is-active", EQ_UNIT])[1] == "active"
    profiles = []
    for p in sorted(EQ_DIR.glob("*.json")):
        if p.name != "active.json":
            try:
                profiles.append(json.loads(p.read_text()))
            except (OSError, ValueError):
                pass
    return {"profiles": profiles, "active": active.get("name") if running else None, "sink": EQ_SINK,
            "hardware": active.get("hardware")}


def eq_conf(profile, hardware):
    labels = {"peaking": "bq_peaking", "lowshelf": "bq_lowshelf", "highshelf": "bq_highshelf"}
    # A high shelf at 0 Hz is a plain gain stage: that is the preamp.
    chain = [("bq_highshelf", 0.0, 1.0, profile["preamp"])] + [(labels[f["type"]], f["freq"], f["q"], f["gain"]) for f in profile["filters"]]
    nodes = "\n".join(f'                    {{ type = builtin name = b{i} label = {label} control = {{ "Freq" = {freq} "Q" = {q} "Gain" = {gain} }} }}'
                      for i, (label, freq, q, gain) in enumerate(chain))
    links = "\n".join(f'                    {{ output = "b{i}:Out" input = "b{i + 1}:In" }}' for i in range(len(chain) - 1))
    desc = "Speakers (EQ: " + profile["name"].replace('"', "") + ")"
    return f"""# Written by dostal-tools from the EQ profile "{profile['name']}". Do not edit; change the profile instead.
context.properties = {{ log.level = 2 }}
context.spa-libs = {{
    audio.convert.* = audioconvert/libspa-audioconvert
    support.*       = support/libspa-support
}}
context.modules = [
    {{ name = libpipewire-module-rt, flags = [ ifexists nofail ] }}
    {{ name = libpipewire-module-protocol-native }}
    {{ name = libpipewire-module-client-node }}
    {{ name = libpipewire-module-adapter }}
    {{ name = libpipewire-module-filter-chain
        args = {{
            node.description = "{desc}"
            media.name       = "{desc}"
            filter.graph = {{
                nodes = [
{nodes}
                ]
                links = [
{links}
                ]
            }}
            audio.channels = 2
            audio.position = [ FL FR ]
            capture.props  = {{ node.name = "{EQ_SINK}" media.class = Audio/Sink }}
            playback.props = {{ node.name = "{EQ_SINK}-out" node.passive = true target.object = "{hardware}" }}
        }}
    }}
]
"""


def default_sink():
    return run(["pactl", "get-default-sink"])[1]


def set_default_sink(name):
    ok = run(["pactl", "set-default-sink", name])[0] == 0
    for line in run(["pactl", "list", "sink-inputs", "short"])[1].splitlines():
        run(["pactl", "move-sink-input", line.split()[0], name])
    return ok


def eq_save(eq):
    profile = clean_eq(eq)
    EQ_DIR.mkdir(parents=True, exist_ok=True)
    (EQ_DIR / f"{slug(profile['name'])}.json").write_text(json.dumps(profile, indent=1) + "\n")
    return profile


def eq_apply(name):
    path = EQ_DIR / f"{slug(name)}.json"
    try:
        profile = clean_eq(json.loads(path.read_text()))
    except (OSError, ValueError):
        return {"ok": False, "error": "No such EQ profile."}
    hardware = default_sink()
    if hardware == EQ_SINK or not hardware:
        hardware = eq_state().get("hardware") or ""
    if not hardware:
        return {"ok": False, "error": "No hardware output to send the EQ to."}
    (EQ_DIR / "active.conf").write_text(eq_conf(profile, hardware))
    (EQ_DIR / "active.json").write_text(json.dumps({"name": profile["name"], "hardware": hardware}) + "\n")
    if run(["systemctl", "--user", "restart", EQ_UNIT], 15)[0] != 0:
        return {"ok": False, "error": "The EQ service did not start."}
    for _ in range(40):
        if EQ_SINK in run(["pactl", "list", "sinks", "short"])[1]:
            return {"ok": set_default_sink(EQ_SINK), "profile": profile}
        time.sleep(0.1)
    return {"ok": False, "error": "The EQ output did not appear."}


def eq_off():
    hardware = eq_state().get("hardware")
    if hardware and default_sink() == EQ_SINK:
        set_default_sink(hardware)
    return {"ok": run(["systemctl", "--user", "stop", EQ_UNIT], 15)[0] == 0}


def eq_export_easyeffects(name):
    """Write a saved EQ profile as an EasyEffects output preset, so it shows up in EasyEffects' preset list."""
    try:
        profile = clean_eq(json.loads((EQ_DIR / f"{slug(name)}.json").read_text()))
    except (OSError, ValueError):
        return {"ok": False, "error": "No such EQ profile."}
    kinds = {"peaking": "Bell", "lowshelf": "Lo-shelf", "highshelf": "Hi-shelf"}
    bands = {f"band{i}": {"frequency": f["freq"], "gain": f["gain"], "mode": "RLC (BT)", "mute": False, "q": f["q"],
                          "slope": "x1", "solo": False, "type": kinds[f["type"]], "width": 4.0}
             for i, f in enumerate(profile["filters"])}
    preset = {"output": {"blocklist": [], "plugins_order": ["equalizer#0"], "equalizer#0": {
        "balance": 0.0, "bypass": False, "input-gain": profile["preamp"], "output-gain": 0.0, "mode": "IIR",
        "num-bands": len(bands), "pitch-left": 0.0, "pitch-right": 0.0, "split-channels": False,
        "left": bands, "right": bands}}}
    out = Path(os.environ.get("XDG_DATA_HOME", os.path.expanduser("~/.local/share"))) / "easyeffects" / "output"
    try:
        out.mkdir(parents=True, exist_ok=True)
        path = out / f"{profile['name']}.json"
        path.write_text(json.dumps(preset, indent=4) + "\n")
    except OSError as e:
        return {"ok": False, "error": f"Could not write the preset: {e}"}
    return {"ok": True, "preset": profile["name"], "path": str(path)}
