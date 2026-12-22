"""Recordings from the Decide together page: parts are found, put in order, and never lost quietly."""
import base64
import importlib.util
import json
import unittest
from pathlib import Path

SRC = Path(__file__).resolve().parent.parent / "skills" / "decide-together" / "scripts" / "clips.py"
spec = importlib.util.spec_from_file_location("clips", SRC)
clips = importlib.util.module_from_spec(spec)
spec.loader.exec_module(clips)


def part(n, raw):
    return {"id": f"{n:05d}", "data": {"n": n, "data": base64.b64encode(raw).decode()}}


class Clips(unittest.TestCase):
    def test_parts_are_joined_in_order_from_json(self):
        text = json.dumps({"docs": [part(1, b"bb"), part(0, b"aa"), part(10, b"cc")]})
        sound, missing = clips.join(clips.docs(text))
        self.assertEqual(sound, b"aabbcc")
        self.assertEqual(missing, list(range(2, 10)))

    def test_json_lines_inside_a_wrapper(self):
        text = "<doc>\n" + "\n".join(json.dumps(part(n, bytes([n]))) for n in range(3)) + "\n</doc>\n"
        self.assertEqual(clips.join(clips.docs(text)), (b"\x00\x01\x02", []))

    def test_no_first_part_is_an_error(self):
        with self.assertRaises(ValueError):
            clips.join(clips.docs(json.dumps([part(1, b"x")])))


if __name__ == "__main__":
    unittest.main()
