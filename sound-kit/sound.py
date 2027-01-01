#!/usr/bin/env python3
"""Check and clean the sound of audio and video files.

  sound.py check  FILE_OR_FOLDER... [--json] [--strict]   find noise bursts, hard cuts, clipping and clicks
  sound.py clean  FILE -o OUT                             silence certificate noise, soften hard ends; picture untouched
  sound.py strip  IN.wav OUT.wav                          keep only the sound of a WAV file, bit for bit

Why: some speech services (Google Gemini) append a signed C2PA certificate after the sound of a WAV file. Code
that skips the first 44 bytes and plays the rest plays that certificate: about 0.16 s of full-volume noise.
In your own code import `pcm` from here (Python) or `soundOnly` from wav.mjs (Node) instead of cutting 44 bytes.

`strip` and `pcm` need nothing but Python. `check` and `clean` need ffmpeg and NumPy.
"""

import argparse
import base64
import json
import math
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

RATE = 24000  # the rate Gemini speech has; everything is analysed at it
MEDIA = {".wav", ".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".mp4", ".mov", ".mkv", ".webm"}
VIDEO = {".mp4", ".mov", ".mkv", ".webm"}

# Part of Google's public signing certificate, which is the same in every file, and where it sits in the block.
MARK_AT, BLOCK = 1121, 7716
MARK = base64.b64decode(
    "R29vZ2xlIEMyUEEgUm9vdCBDQSBHMzAeFw0yNTA1MDgyMjM2MjZaFw0zMDA1MDgyMjM2MjZaMFExCzAJBgNVBAYTAlVTMRMwEQYD"
    "VQQKDApHb29nbGUgTExDMS0wKwYDVQQDDCRHb29nbGUgQzJQQSBNZWRpYSBTZXJ2aWNlcyAxUCBJQ0EgRzMwdjAQBgcqhkjOPQIB"
    "BgUrgQQAIgNiAAS4I+VTFKKW2qcHaXHYRLsUr5NVlaYDFHPMONPMpny6airK8KpIs6RkGs6J5ouqun6ufO3QQANZYfdfrY2rMRdF"
    "7Bbqtv+VLtVeRUIzTaALRmAlbv48KxmAuhQFRD6eQ3mjggEIMIIBBDAXBgNVHSAEEDAOMAwGCisGAQQBg+heAQEwDgYDVR0PAQH/"
    "BAQDAgEGMB8GA1UdJQQYMBYGCCsGAQUFBwMEBgorBgEEAYPoXgIBMBIGA1UdEwEB/wQIMAYBAf8CAQAwZAYIKwYBBQUHAQEEWDBW"
    "MCwGCCsGAQUFBzAChiBodHRwOi8vcGtpLmdvb2cvYzJwYS9yb290LWczLmNydDAmBggrBgEFBQcwAYYaaHR0cDovL2MycGEtb2Nz"
    "cC5wa2kuZ29vZy8wHwYDVR0jBBgwFoAUnFzYiVND51rVgdsD3hl/BCoqLaowHQYDVR0OBBYEFNp74b20LIqF4BDWa5rHSvH63/Y3"
    "MAoGCCqGSM49BAMDA2cAMGQCMALG0QTc1bXdvA3W7/nV6uJw0XquQSFhURIM7ompvlxffsfCDRf1Lasf69dqgVkgewIwLTfAIoqi"
    "YMeCpXjtS3LIelmWjkhkAJbvZd1ziCKl1YwSaG8+Tzx2/Fti2f4tVw=="
)
MATCH = 0.6  # 1 is identical; speech and music stay under about 0.35


def chunks(data):
    """The parts of a WAV file as (name, start, size). A streamed file may give no length: it runs to the end."""
    if data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise ValueError("not a WAV file")
    at = 12
    while at + 8 <= len(data):
        name, size = data[at:at + 4], int.from_bytes(data[at + 4:at + 8], "little")
        start = at + 8
        if name == b"data" and size in (0, 0xFFFFFFFF):
            size = len(data) - start
        size = min(size, len(data) - start)
        yield name, start, size
        at = start + size + size % 2


def pcm(data):
    """Only the samples of a WAV file. Bytes that are not a WAV file are returned as they are (raw samples)."""
    if data[:4] != b"RIFF":
        return data
    for name, start, size in chunks(data):
        if name == b"data":
            return data[start:start + size]
    raise ValueError("this WAV file has no sound")


def strip(data):
    """The same WAV file with nothing but its format and its samples."""
    parts = {name: data[start:start + size] for name, start, size in chunks(data) if name in (b"fmt ", b"data")}
    if len(parts) != 2:
        raise ValueError("this WAV file has no sound")
    body = b"WAVE"
    for name in (b"fmt ", b"data"):
        part = parts[name]
        body += name + len(part).to_bytes(4, "little") + part + b"\0" * (len(part) % 2)
    return b"RIFF" + len(body).to_bytes(4, "little") + body


def has_sound(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                          "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    if out.returncode:
        raise ValueError(f"cannot read it: {out.stderr.strip()[:200]}")
    return bool(out.stdout.strip())


def load(path):
    import numpy as np
    out = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(path), "-vn", "-ac", "1", "-ar", str(RATE),
                          "-f", "f32le", "-"], capture_output=True)
    if out.returncode:
        raise ValueError(f"cannot read it: {out.stderr.decode(errors='replace').strip()[:200]}")
    return np.frombuffer(out.stdout, np.float32)


def noise(a):
    """Where certificate bytes are played as sound: (start, end) in seconds."""
    import numpy as np
    found = []
    for odd in (0, 1):  # the samples may begin on an even or an odd byte
        raw = MARK[odd:odd + (len(MARK) - odd) // 2 * 2]
        t = np.frombuffer(raw, "<i2").astype(np.float64) / 32768
        if len(a) < len(t):
            continue
        n = 1 << math.ceil(math.log2(len(a) + len(t)))
        c = np.fft.irfft(np.fft.rfft(a, n) * np.conj(np.fft.rfft(t, n)), n)[:len(a) - len(t) + 1]
        power = np.concatenate([[0.0], np.cumsum(a.astype(np.float64) ** 2)])
        size = np.sqrt(np.maximum(power[len(t):] - power[:-len(t)], 1e-3) * (t * t).sum())
        c = np.abs(c / size)
        while c.size and c.max() > MATCH:
            at = int(c.argmax())
            start = at - (MARK_AT + odd) / 2
            found.append((max(0.0, start / RATE), min(len(a), start + BLOCK / 2) / RATE))
            c[max(0, at - BLOCK // 2):at + BLOCK // 2] = 0
    return sorted(found)


def findings(path):
    """What is wrong with a file, worst first: dicts with level (error, warning, note), kind, at (seconds), text."""
    import numpy as np
    path, out = Path(path), []

    def add(level, kind, at, text):
        out.append({"level": level, "kind": kind, "at": round(float(at), 2), "text": text})

    if path.suffix.lower() == ".wav":
        with open(path, "rb") as f:
            extra = [n for n, _, _ in chunks(f.read()) if n == b"C2PA"]
        if extra:
            add("note", "certificate", 0, "carries a certificate after the sound; harmless unless code skips 44 bytes and plays the rest")
    if not has_sound(path):
        return out
    a = load(path)
    bad = noise(a)
    for start, end in bad:
        add("error", "certificate-noise", start, f"{end - start:.2f} s of a certificate played as noise")
    near = lambda t: any(s - 0.05 <= t <= e + 0.05 for s, e in bad)

    w = RATE // 200  # 5 ms
    n = len(a) // w
    if n < 12:
        return out
    peak = np.abs(a[:n * w]).reshape(n, w).max(1)
    if peak[0] > 0.05:
        add("warning", "hard-start", 0, "starts at full level: a click unless it is a loop")
    if peak[-1] > 0.05 and not near(len(a) / RATE):
        add("warning", "hard-end", len(a) / RATE, "ends at full level: a click unless it is a loop")
    for i in range(1, n - 4):
        if peak[i - 1] > 0.1 and peak[i + 1:i + 5].max() < 1e-3 and not near(i * w / RATE):
            if not (out and out[-1]["kind"] == "hard-cut" and i * w / RATE - out[-1]["at"] < 0.05):
                add("warning", "hard-cut", i * w / RATE, "drops from loud to nothing at once")
    for i in range(10, n - 36):
        p = peak[i]
        if p > 0.15 and peak[i - 9:i - 1].max() < p / 12 and peak[i + 12:i + 32].max() < p / 8 and not near(i * w / RATE):
            if not (out and out[-1]["kind"] == "click" and i * w / RATE - out[-1]["at"] < 0.05):
                add("note", "click", i * w / RATE, "a short sound alone in silence: a click, or meant")
    full = np.abs(a) >= 0.999
    runs = int((full[2:] & full[1:-1] & full[:-2]).sum())
    if runs > 10 and not bad:
        add("warning", "clipping", int(full.argmax()) / RATE, f"too loud: {runs} samples are cut off flat")
    order = {"error": 0, "warning": 1, "note": 2}
    return sorted(out, key=lambda f: (order[f["level"]], f["at"]))


def clean(path, target):
    """Writes a copy without certificate noise and with a soft end. The picture is copied, not encoded again."""
    path, target = Path(path), Path(target)
    if target.exists():
        raise ValueError(f"{target} exists already")
    if not has_sound(path):
        raise ValueError("it has no sound")
    a = load(path)
    fade, filters = 0.015, []
    for start, end in noise(a):
        # down before the noise, silent through it, up after it: speech on both sides stays
        filters.append("volume=eval=frame:volume='if(between(t,%.4f,%.4f),0,min(1,max((%.4f-t)/%g,(t-%.4f)/%g)))'"
                       % (start - 0.002, end + 0.002, start - 0.002, fade, end + 0.002, fade))
    if filters:
        filters.insert(0, "asetnsamples=n=64:p=0")  # the volume is set every 64 samples, so the fade is smooth
    if len(a) > RATE // 10 and abs(a[-RATE // 200:]).max() > 0.05:
        filters.append(f"afade=t=out:st={len(a) / RATE - fade - 0.006:.4f}:d={fade}")
    if not filters:
        return False
    codec = {".wav": ["-c:a", "pcm_s16le"], ".flac": [], ".mp3": ["-q:a", "2"], ".ogg": [], ".opus": [], ".webm": []}
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-n", "-i", str(path), "-map", "0", "-c:v", "copy", "-c:s", "copy",
                    "-af", ",".join(filters), *codec.get(target.suffix.lower(), ["-b:a", "160k"]), str(target)], check=True)
    return True


def media(paths):
    for p in map(Path, paths):
        if p.is_dir():
            skip = {"node_modules", ".git"}
            yield from sorted(f for f in p.rglob("*") if f.suffix.lower() in MEDIA and f.is_file() and not skip & set(f.parts))
        elif p.is_file():
            yield p
        else:
            raise ValueError(f"{p} does not exist")


def main(argv=None):
    parser = argparse.ArgumentParser(prog="sound", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    c = commands.add_parser("check", help="find what is wrong")
    c.add_argument("paths", nargs="+")
    c.add_argument("--json", action="store_true")
    c.add_argument("--strict", action="store_true", help="warnings fail as well")
    c.add_argument("--jobs", type=int, default=4, help="files checked at once (4)")
    c = commands.add_parser("clean", help="write a repaired copy")
    c.add_argument("path")
    c.add_argument("-o", "--out", required=True)
    c = commands.add_parser("strip", help="keep only the sound of a WAV file")
    c.add_argument("path")
    c.add_argument("out")
    args = parser.parse_args(argv)
    try:
        if args.command == "strip":
            if Path(args.out).exists():
                raise ValueError(f"{args.out} exists already")
            Path(args.out).write_bytes(strip(Path(args.path).read_bytes()))
            return 0
        if args.command == "clean":
            print(f"wrote {args.out}" if clean(args.path, args.out) else "nothing to repair, nothing written")
            return 0

        def look(f):
            try:
                return findings(f)
            except ValueError as error:
                return [{"level": "error", "kind": "unreadable", "at": 0, "text": str(error)}]

        files = list(media(args.paths))
        with ThreadPoolExecutor(args.jobs) as pool:
            report = dict(zip(map(str, files), pool.map(look, files)))
        fails = {"error", "warning"} if args.strict else {"error"}
        failed = any(x["level"] in fails for found in report.values() for x in found)
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            for f, found in report.items():
                for x in found:
                    print(f"{x['level']:7} {f} at {x['at']} s: {x['text']}")
            print(f"{len(report)} files, {sum(any(x['level'] == 'error' for x in v) for v in report.values())} with errors")
        return int(failed)
    except (ValueError, subprocess.CalledProcessError) as error:
        print(f"sound: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
