"""Exercise the art tools with synthetic images and temporary output files."""

import base64
import io
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

SCRIPTS = Path(__file__).resolve().parent


class ArtPipelineTests(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.directory = Path(scratch.name)

    def run_tool(self, script, *args, expected=0):
        result = subprocess.run(
            [sys.executable, str(SCRIPTS / f"{script}.py"), *map(str, args)],
            cwd=self.directory, capture_output=True, text=True,
        )
        self.assertEqual(result.returncode, expected, result.stderr)
        return result

    def test_corner_keying_keeps_enclosed_colors_and_ignores_one_different_corner(self):
        source = Image.new("RGB", (12, 12), (245, 245, 245))
        draw = ImageDraw.Draw(source)
        draw.rectangle((3, 3, 8, 8), fill=(30, 45, 90))
        draw.rectangle((5, 5, 6, 6), fill=(245, 245, 245))
        draw.rectangle((0, 0, 2, 2), fill=(30, 45, 90))
        source.putpixel((11, 11), (250, 250, 250))
        source.save(self.directory / "source.png")

        self.run_tool("clean_sprite", "source.png", "result.png", "--tolerance", 12)
        with Image.open(self.directory / "result.png") as result:
            self.assertEqual(result.mode, "RGBA")
            self.assertEqual(result.getpixel((11, 11)), (0, 0, 0, 0))
            self.assertEqual(result.getpixel((0, 0)), (30, 45, 90, 255))
            self.assertEqual(result.getpixel((5, 5)), (245, 245, 245, 255))

    def test_explicit_key_and_defringing_on_colored_matte(self):
        ink = (201, 98, 47)
        matte = (21, 222, 165)
        mixed = tuple((front + back) // 2 for front, back in zip(ink, matte))
        source = Image.new("RGB", (11, 11), matte)
        draw = ImageDraw.Draw(source)
        draw.rectangle((2, 2, 8, 8), fill=mixed)
        draw.rectangle((3, 3, 7, 7), fill=ink)
        source.putpixel((0, 0), (245, 235, 225))
        source.putpixel((10, 0), (14, 25, 36))
        source.putpixel((0, 10), (90, 5, 180))
        source.putpixel((10, 10), (180, 35, 80))
        source.save(self.directory / "source.png")

        self.run_tool(
            "clean_sprite", "source.png", "result.png",
            "--bg", "#15DEA5", "--tolerance", 10, "--feather", 1,
        )
        with Image.open(self.directory / "result.png") as result:
            self.assertEqual(result.getpixel((1, 5)), (0, 0, 0, 0))
            self.assertEqual(result.getpixel((3, 5)), (*ink, 255))
            recovered = result.getpixel((2, 5))
            self.assertIn(recovered[3], (127, 128))
            for actual, expected in zip(recovered[:3], ink):
                self.assertAlmostEqual(actual, expected, delta=1)

    def test_silhouettes_use_solid_black_for_any_visible_pixel(self):
        source = Image.new("RGBA", (5, 5))
        source.putpixel((2, 2), (210, 25, 81, 160))
        source.save(self.directory / "source.png")

        self.run_tool("clean_sprite", "source.png", "--silhouette", "clear.png")
        self.run_tool(
            "clean_sprite", "source.png", "--silhouette", "paper.png", "--silhouette-bg", "#FFFFFF",
        )
        for filename, backdrop in (("clear.png", (0, 0, 0, 0)), ("paper.png", (255, 255, 255, 255))):
            with self.subTest(filename=filename), Image.open(self.directory / filename) as result:
                self.assertEqual(result.getpixel((2, 2)), (0, 0, 0, 255))
                self.assertEqual(result.getpixel((0, 0)), backdrop)

    def test_trim_pad_extrude_copies_rgb_with_zero_alpha(self):
        source = Image.new("RGBA", (13, 11))
        draw = ImageDraw.Draw(source)
        draw.rectangle((5, 4, 7, 6), fill=(30, 80, 110, 255))
        draw.rectangle((8, 4, 8, 6), fill=(200, 90, 65, 255))
        source.save(self.directory / "source.png")

        self.run_tool(
            "clean_sprite", "source.png", "result.png", "--trim", "--pad", 2, "--extrude", "--check",
        )
        with Image.open(self.directory / "result.png") as result:
            self.assertEqual(result.size, (8, 7))
            self.assertEqual(result.getchannel("A").getbbox(), (2, 2, 6, 5))
            self.assertEqual(result.getpixel((0, 3)), (30, 80, 110, 0))
            self.assertEqual(result.getpixel((7, 3)), (200, 90, 65, 0))

    def test_check_reports_edge_island_and_dimension_failures(self):
        source = Image.new("RGBA", (9, 8))
        ImageDraw.Draw(source).rectangle((3, 2, 5, 4), fill=(255, 20, 35, 255))
        source.putpixel((2, 1), (255, 20, 35, 100))  # Diagonally attached to the sprite.
        source.save(self.directory / "pass.png")
        self.run_tool("clean_sprite", "pass.png", "--check", "--max-size", "9x8")

        edge = source.copy()
        edge.putpixel((8, 5), (40, 45, 50, 255))
        edge.save(self.directory / "edge.png")
        result = self.run_tool("clean_sprite", "edge.png", "--check", expected=1)
        self.assertIn("opaque pixels touch the canvas edge", result.stderr)

        source.putpixel((7, 6), (40, 45, 50, 80))
        source.putpixel((7, 7), (40, 45, 50, 40))
        source.save(self.directory / "island.png")
        result = self.run_tool("clean_sprite", "island.png", "--check", "--max-size", "8x8", expected=1)
        self.assertIn("isolated semi-transparent pixels", result.stderr)
        self.assertIn("dimensions 9x8 exceed 8x8", result.stderr)

    def make_part_sheet(self):
        sheet = Image.new("RGB", (16, 10), "white")
        draw = ImageDraw.Draw(sheet)
        draw.rectangle((3, 2, 6, 6), fill=(70, 40, 136))
        draw.rectangle((10, 3, 12, 5), fill=(32, 157, 102))
        sheet.save(self.directory / "sheet.png")

    def test_manifest_slicing_tracks_pivots_through_trim_and_padding(self):
        self.make_part_sheet()
        manifest = [{"id": "arm", "bbox": [1, 1, 8, 9], "ox": 3, "oy": 2}]
        (self.directory / "parts.json").write_text(json.dumps(manifest), encoding="utf-8")
        self.run_tool("slice_parts", "sheet.png", "parts", "--manifest", "parts.json", "--pad", 1)
        rig = json.loads((self.directory / "parts/rig-skin.json").read_text(encoding="utf-8"))
        self.assertEqual((rig["width"], rig["height"]), (16, 10))
        self.assertEqual(rig["parts"], [{
            "id": "arm", "image": "arm.png", "width": 6, "height": 7, "ox": 2 / 6, "oy": 2 / 7,
        }])
        with Image.open(self.directory / "parts/arm.png") as image:
            self.assertEqual(image.size, (6, 7))
            self.assertEqual(image.getchannel("A").getbbox(), (1, 1, 5, 6))
            self.assertEqual(image.getpixel((1, 1)), (70, 40, 136, 255))

    def test_auto_slicing_masks_overlapping_component_boxes(self):
        sheet = Image.new("RGBA", (13, 13))
        draw = ImageDraw.Draw(sheet)
        draw.rectangle((1, 1, 11, 11), outline=(160, 35, 95, 255))
        draw.rectangle((4, 4, 7, 7), fill=(20, 145, 72, 255))
        sheet.save(self.directory / "sheet.png")

        self.run_tool("slice_parts", "sheet.png", "parts", "--pad", 0)
        rig = json.loads((self.directory / "parts/rig-skin.json").read_text(encoding="utf-8"))
        self.assertEqual([part["id"] for part in rig["parts"]], ["part-01", "part-02"])
        self.assertEqual([(part["ox"], part["oy"]) for part in rig["parts"]], [(0.5, 0.5)] * 2)
        with Image.open(self.directory / "parts/part-01.png") as frame:
            self.assertEqual(frame.size, (11, 11))
            self.assertEqual(frame.getpixel((3, 3))[3], 0)
        with Image.open(self.directory / "parts/part-02.png") as square:
            self.assertEqual(square.size, (4, 4))
            self.assertEqual(square.getpixel((0, 0)), (20, 145, 72, 255))

    def test_directory_contact_sheet_embeds_images_and_preserves_notes(self):
        source = self.directory / "candidates"
        source.mkdir()
        Image.new("RGBA", (5, 4), (190, 41, 80, 255)).save(source / "draft.png")
        self.run_tool("build_contact_sheet", "candidates", "review/index.html", "--silhouettes")

        output = self.directory / "review/index.html"
        page = output.read_text(encoding="utf-8")
        pngs = re.findall(r'data:image/png;base64,([^"]+)', page)
        self.assertEqual(len(pngs), 2)
        for image_data, expected in zip(pngs, [(190, 41, 80, 255), (0, 0, 0, 255)]):
            with Image.open(io.BytesIO(base64.b64decode(image_data))) as embedded:
                self.assertEqual(embedded.getpixel((0, 0)), expected)
        self.assertIn("<h2>Silhouettes</h2>", page)

        notes = output.with_name("selected.yaml")
        self.assertIn('  - id: "draft.png"', notes.read_text(encoding="utf-8"))
        notes.write_text('selected: "draft.png"\n', encoding="utf-8")
        self.run_tool("build_contact_sheet", "candidates", "review/index.html")
        self.assertNotIn("<h2>Silhouettes</h2>", output.read_text(encoding="utf-8"))
        self.assertEqual(notes.read_text(encoding="utf-8"), 'selected: "draft.png"\n')

    def test_json_contact_sheet_escapes_labels_and_embeds_supplied_mask(self):
        source = self.directory / "spec"
        source.mkdir()
        Image.new("RGBA", (2, 2), (230, 100, 80, 255)).save(source / "full.png")
        Image.new("RGBA", (2, 2), (255, 255, 255, 255)).save(source / "mask.png")
        spec = {"title": "A & B", "candidates": [{
            "id": '<"draft">', "image": "full.png", "silhouette": "mask.png",
        }]}
        (source / "candidates.json").write_text(json.dumps(spec), encoding="utf-8")

        self.run_tool("build_contact_sheet", "spec/candidates.json", "result.html")
        page = (self.directory / "result.html").read_text(encoding="utf-8")
        self.assertIn("<title>A &amp; B</title>", page)
        self.assertIn("<figcaption>&lt;&quot;draft&quot;&gt;</figcaption>", page)
        masks = re.findall(r'data:image/png;base64,([^"]+)', page)
        self.assertEqual(len(masks), 2)
        with Image.open(io.BytesIO(base64.b64decode(masks[-1]))) as embedded:
            self.assertEqual(embedded.getpixel((0, 0)), (255, 255, 255, 255))


if __name__ == "__main__":
    unittest.main()
