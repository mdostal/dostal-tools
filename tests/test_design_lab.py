import py_compile
import subprocess
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
KEY_GREEN = REPO_ROOT / "skills" / "design-lab" / "scripts" / "key-green.py"


def _run_key_green(src: Path, out: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        [sys.executable, str(KEY_GREEN), str(src), str(out)],
        capture_output=True,
        text=True,
        check=True,
    )


def test_key_green_compiles():
    py_compile.compile(str(KEY_GREEN), doraise=True)


def test_key_green_chroma_green_keeps_dark_interior_green(tmp_path):
    pytest.importorskip("scipy")
    # 120x120 chroma-green backdrop (#00ff00) with an orange ring enclosing:
    # - a saturated chroma-green pocket (should be keyed out)
    # - a darker forest-green patch inside the art (should survive)
    arr = np.zeros((120, 120, 3), dtype=np.uint8)
    arr[:, :] = (0, 255, 0)
    # Orange square from 20..100
    arr[20:100, 20:100] = (230, 100, 20)
    # Enclosed chroma-green pocket (35..55, 35..55) -> median greenness = 255 > 150 -> keyed out
    arr[35:55, 35:55] = (0, 255, 0)
    # Enclosed dark green art detail (65..85, 65..85) -> greenness = 120 - 30 = 90 < 150 -> survives
    arr[65:85, 65:85] = (30, 120, 30)

    src = tmp_path / "in.png"
    out = tmp_path / "out.png"
    Image.fromarray(arr, "RGB").save(src)

    _run_key_green(src, out)

    res = np.asarray(Image.open(out).convert("RGBA"))
    # The cropped image has pad=24 around the 20..100 box, so box is (0, 0, 120, 120) -> same coords
    assert res[5, 5, 3] == 0, "border chroma green should be transparent"
    assert res[45, 45, 3] == 0, "enclosed chroma-green pocket should be transparent"
    assert res[75, 75, 3] == 255, "dark green inside art should survive"
    assert res[25, 25, 3] == 255, "orange art should survive"


def test_key_green_dark_backdrop_keys_enclosed_near_black_pocket(tmp_path):
    pytest.importorskip("scipy")
    # 120x120 near-black backdrop (#191919 -> max channel 25 -> green score (95 - 25)*2 = 140).
    # With the dark threshold of 110 (vs 150 for chroma green), an enclosed near-black letter
    # counter must be keyed out while a mid-dark art shadow (#323232 -> score 90) survives.
    arr = np.zeros((120, 120, 3), dtype=np.uint8)
    arr[:, :] = (25, 25, 25)
    # Cream square from 20..100
    arr[20:100, 20:100] = (240, 230, 210)
    # Enclosed near-black letter counter (35..55, 35..55) -> score 140 > 110 -> keyed out
    arr[35:55, 35:55] = (25, 25, 25)
    # Enclosed darker art shadow (65..85, 65..85) -> max channel 55 -> score (95-55)*2 = 80 < 110 -> survives
    arr[65:85, 65:85] = (55, 50, 45)

    src = tmp_path / "in-dark.png"
    out = tmp_path / "out-dark.png"
    Image.fromarray(arr, "RGB").save(src)

    _run_key_green(src, out)

    res = np.asarray(Image.open(out).convert("RGBA"))
    assert res[5, 5, 3] == 0, "border near-black backdrop should be transparent"
    assert res[45, 45, 3] == 0, "enclosed near-black pocket should be transparent"
    assert res[75, 75, 3] == 255, "dark art shadow should survive"
    assert res[25, 25, 3] == 255, "cream art should survive"
