"""Tests for the hub in demo mode (made-up devices, nothing on this machine is touched).

    python3 -m unittest discover -s tests -v
"""
import http.client
import json
import os
import re
import socket
import subprocess
import sys
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "hub"))

with socket.socket() as s:
    s.bind(("127.0.0.1", 0))
    PORT = s.getsockname()[1]
os.environ["DOSTAL_TOOLS_DEMO"] = "1"
os.environ["DOSTAL_TOOLS_PORT"] = str(PORT)

import demo  # noqa: E402
import server  # noqa: E402


class Demo(unittest.TestCase):
    def setUp(self):
        demo.reset()

    def test_status_shape(self):
        st = demo.status()
        for key in ("camera", "echo", "sinks", "sources", "jacks", "bluetooth", "eq", "tools", "priority"):
            self.assertIn(key, st)
        self.assertEqual(sum(1 for s in st["sinks"] if s["default"]), 1)
        self.assertEqual(sum(1 for s in st["sources"] if s["default"]), 1)

    def test_defaults_and_toggles_stick(self):
        self.assertFalse(demo.status()["echo"]["isDefault"])
        demo.act("default-source", "echo-cancel-source")
        self.assertTrue(demo.status()["echo"]["isDefault"])
        demo.act("echo-off", None)
        self.assertFalse(demo.status()["echo"]["active"])
        demo.act("camera-toggle", None)
        self.assertEqual(demo.status()["camera"]["state"], "off")
        self.assertFalse(demo.act("default-sink", "not-a-device")["ok"])

    def test_lost_sound_priority_is_a_finding(self):
        st = demo.status()
        self.assertFalse(any("priority" in f["text"] for f in server.setup.judge(st, None, None)))
        st["priority"] = server.priority.check([{"process": "pipewire", "pid": 1, "realtime": False}])
        self.assertTrue(any(f["level"] == "warn" and "priority" in f["text"] for f in server.setup.judge(st, None, None)))

    def test_volume_is_clamped(self):
        demo.act("volume", 250)
        self.assertEqual(next(s for s in demo.status()["sinks"] if s["default"])["volume"], 100)
        self.assertFalse(demo.act("volume", "loud")["ok"])

    def test_check_then_ask_then_eq(self):
        check = demo.act("check", "calls")
        self.assertTrue(check["measure"]["bands"])
        self.assertTrue(any(f["level"] == "good" for f in check["findings"]))
        self.assertIn("Desktop audio check", check["report"])
        eq = demo.act("ask", None)["eq"]
        self.assertTrue(demo.act("eq-save-apply", eq)["ok"])
        st = demo.status()["eq"]
        self.assertEqual(st["active"], eq["name"])
        demo.act("eq-off", None)
        self.assertIsNone(demo.status()["eq"]["active"])

    def test_echo_test_reports_reduction_only_when_on(self):
        self.assertGreaterEqual(demo.act("echo-test", None)["reduction"], 25)
        demo.act("echo-off", None)
        self.assertNotIn("reduction", demo.act("echo-test", None))


class Server(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = server.http.server.ThreadingHTTPServer((server.HOST, server.PORT), server.Handler)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def get(self, path, headers=None, host=None):
        c = http.client.HTTPConnection(server.HOST, server.PORT)
        c.putrequest("GET", path, skip_host=True)
        c.putheader("Host", host or f"127.0.0.1:{server.PORT}")
        for k, v in (headers or {}).items():
            c.putheader(k, v)
        c.endheaders()
        r = c.getresponse()
        return r.status, r.getheader("Content-Type"), r.read()

    def token(self):
        return re.search(r'const TOKEN = "([^"]+)"', self.get("/")[2].decode()).group(1)

    def test_every_view_serves_the_page_with_a_token(self):
        for path in sorted(server.PAGES):
            status, ctype, body = self.get(path)
            self.assertEqual(status, 200, path)
            self.assertTrue(ctype.startswith("text/html"), path)
            self.assertNotIn(b"__TOKEN__", body)

    def test_nav_links_match_the_served_paths(self):
        html = (ROOT / "hub" / "index.html").read_text()
        nav = set(re.findall(r'<li><a href="(/[a-z]*)" data-link>', html))
        self.assertEqual(nav, server.PAGES)
        views = set(re.findall(r'data-view="(\w+)"', html))
        self.assertEqual(views, {"overview", "camera", "speakers", "microphone", "echo", "assistant", "tools"})

    def test_foreign_host_is_refused(self):
        self.assertEqual(self.get("/", host="evil.example")[0], 403)

    def test_api_needs_the_token(self):
        self.assertEqual(self.get("/api/status")[0], 403)
        status, _, body = self.get("/api/status", {"X-DT-Token": self.token()})
        self.assertEqual(status, 200)
        self.assertIn("camera", json.loads(body))

    def test_unknown_path_and_assets(self):
        self.assertEqual(self.get("/nope")[0], 404)
        status, ctype, body = self.get("/favicon.svg")
        self.assertEqual((status, ctype), (200, "image/svg+xml"))
        self.assertIn(b"<svg", body)

    def test_act_over_http(self):
        c = http.client.HTTPConnection(server.HOST, server.PORT)
        c.request("POST", "/api/act", json.dumps({"action": "echo-test"}),
                  {"X-DT-Token": self.token(), "Content-Type": "application/json"})
        r = c.getresponse()
        self.assertEqual(r.status, 200)
        self.assertIn("raw", json.loads(r.read()))


class Tokens(unittest.TestCase):
    def test_css_matches_tokens_json(self):
        p = subprocess.run([sys.executable, str(ROOT / "scripts" / "sync-tokens.py"), "--check"], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr)


if __name__ == "__main__":
    unittest.main()
