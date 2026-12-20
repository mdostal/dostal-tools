"""Checks for the Pages site and the catalog.

    python3 -m unittest discover -s tests -v
"""
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Site(unittest.TestCase):
    def test_motion_demo_copy_matches_the_kit(self):
        # Pages serves docs/ only, so the demo is copied there. Re-copy after changing motion-kit/.
        for name in ("index.html", "motion-kit.css", "motion-kit.js"):
            self.assertEqual((ROOT / "docs/motion-kit" / name).read_bytes(), (ROOT / "motion-kit" / name).read_bytes(), name)

    def test_page_links_resolve(self):
        html = (ROOT / "docs/index.html").read_text()
        ids = set(re.findall(r'\bid="([^"]+)"', html))
        for target in re.findall(r'href="#([^"]+)"', html):
            self.assertIn(target, ids, f"#{target} has no matching id")
        for rel in re.findall(r'(?:href|src)="((?!https?:|#|mailto:)[^"]+)"', html):
            self.assertTrue((ROOT / "docs" / rel.split("#")[0]).exists(), rel)
        for section in ("linux", "tools"):
            self.assertIn(section, ids)


class Catalog(unittest.TestCase):
    def test_registry_parses_with_unique_ids(self):
        reg = json.loads((ROOT / "REGISTRY.yaml").read_text())
        ids = [e["id"] for e in reg["tools"] + reg["skills"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_find_lists_kits(self):
        for query, expect in (("motion", "motion-kit"), ("ariadne", "ui-overhaul-kit"), ("walkthrough", "walkthrough-video"), ("gemini research", "deep-research")):
            out = subprocess.run([sys.executable, "-I", str(ROOT / "bin/toolkit.py"), "find", query], capture_output=True, text=True, check=True).stdout
            self.assertIn(expect, out)


if __name__ == "__main__":
    unittest.main()
