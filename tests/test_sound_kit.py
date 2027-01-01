"""Sound kit. Everything is made here: tones, silence and a stand-in for the block a speech service appends."""
import importlib.util
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("sound", ROOT / "sound-kit/sound.py")
sound = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sound)
try:
    import numpy as np
except ImportError:
    np = None
MEDIA = np is not None and shutil.which("ffmpeg") and shutil.which("ffprobe")


def wav(samples, after=b"", length=None):
    fmt = b"\1\0\1\0" + (24000).to_bytes(4, "little") + (48000).to_bytes(4, "little") + b"\2\0\x10\0"
    size = len(samples) if length is None else length
    body = b"WAVEfmt " + (16).to_bytes(4, "little") + fmt + b"data" + size.to_bytes(4, "little") + samples
    body += b"\0" * (len(samples) % 2)
    if after:
        body += b"C2PA" + len(after).to_bytes(4, "little") + after
    return b"RIFF" + len(body).to_bytes(4, "little") + body


class Bytes(unittest.TestCase):
    def test_only_the_sound_is_kept(self):
        s = bytes(range(200))
        self.assertEqual(sound.pcm(wav(s, b"junk" * 9)), s)
        self.assertEqual(sound.pcm(wav(s, length=0xFFFFFFFF)), s)
        self.assertEqual(sound.pcm(wav(s, length=0)), s)
        self.assertEqual(sound.pcm(s), s)
        self.assertEqual(sound.strip(wav(s, b"junk" * 9)), wav(s))
        with self.assertRaises(ValueError):
            sound.pcm(b"RIFF\0\0\0\0WAVE")

    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_node_does_the_same(self):
        code = ("import {soundOnly} from '%s';let b=[];for await(const c of process.stdin)b.push(c);"
                "process.stdout.write(soundOnly(new Uint8Array(Buffer.concat(b))))" % (ROOT / "sound-kit/wav.mjs").as_uri())
        s = bytes(range(200))
        for data in (wav(s, b"junk" * 9), wav(s, length=0), wav(s, length=0xFFFFFFFF), s):
            out = subprocess.run(["node", "--input-type=module", "-e", code], input=data, capture_output=True, check=True)
            self.assertEqual(out.stdout, sound.pcm(data))


@unittest.skipUnless(MEDIA, "needs numpy, ffmpeg and ffprobe")
class Media(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.dir)
        rng = np.random.default_rng(1)
        t = np.arange(24000) / 24000
        voice = 0.4 * np.sin(2 * np.pi * 180 * t) * np.sin(np.pi * t) ** 0.5
        self.voice = (voice * 32767).astype("<i2").tobytes()
        block = bytearray(rng.integers(0, 256, sound.BLOCK, dtype=np.uint8).tobytes())
        block[sound.MARK_AT:sound.MARK_AT + len(sound.MARK)] = sound.MARK
        self.block = bytes(block)

    def put(self, name, samples):
        (self.dir / name).write_bytes(wav(samples))
        return self.dir / name

    def kinds(self, path):
        return {x["kind"] for x in sound.findings(path)}

    def test_good_sound_passes(self):
        self.assertEqual(sound.findings(self.put("good.wav", self.voice + bytes(9600))), [])

    def test_noise_is_found_and_removed_and_speech_around_it_stays(self):
        for name, pad in (("even", b""), ("odd", b"\0")):
            bad = self.put(f"{name}.wav", self.voice + pad + self.block + pad + bytes(4800) + self.voice)
            hit = [x for x in sound.findings(bad) if x["kind"] == "certificate-noise"]
            self.assertEqual(len(hit), 1)
            self.assertAlmostEqual(hit[0]["at"], 1.0, delta=0.02)
            out = self.dir / f"{name}-clean.wav"
            self.assertTrue(sound.clean(bad, out))
            self.assertNotIn("certificate-noise", self.kinds(out))
            a, b = sound.load(bad), sound.load(out)
            self.assertEqual(len(a), len(b))
            self.assertLess(np.abs(b[24100:27800]).max(), 0.01)
            np.testing.assert_allclose(b[:23500], a[:23500], atol=0.001)
            np.testing.assert_allclose(b[-23500:], a[-23500:], atol=0.001)

    def test_video_keeps_its_picture(self):
        bad = self.put("bad.wav", self.voice + self.block + bytes(24000))
        film, out = self.dir / "bad.mp4", self.dir / "clean.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=64x64:rate=10:duration=1.6", "-i", bad,
                        "-c:v", "mpeg4", "-c:a", "aac", "-shortest", film], check=True)
        self.assertIn("certificate-noise", self.kinds(film))
        self.assertTrue(sound.clean(film, out))
        self.assertNotIn("certificate-noise", self.kinds(out))
        md5 = lambda f: subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-map", "0:v", "-c", "copy", "-f", "md5", "-"],
                                       capture_output=True, check=True).stdout
        self.assertEqual(md5(film), md5(out))

    def test_hard_end_clipping_click_and_nothing_overwritten(self):
        t = np.arange(12000) / 24000
        loud = (0.5 * np.cos(2 * np.pi * 200 * t) * 32767).astype("<i2").tobytes()
        end = self.put("end.wav", self.voice + loud)
        self.assertIn("hard-end", self.kinds(end))
        self.assertIn("hard-cut", self.kinds(self.put("cut.wav", self.voice + loud + bytes(9600))))
        out = self.dir / "soft.wav"
        self.assertTrue(sound.clean(end, out))
        self.assertNotIn("hard-end", self.kinds(out))
        with self.assertRaises(ValueError):
            sound.clean(end, out)
        flat = (np.clip(3 * np.sin(2 * np.pi * 200 * t), -1, 1) * 32767).astype("<i2").tobytes()
        self.assertIn("clipping", self.kinds(self.put("flat.wav", bytes(4800) + flat + bytes(4800))))
        pop = np.zeros(24000, "<i2")
        pop[12000:12020] = 20000
        self.assertIn("click", self.kinds(self.put("pop.wav", pop.tobytes())))

    def test_command_line(self):
        run = lambda *a: subprocess.run(["python3", ROOT / "sound-kit/sound.py", *map(str, a)], capture_output=True, text=True)
        self.put("good.wav", self.voice + bytes(9600))
        self.assertEqual(run("check", self.dir).returncode, 0)
        self.put("bad.wav", self.voice + self.block + bytes(9600))
        self.assertEqual(run("check", self.dir).returncode, 1)
        self.assertEqual(run("check", self.dir / "absent.wav").returncode, 2)


if __name__ == "__main__":
    unittest.main()
