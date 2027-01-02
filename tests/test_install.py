"""Tests for install.sh's pre-install check, against fake tools in a scratch home (nothing real is touched).

    python3 -m unittest discover -s tests -v
"""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# What any system has; the installer's own dependencies are added per test as stubs.
BASE_TOOLS = ("bash", "env", "dirname", "sed", "mkdir", "ln", "cp", "awk", "cat", "id", "ls", "head", "mktemp", "rm")
STUBS = {
    "python3": "exit 0",
    "pipewire": "exit 0",
    "pipewire-pulse": "exit 0",
    "paplay": "exit 0",
    "pw-record": "exit 0",
    "systemctl": "exit 0",
    "pactl": '[ "$1" = get-default-source ] && echo alsa_input.fake-mic; exit 0',
}
# The part of the checkout the installer reads.
TREE = ("install.sh", "bin/dostal-tools", "hub/dostal-tools.service.in", "hub/dostal-tools.desktop.in",
        "hub/speaker-eq.service", "camera-flip", "echo-cancel")


class Install(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp)
        self.repo, self.home, self.bin = self.tmp / "repo", self.tmp / "home", self.tmp / "bin"
        for d in (self.repo, self.home, self.bin):
            d.mkdir()
        for rel in TREE:
            src, dst = ROOT / rel, self.repo / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            (shutil.copytree if src.is_dir() else shutil.copy2)(src, dst)
        for tool in BASE_TOOLS:
            (self.bin / tool).symlink_to(shutil.which(tool))

    def stub(self, **overrides):
        for name, body in {**STUBS, **overrides}.items():
            if body is None:
                continue
            path = self.bin / name
            path.write_text(f"#!/bin/sh\n{body}\n")
            path.chmod(0o755)

    def snapshot(self):
        return sorted(str(p.relative_to(self.tmp)) for d in (self.repo, self.home) for p in d.rglob("*"))

    def install(self, *args):
        env = {"PATH": str(self.bin), "HOME": str(self.home), "USER": "tester"}
        return subprocess.run(["bash", str(self.repo / "install.sh"), *args], env=env,
                              capture_output=True, text=True, timeout=30)

    def assert_refused(self, result, before, expected):
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("Nothing was changed", result.stderr)
        for name in expected:
            self.assertIn(f"  - {name}", result.stderr)
        self.assertEqual(self.snapshot(), before, "the installer changed files before refusing")

    def test_bare_system_lists_every_missing_tool(self):
        before = self.snapshot()
        result = self.install()
        self.assert_refused(result, before, ["python3", "numpy", "PipeWire", "pipewire-pulse", "pactl", "paplay",
                                             "pw-record", "systemd"])

    def test_missing_pactl_is_named_and_nothing_else(self):
        self.stub(pactl=None)
        before = self.snapshot()
        result = self.install()
        self.assert_refused(result, before, ["pactl"])
        self.assertEqual(result.stderr.count("  - "), 1, result.stderr)

    def test_missing_numpy_and_user_session(self):
        self.stub(python3='[ "$1" = -c ] && exit 1; exit 0', systemctl="exit 1")
        before = self.snapshot()
        result = self.install()
        self.assert_refused(result, before, ["numpy", "a systemd user session"])
        self.assertEqual(result.stderr.count("  - "), 2, result.stderr)

    def test_system_needs_camera_tools(self):
        self.stub()
        before = self.snapshot()
        result = self.install("--system")
        self.assert_refused(result, before, ["ffmpeg", "udevadm", "sudo"])

    def test_all_present_installs(self):
        self.stub()
        result = self.install()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue((self.home / ".local/bin/dostal-tools").is_symlink())
        self.assertTrue((self.home / ".config/systemd/user/echo-cancel.service").is_symlink())
        self.assertIn("alsa_input.fake-mic", (self.home / ".config/dostal-tools/echo-cancel.conf").read_text())

    def test_failing_pactl_does_not_stop_the_install(self):
        self.stub(pactl="exit 1")
        result = self.install()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("No microphone found", result.stderr)
        self.assertTrue((self.home / ".local/bin/dostal-tools").is_symlink())


if __name__ == "__main__":
    unittest.main()
