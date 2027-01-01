"""Checks for the Pages site and the catalog.

    python3 -m unittest discover -s tests -v
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE_DIST = ROOT / "motion-kit/catalogue/dist"
CATALOGUE_PAGES = ROOT / "docs/motion-kit/catalogue/dist"
CATALOGUE_LINK = "motion-kit/catalogue/dist/catalogue.html"


def tree_differences(a, b):
    """The files that differ between folders a and b, by path from each: missing on one side or other bytes."""
    files = lambda d: {p.relative_to(d).as_posix() for p in d.rglob("*") if p.is_file()} if d.is_dir() else set()
    fa, fb = files(a), files(b)
    out = [f"{n}: only in {a.name if n in fa else b.name}" for n in sorted(fa ^ fb)]
    out += [f"{n}: differs" for n in sorted(fa & fb) if (a / n).read_bytes() != (b / n).read_bytes()]
    return out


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

    def test_catalogue_pages_copy_is_the_release_build(self):
        # The release build (npm run catalogue:release in motion-kit/) is copied to docs/ for Pages, same bytes.
        self.assertTrue((CATALOGUE_DIST / "catalogue.html").is_file(), "motion-kit/catalogue/dist/ holds the release build")
        self.assertEqual(tree_differences(CATALOGUE_DIST, CATALOGUE_PAGES), [])

    def test_tree_differences_names_a_changed_file(self):
        with tempfile.TemporaryDirectory(dir=os.environ.get("TMPDIR")) as t:
            a, b = Path(t) / "a", Path(t) / "b"
            for d in (a, b):
                (d / "js").mkdir(parents=True)
                (d / "catalogue.html").write_text("<p>one</p>")
                (d / "js" / "seed-cards.js").write_text("export default {};")
            self.assertEqual(tree_differences(a, b), [])
            (b / "js" / "seed-cards.js").write_text("export default { x: 1 };")
            (b / "extra.css").write_text("")
            self.assertEqual(tree_differences(a, b), ["extra.css: only in b", "js/seed-cards.js: differs"])

    def test_catalogue_is_linked(self):
        html = (ROOT / "docs/index.html").read_text()
        card = re.search(r"<h3>Motion kit</h3>.*?</article>", html, re.S).group(0)
        self.assertIn(f'href="{CATALOGUE_LINK}"', card)
        more = re.search(r"<h2>More tools</h2>.*?</ul>", html, re.S).group(0)
        self.assertIn(f'href="{CATALOGUE_LINK}"', more)
        for page in ("motion-kit/index.html", "docs/motion-kit/index.html"):
            self.assertIn('href="catalogue/dist/catalogue.html"', (ROOT / page).read_text(), page)


class Repo(unittest.TestCase):
    def check_ignore(self, *paths):
        out = subprocess.run(["git", "-C", str(ROOT), "check-ignore", "--no-index", *paths], capture_output=True, text=True)
        return set(out.stdout.split())

    def test_hive_run_folders_are_ignored(self):
        paths = [f".pHive/{d}/x" for d in ("test-artifacts", "episodes", "test-baseline")]
        self.assertEqual(self.check_ignore(*paths), set(paths))

    def test_brand_files_and_the_release_stay_tracked(self):
        self.assertEqual(self.check_ignore(".pHive/brand/brand-system.yaml", "motion-kit/catalogue/dist/catalogue.html"), set())


class Catalog(unittest.TestCase):
    def test_registry_parses_with_unique_ids(self):
        reg = json.loads((ROOT / "REGISTRY.yaml").read_text())
        ids = [e["id"] for e in reg["tools"] + reg["skills"]]
        self.assertEqual(len(ids), len(set(ids)))

    def test_find_lists_kits(self):
        for query, expect in (("motion", "motion-kit"), ("ariadne", "ui-overhaul-kit"), ("walkthrough", "walkthrough-video"), ("gemini research", "deep-research"), ("dealframe", "dealframe"), ("icp", "icp-prospecting")):
            out = subprocess.run([sys.executable, "-I", str(ROOT / "bin/toolkit.py"), "find", query], capture_output=True, text=True, check=True).stdout
            self.assertIn(expect, out)


if __name__ == "__main__":
    unittest.main()
