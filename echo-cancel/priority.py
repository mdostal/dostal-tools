#!/usr/bin/env python3
"""Checks that the sound system's audio threads run at realtime priority.

Without it they wait in line behind builds and other busy programs, and sound crackles. Exit code: 0 fine,
1 priority missing, 2 no sound system found.

    priority.py [--json]
"""
import json
import os
import sys
from pathlib import Path

NAMES = {"pipewire", "pipewire-pulse"}
# Only the desktop's own sound system. A private PipeWire, such as one for tests, does not matter.
SERVICES = {"pipewire.service", "pipewire-pulse.service", "echo-cancel.service", "speaker-eq.service"}
REALTIME = {os.SCHED_FIFO, os.SCHED_RR}
RESET_ON_FORK = 0x40000000


def threads(proc=Path("/proc"), uid=None):
    """The audio threads of this user's PipeWire, as {process, pid, tid, realtime, priority}."""
    uid = os.getuid() if uid is None else uid
    found = []
    for d in proc.iterdir():
        if not d.name.isdigit():
            continue
        try:
            name = (d / "comm").read_text().strip()
            if name not in NAMES or d.stat().st_uid != uid:
                continue
            if not SERVICES & set((d / "cgroup").read_text().strip().split("/")):
                continue
            for t in (d / "task").iterdir():
                if not (t / "comm").read_text().startswith("data-loop"):
                    continue
                # The name in field 2 may hold spaces, so count from behind it: fields 40 and 41.
                fields = (t / "stat").read_text().rpartition(")")[2].split()
                policy = int(fields[38]) & ~RESET_ON_FORK
                found.append({"process": name, "pid": int(d.name), "tid": int(t.name),
                              "realtime": policy in REALTIME, "priority": int(fields[37])})
        except (OSError, ValueError, IndexError):
            continue        # the program ended while it was being read
    return found


def check(found):
    if not found:
        return {"state": "unknown", "text": "No PipeWire audio thread was found."}
    slow = sorted({f"{t['process']} ({t['pid']})" for t in found if not t["realtime"]})
    if slow:
        return {"state": "lost", "text": "Sound has lost its priority, so it can crackle when the computer is busy: "
                + ", ".join(slow) + ". Outside a call, run: systemctl --user restart pipewire pipewire-pulse. "
                "If it comes back after a login, run ./install.sh --audio-priority once."}
    return {"state": "ok", "text": "Sound goes ahead of other programs."}


if __name__ == "__main__":
    result = check(threads())
    print(json.dumps(result) if "--json" in sys.argv[1:] else result["text"])
    sys.exit({"ok": 0, "lost": 1}.get(result["state"], 2))
