#!/usr/bin/env python3
"""Turn a recording from the page into text on this machine. Nothing is uploaded.

    clips.py parts.json [parts2.json ...] --out DIR [--model FILE.gguf] [--no-text]

Each input is one saved `db_list` / `db_query` answer for `messages/<id>/parts` (any JSON or JSON-lines text that
holds the part documents). Writes DIR/<input name>.webm and .txt and prints the text.
Needs ffmpeg. Text needs the `transcribe-cpp` package and a GGUF speech model:
    uv run --with transcribe-cpp scripts/clips.py ...
The model is --model, or $SPEECH_MODEL.
"""
import argparse, array, base64, json, os, re, subprocess, sys
from pathlib import Path


def docs(text):
    """Find every part ({n, data}) however the answer is wrapped."""
    found = {}

    def walk(o):
        if isinstance(o, dict):
            if isinstance(o.get("data"), str) and isinstance(o.get("n"), (int, float)):
                found[int(o["n"])] = o["data"]
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)

    try:
        walk(json.loads(text))
    except ValueError:
        for line in text.splitlines():
            if line.lstrip()[:1] in ("{", "["):
                try:
                    walk(json.loads(line))
                except ValueError:
                    pass
    return found


def join(parts):
    """Return (bytes, missing part numbers). Part 0 holds the file header, so without it nothing can play."""
    if 0 not in parts:
        raise ValueError("part 0 is missing: list every page of the parts collection")
    missing = [n for n in range(max(parts) + 1) if n not in parts]
    return b"".join(base64.b64decode(parts[n]) for n in sorted(parts)), missing


def pcm(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         check=True, capture_output=True).stdout
    a = array.array("h")
    a.frombytes(raw[:len(raw) // 2 * 2])
    return array.array("f", (x / 32768 for x in a))


def transcribe(model, samples, seconds=60):
    """Text of the whole clip. Long clips are cut near the quietest moment, so no word is split."""
    import transcribe_cpp
    m = transcribe_cpp.Model(model, backend="cpu")
    s = m.session(n_threads=max(1, (os.cpu_count() or 4) // 2))
    out, i, rate = [], 0, 16000
    while i < len(samples):
        end = min(len(samples), i + seconds * rate)
        if end < len(samples):
            step = rate // 5
            end = min(range(end - 10 * rate, end, step), key=lambda k: sum(abs(x) for x in samples[k:k + step])) + step // 2
        out.append(s.run(samples[i:end]).text.strip())
        i = end
    return re.sub(r"\s+", " ", " ".join(out)).strip()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("files", nargs="+", type=Path)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--model", default=os.environ.get("SPEECH_MODEL"))
    p.add_argument("--no-text", action="store_true", help="only write the sound file")
    a = p.parse_args()
    if not a.no_text and not a.model:
        p.error("give --model or set SPEECH_MODEL (or use --no-text)")
    a.out.mkdir(parents=True, exist_ok=True)
    for f in a.files:
        try:
            sound, missing = join(docs(f.read_text()))
        except ValueError as e:
            sys.exit(f"{f}: {e}")
        clip = a.out / (f.stem + ".webm")
        clip.write_bytes(sound)
        if missing:
            print(f"{f}: parts {missing} are missing; those seconds are lost", file=sys.stderr)
        if a.no_text:
            print(clip)
            continue
        text = transcribe(a.model, pcm(clip))
        (a.out / (f.stem + ".txt")).write_text(text + "\n")
        print(f"[{f.stem}] {text}")


if __name__ == "__main__":
    main()
