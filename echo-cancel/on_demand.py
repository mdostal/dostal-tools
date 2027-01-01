#!/usr/bin/env python3
"""Runs the PipeWire echo canceller and only connects it while something records from it.

A connected canceller runs whenever the speakers do. It then puts the speakers on the microphone's clock with
a small buffer, so music crackles on a busy machine. This keeps the cleaned microphone visible to apps all the
time, connects the real microphone and the speakers to it when an app starts recording, and disconnects them
shortly after the last app stops.

If this program ends, the canceller ends with it. The cleaned microphone then disappears, and apps get the
plain one instead of silence. systemd starts both again.

    on_demand.py <echo-cancel.conf>
"""
import json
import os
import re
import selectors
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

CAPTURE, REFERENCE, SOURCE = "echo-cancel-capture", "echo-cancel-reference", "echo-cancel-source"
HOLD = 3.0       # seconds to stay connected after the last app stops, so a quick mute or reconnect costs nothing
BLOCK = 960      # 20 ms at 48 kHz. Has to be longer than the sound buffer (see steady-buffer.conf), or the voice gets gaps
TRIES = 6        # stop when links are still missing after asking for them this many times in a row
BLIND = 2, 60    # stop after this many seconds without a view of the sound system: not connected, connected
POLL = 5.0       # look again this often, in case an event was missed
EVENTS = re.compile(r"on source-output|'(new|remove)' on (sink|source|card) |on server")


def prepare(text):
    """The user's config with automatic connecting turned off for the two inputs, and a block size if it has none."""
    text = re.sub(r"\bnode\.autoconnect\s*=\s*\"?\w+\"?", "", text)
    for name in (CAPTURE, REFERENCE):
        text, n = re.subn(rf'(node\.name\s*=\s*("?){name}\2)(?![\w-])', r"\1 node.autoconnect = false", text)
        if n != 1:
            raise ValueError(f"the config needs exactly one node named {name}")
    if "node.latency" not in text:
        text = re.sub(r"(library\.name\s*=\s*\S+)", rf"\1\n            node.latency = {BLOCK}/48000", text, count=1)
    return text


def microphone(text):
    m = re.search(r'target\.object\s*=\s*(?:"([^"]+)"|([^"\s}]+))', text)
    if not m:
        raise ValueError("the config names no microphone (target.object)")
    return m.group(1) or m.group(2)


class Graph:
    """What pw-dump reports, reduced to what is needed here."""

    def __init__(self, objects):
        self.nodes, self.ports, self.links, self.sink = {}, [], [], None
        for o in objects:
            info = o.get("info") or {}
            props = info.get("props") or {}
            kind = o.get("type", "").rsplit(":", 1)[-1]
            if kind == "Node":
                self.nodes[o["id"]] = props
            elif kind == "Port":
                self.ports.append({"id": o["id"], "node": props.get("node.id"), "out": info.get("direction") == "output",
                                   "channel": props.get("audio.channel"), "index": props.get("port.id", 0)})
            elif kind == "Link":
                self.links.append((info["output-node-id"], info["output-port-id"],
                                   info["input-node-id"], info["input-port-id"]))
            elif kind == "Metadata" and (o.get("props") or {}).get("metadata.name") == "default":
                for m in o.get("metadata") or []:
                    if m.get("key") == "default.audio.sink" and isinstance(m.get("value"), dict):
                        self.sink = m["value"].get("name")

    def node(self, name):
        return next((i for i, p in self.nodes.items() if p.get("node.name") == name), None)

    def ports_of(self, node, out):
        return sorted((p for p in self.ports if p["node"] == node and p["out"] == out), key=lambda p: p["index"])

    def microphone(self, wanted):
        """The wanted microphone, or the best other one when it is not there. Real ones go before virtual ones, and
        one that itself listens to the cleaned microphone is never used."""
        node = self.node(wanted)
        if node is not None and self.ports_of(node, True):
            return node
        fed = {b for a, _, b, _ in self.links if a == self.node(SOURCE)}
        groups = {self.nodes[i].get("node.link-group") for i in fed if i in self.nodes} - {None}
        others = [i for i, p in self.nodes.items() if str(p.get("media.class", "")).startswith("Audio/Source")
                  and p.get("node.name") != SOURCE and self.ports_of(i, True)
                  and i not in fed and p.get("node.link-group") not in groups]
        return max(others, key=lambda i: ("device.id" in self.nodes[i], int(self.nodes[i].get("priority.session") or 0)), default=None)

    def recording(self):
        """Is an app recording from the cleaned microphone? Level meters do not count."""
        source = self.node(SOURCE)
        return any(a == source and str(self.nodes.get(b, {}).get("stream.monitor")).lower() != "true"
                   for a, _, b, _ in self.links)


def pair(outs, ins):
    """Connect each input to the output with the same channel, or to a mono or the next best one."""
    by_channel = {p["channel"]: p["id"] for p in outs}
    return {(by_channel.get(p["channel"]) or by_channel.get("MONO") or outs[i % len(outs)]["id"], p["id"])
            for i, p in enumerate(ins)} if outs else set()


def plan(graph, mic, connect):
    """(links to add, links to remove) as (output port, input port) pairs."""
    want, have = set(), set()
    for stream, device in ((CAPTURE, graph.microphone(mic)), (REFERENCE, graph.node(graph.sink))):
        node = graph.node(stream)
        have |= {(op, ip) for _, op, b, ip in graph.links if b == node}
        if connect:
            want |= pair(graph.ports_of(device, True), graph.ports_of(node, False))
    return want - have, have - want


def dump():
    try:
        p = subprocess.run(["pw-dump", "--no-colors"], capture_output=True, text=True, timeout=5)
        return Graph(json.loads(p.stdout))
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


def apply(add, remove):
    jobs = [subprocess.Popen(["pw-link", *(["-d"] if gone else []), str(a), str(b)],
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            for gone, links in ((False, add), (True, remove)) for a, b in links]
    for j in jobs:
        try:
            j.wait(5)
        except subprocess.TimeoutExpired:
            j.kill()


def main(path):
    missing = [t for t in ("pipewire", "pw-dump", "pw-link", "pactl") if not shutil.which(t)]
    if missing:
        raise ValueError("not installed: " + ", ".join(missing))
    text = Path(path).read_text()
    mic = microphone(text)
    folder = tempfile.TemporaryDirectory(prefix="echo-cancel-", dir=os.environ.get("XDG_RUNTIME_DIR"))
    conf = Path(folder.name) / "echo-cancel.conf"
    conf.write_text(prepare(text))
    child = subprocess.Popen(["pipewire", "-c", str(conf)])
    listener, connected, idle_since, using, stopping = None, False, None, "", []
    asked, trouble, blind_since = set(), 0, None
    for s in (signal.SIGTERM, signal.SIGINT):
        signal.signal(s, lambda *_: stopping.append(1))
    waker = os.pipe2(os.O_NONBLOCK | os.O_CLOEXEC)
    signal.set_wakeup_fd(waker[1])
    sel = selectors.DefaultSelector()
    sel.register(waker[0], selectors.EVENT_READ)
    try:
        while not stopping:
            if child.poll() is not None:
                return child.returncode or 1
            if listener is None:
                listener = subprocess.Popen(["pactl", "subscribe"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                            env={**os.environ, "LC_ALL": "C"})
                os.set_blocking(listener.stdout.fileno(), False)
                sel.register(listener.stdout, selectors.EVENT_READ)
            graph, now, changed = dump(), time.monotonic(), False
            if not graph:
                blind_since = blind_since or now
            else:
                blind_since = None
                if graph.recording():
                    idle_since, use = None, True
                else:
                    idle_since = idle_since or now
                    use = connected and now - idle_since < HOLD
                add, remove = plan(graph, mic, use)
                trouble = trouble + 1 if add & asked else 0
                asked, changed = add, bool(add or remove)
                if changed:
                    apply(add, remove)
                source = graph.nodes.get(graph.microphone(mic), {}).get("node.name")
                if use and source != using:
                    print(f"listening to {source}" if source else "no microphone found", flush=True)
                    using = source
                if use != connected:
                    connected = use
                    print("connected: an app is using the microphone" if use else "disconnected: nothing is recording", flush=True)
            # Wait for something that can matter. Volume changes and new playback are skipped.
            # Look again soon after a change, to see that it worked. Give up when it keeps failing: without this
            # program apps get the plain microphone, with it they would record silence.
            if trouble >= TRIES or (blind_since and time.monotonic() - blind_since > BLIND[connected]):
                print("cannot connect the microphone, giving up", file=sys.stderr, flush=True)
                return 1
            until = time.monotonic() + (0.3 if changed or blind_since else 0.5 if connected and idle_since else POLL)
            while not stopping and (left := until - time.monotonic()) > 0:
                relevant = False
                for key, _ in sel.select(left):
                    data = os.read(key.fd, 65536)
                    if key.fd == waker[0]:
                        continue
                    if not data:                   # the sound server restarted
                        sel.unregister(listener.stdout)
                        listener.wait()
                        listener = None
                        time.sleep(1)
                        relevant = True
                        break
                    relevant = relevant or bool(EVENTS.search(data.decode(errors="replace")))
                if relevant or child.poll() is not None:
                    break
        return 0
    finally:
        for p in (listener, child):
            if p and p.poll() is None:
                p.terminate()
                try:
                    p.wait(3)
                except subprocess.TimeoutExpired:
                    p.kill()
        folder.cleanup()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    try:
        sys.exit(main(sys.argv[1]))
    except (OSError, ValueError) as e:
        print(f"echo-cancel: {e}", file=sys.stderr)
        sys.exit(78)
