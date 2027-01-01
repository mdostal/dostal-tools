"""Tests for the on-demand echo canceller and the sound priority check.

The last class runs a private, silent PipeWire (no sound cards, own sockets), so nothing on this machine's real
sound is touched. It is skipped where PipeWire or WirePlumber is missing.
"""
import json
import math
import os
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import time
import unittest
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "echo-cancel"))

import on_demand  # noqa: E402
import priority  # noqa: E402

TEMPLATE = (ROOT / "echo-cancel" / "echo-cancel.conf.in").read_text()


def graph(links=(), sink="speaker", mic_channels=("FL", "FR"), meter=False):
    names = {1: "mic", 2: "speaker", 3: on_demand.CAPTURE, 4: on_demand.REFERENCE, 5: on_demand.SOURCE, 6: "app", 7: "headset"}
    objects = [{"id": i, "type": "PipeWire:Interface:Node",
                "info": {"props": {"node.name": n, **({"media.class": "Audio/Source"} if n in ("mic", on_demand.SOURCE) else {}), **({"stream.monitor": True} if meter and n == "app" else {})}}}
               for i, n in names.items()]

    def port(node, out, channel, index):
        objects.append({"id": node * 10 + index, "type": "PipeWire:Interface:Port",
                        "info": {"direction": "output" if out else "input",
                                 "props": {"node.id": node, "audio.channel": channel, "port.id": index}}})
    for i, c in enumerate(mic_channels):
        port(1, True, c, i)
    for node, out in ((2, True), (3, False), (4, False), (5, True), (6, False), (7, True)):
        for i, c in enumerate(("FL", "FR")):
            port(node, out, c, i)
    for n, (a, b) in enumerate(links):
        objects.append({"id": 100 + n, "type": "PipeWire:Interface:Link",
                        "info": {"output-node-id": a // 10, "output-port-id": a, "input-node-id": b // 10, "input-port-id": b}})
    objects.append({"id": 200, "type": "PipeWire:Interface:Metadata", "props": {"metadata.name": "default"},
                    "metadata": [{"key": "default.audio.sink", "value": {"name": sink}}]})
    return on_demand.Graph(objects)


APP = ((50, 60), (51, 61))
FULL = {(10, 30), (11, 31), (20, 40), (21, 41)}


class Plan(unittest.TestCase):
    def test_nothing_is_connected_until_an_app_records(self):
        g = graph()
        self.assertFalse(g.recording())
        self.assertEqual(on_demand.plan(g, "mic", False), (set(), set()))

    def test_recording_connects_microphone_and_speakers(self):
        g = graph(APP)
        self.assertTrue(g.recording())
        self.assertEqual(on_demand.plan(g, "mic", True), (FULL, set()))

    def test_a_complete_connection_is_left_alone_and_later_removed(self):
        g = graph((*APP, *FULL))
        self.assertEqual(on_demand.plan(g, "mic", True), (set(), set()))
        self.assertEqual(on_demand.plan(g, "mic", False), (set(), FULL))

    def test_changing_the_output_moves_the_reference(self):
        add, remove = on_demand.plan(graph((*APP, *FULL), sink="headset"), "mic", True)
        self.assertEqual(add, {(70, 40), (71, 41)})
        self.assertEqual(remove, {(20, 40), (21, 41)})

    def test_mono_microphone_feeds_both_channels(self):
        add, _ = on_demand.plan(graph(APP, mic_channels=("MONO",)), "mic", True)
        self.assertLessEqual({(10, 30), (10, 31)}, add)

    def test_a_missing_microphone_is_replaced_by_another(self):
        self.assertEqual(on_demand.plan(graph(APP), "unplugged", True)[0], FULL)

    def test_the_replacement_is_a_real_microphone_and_never_a_loop(self):
        g = graph(APP)
        g.nodes[7].update({"media.class": "Audio/Source/Virtual", "priority.session": 9000})
        g.nodes[1]["device.id"] = 5
        self.assertEqual(g.microphone("unplugged"), 1)
        del g.nodes[1]                                    # only the virtual one is left
        self.assertEqual(g.microphone("unplugged"), 7)
        g.nodes[6]["node.link-group"] = g.nodes[7]["node.link-group"] = "denoiser"      # it listens to the cleaned one
        self.assertIsNone(g.microphone("unplugged"))

    def test_without_any_microphone_only_the_speakers_are_connected(self):
        add, _ = on_demand.plan(graph(APP, mic_channels=()), "mic", True)
        self.assertEqual(add, {(20, 40), (21, 41)})

    def test_level_meters_do_not_count(self):
        self.assertFalse(graph(APP, meter=True).recording())


class Config(unittest.TestCase):
    def test_the_shipped_config_is_prepared_once(self):
        text = on_demand.prepare(TEMPLATE)
        self.assertEqual(text.count("node.autoconnect = false"), 2)
        self.assertEqual(text.count("node.latency = 960/48000"), 1)
        self.assertEqual(on_demand.microphone(TEMPLATE.replace("@MIC@", "my-mic")), "my-mic")

    def test_a_block_size_the_user_chose_is_kept(self):
        self.assertNotIn("960", on_demand.prepare(TEMPLATE.replace("monitor.mode = true", "monitor.mode = true node.latency = 1920/48000")))

    def test_the_buffer_stays_below_the_block(self):
        conf = (ROOT / "echo-cancel" / "steady-buffer.conf").read_text()
        smallest = int(on_demand.re.search(r"^[^#]*min-quantum\s*=\s*(\d+)", conf, on_demand.re.M).group(1))
        self.assertLess(smallest, on_demand.BLOCK)
        self.assertGreater(2 * smallest, on_demand.BLOCK)      # the next buffer size up no longer fits

    def test_unquoted_names_and_an_own_autoconnect_are_understood(self):
        text = TEMPLATE.replace('"echo-cancel-capture"', "echo-cancel-capture node.autoconnect = true")
        self.assertEqual(on_demand.prepare(text).count("node.autoconnect = false"), 2)
        self.assertNotIn("autoconnect = true", on_demand.prepare(text))
        self.assertNotIn("true", on_demand.prepare(text.replace("= true", '= "true"')).split("capture.props")[1].split("}")[0])
        self.assertEqual(on_demand.microphone('target.object = "my mic" }'), "my mic")
        self.assertEqual(on_demand.microphone("target.object = my-mic}"), "my-mic")

    def test_a_config_without_the_inputs_is_refused(self):
        with self.assertRaises(ValueError):
            on_demand.prepare("context.modules = []")

    def test_only_events_that_matter_wake_it(self):
        for line in ("Event 'new' on source-output #7", "Event 'change' on server #-1", "Event 'remove' on sink #60"):
            self.assertTrue(on_demand.EVENTS.search(line), line)
        for line in ("Event 'change' on sink #60", "Event 'new' on sink-input #9", "Event 'change' on client #3"):
            self.assertFalse(on_demand.EVENTS.search(line), line)


class Priority(unittest.TestCase):
    def fake(self, threads, name="pipewire", service="pipewire.service"):
        """A /proc with one process. threads: (name, policy, realtime priority)."""
        proc = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, proc)
        (proc / "42" / "task").mkdir(parents=True)
        (proc / "42" / "comm").write_text(name + "\n")
        (proc / "42" / "cgroup").write_text(f"0::/user.slice/user@1000.service/session.slice/{service}\n")
        for i, (thread, policy, prio) in enumerate(threads):
            t = proc / "42" / "task" / str(42 + i)
            t.mkdir()
            (t / "comm").write_text(thread + "\n")
            fields = ["S"] + ["0"] * 49
            fields[37], fields[38] = str(prio), str(policy)
            (t / "stat").write_text(f"{42 + i} ({thread} x) " + " ".join(fields))
        return priority.check(priority.threads(proc))

    def test_realtime_is_fine_and_other_threads_do_not_matter(self):
        self.assertEqual(self.fake([("pipewire", 0, 0), ("data-loop.0", os.SCHED_RR | priority.RESET_ON_FORK, 20)])["state"], "ok")

    def test_normal_priority_is_reported_with_the_way_back(self):
        r = self.fake([("data-loop.0", os.SCHED_OTHER, 0)])
        self.assertEqual(r["state"], "lost")
        self.assertIn("systemctl --user restart pipewire", r["text"])

    def test_a_private_sound_server_is_ignored(self):
        self.assertEqual(self.fake([("data-loop.0", 0, 0)], service="tests.scope")["state"], "unknown")

    def test_no_sound_system_is_not_called_fine(self):
        self.assertEqual(self.fake([("data-loop.0", 0, 0)], name="other")["state"], "unknown")


SERVER = """
context.properties = { core.daemon = true core.name = pipewire-0 default.clock.rate = 48000 }
context.spa-libs = { audio.convert.* = audioconvert/libspa-audioconvert  support.* = support/libspa-support }
context.modules = [
 { name = libpipewire-module-protocol-native } { name = libpipewire-module-metadata }
 { name = libpipewire-module-spa-node-factory } { name = libpipewire-module-client-node }
 { name = libpipewire-module-access } { name = libpipewire-module-adapter }
 { name = libpipewire-module-link-factory } { name = libpipewire-module-session-manager }
]
context.objects = [
 { factory = spa-node-factory args = { factory.name = support.node.driver node.name = Dummy-Driver node.group = pipewire.dummy priority.driver = 1 } }
 { factory = adapter args = { factory.name = support.null-audio-sink node.name = lab-speaker media.class = Audio/Sink audio.position = [ FL FR ] priority.driver = 1009 priority.session = 1009 node.driver = true } }
 { factory = adapter args = { factory.name = support.null-audio-sink node.name = lab-mic media.class = Audio/Source/Virtual audio.position = [ FL FR ] priority.driver = 2109 priority.session = 2109 node.driver = true } }
]
"""
NEEDED = ("pipewire", "pipewire-pulse", "wireplumber", "pw-dump", "pw-link", "pw-play", "pw-record", "pactl")


@unittest.skipUnless(all(map(shutil.which, NEEDED)), "needs PipeWire, WirePlumber and pactl")
class Live(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp(prefix="ec-"))
        self.addCleanup(shutil.rmtree, self.dir, True)
        self.env = {**os.environ, "XDG_RUNTIME_DIR": str(self.dir), "PIPEWIRE_RUNTIME_DIR": str(self.dir),
                    "PULSE_SERVER": f"unix:{self.dir}/pulse/native", "XDG_STATE_HOME": str(self.dir / "state"),
                    "XDG_CONFIG_HOME": str(self.dir / "config"), "DBUS_SESSION_BUS_ADDRESS": "unix:path=/nonexistent"}
        self.env.pop("PIPEWIRE_REMOTE", None)
        (self.dir / "server.conf").write_text(SERVER)
        self.start("pipewire", "-c", str(self.dir / "server.conf"))
        self.until(lambda: (self.dir / "pipewire-0").exists(), "server")
        self.start("wireplumber", "-p", "policy")
        self.start("pipewire-pulse")
        self.until(lambda: "lab-speaker" in self.out("pactl", "get-default-sink"), "default sink")
        with wave.open(str(self.dir / "tone.wav"), "wb") as w:      # stands in for a voice on the microphone
            w.setparams((2, 2, 48000, 0, "NONE", ""))
            second = b"".join(struct.pack("<hh", *[int(8000 * math.sin(2 * math.pi * 440 * i / 48000))] * 2) for i in range(48000))
            w.writeframes(second * 30)
        self.start("pw-play", "-P", '{ node.autoconnect = false node.name = "tone" }', str(self.dir / "tone.wav"))
        for side in ("FL", "FR"):
            self.until(lambda: self.link(f"tone:output_{side}", f"lab-mic:input_{side}"), "tone on the microphone")
        self.run_tool()

    def link(self, *ports):
        return subprocess.run(("pw-link", *ports), env=self.env, capture_output=True).returncode == 0

    def run_tool(self, mic="lab-mic"):
        # Without noise suppression, which would remove a steady tone.
        (self.dir / "ec.conf").write_text(TEMPLATE.replace("@MIC@", mic).replace("@MIC_LABEL@", "Test mic").replace(
            "monitor.mode = true", "monitor.mode = true aec.args = { webrtc.noise_suppression = false webrtc.gain_control = false }"))
        self.tool = self.start(sys.executable, str(ROOT / "echo-cancel" / "on_demand.py"), str(self.dir / "ec.conf"))
        self.until(lambda: self.state(on_demand.SOURCE), "cleaned microphone")

    def start(self, *cmd):
        p = subprocess.Popen(cmd, env=self.env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.addCleanup(lambda: (p.poll() is None and p.terminate(), p.wait(5)))
        return p

    def out(self, *cmd):
        return subprocess.run(cmd, env=self.env, capture_output=True, text=True, timeout=5).stdout

    def state(self, name):
        try:
            nodes = json.loads(self.out("pw-dump", "--no-colors"))
        except ValueError:
            return None
        return next((o["info"]["state"] for o in nodes if o["type"].endswith(":Node")
                     and o["info"]["props"].get("node.name") == name), None)

    def until(self, test, what, seconds=8):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            if test():
                return
            time.sleep(0.05)
        self.fail(f"timed out: {what}")

    def test_sleeps_through_music_wakes_for_a_recording_and_sleeps_again(self):
        self.start("pw-play", "-a", "--rate", "48000", "--channels", "2", "--format", "s16", "/dev/zero")
        self.until(lambda: self.state("lab-speaker") == "running", "music")
        time.sleep(0.5)
        self.assertNotEqual(self.state(on_demand.CAPTURE), "running")
        rec = self.start("pw-record", "--target", on_demand.SOURCE, str(self.dir / "r.wav"))
        self.until(lambda: self.state(on_demand.CAPTURE) == "running" and self.state("lab-mic") == "running", "connected", 3)
        rec.send_signal(signal.SIGINT)
        self.until(lambda: self.state(on_demand.CAPTURE) != "running", "disconnected", on_demand.HOLD + 4)
        self.assertEqual(self.state("lab-speaker"), "running")
        self.assertIsNotNone(self.state(on_demand.SOURCE))     # apps can still find the microphone

    def record(self, seconds):
        """The loudest sample an app records from the cleaned microphone."""
        path = self.dir / "r.wav"
        rec = self.start("pw-record", "--target", on_demand.SOURCE, "--format", "s16", str(path))
        time.sleep(seconds)
        rec.send_signal(signal.SIGINT)
        rec.wait(5)
        with wave.open(str(path)) as w:
            data = w.readframes(w.getnframes())
        return max(map(abs, struct.unpack(f"<{len(data) // 2}h", data)), default=0)

    def test_the_voice_arrives(self):
        self.assertGreater(self.record(1.5), 2000)

    def test_the_voice_arrives_when_the_chosen_microphone_is_unplugged(self):
        self.tool.terminate()
        self.tool.wait(6)
        self.run_tool(mic="not-there")
        self.assertGreater(self.record(1.5), 2000)

    def test_it_stays_connected_for_a_moment_after_a_long_recording(self):
        self.record(on_demand.POLL + 1.5)
        time.sleep(1.5)
        self.assertEqual(self.state(on_demand.CAPTURE), "running")
        self.until(lambda: self.state(on_demand.CAPTURE) != "running", "disconnected", on_demand.HOLD + 2)

    def test_it_gives_up_when_it_cannot_see_the_sound_system(self):
        self.tool.terminate()
        self.tool.wait(6)
        broken = self.dir / "bin"
        broken.mkdir()
        (broken / "pw-dump").write_text("#!/bin/sh\nexit 1\n")
        (broken / "pw-dump").chmod(0o755)
        path = self.env["PATH"]
        self.env["PATH"] = f"{broken}:{path}"
        self.tool = self.start(sys.executable, str(ROOT / "echo-cancel" / "on_demand.py"), str(self.dir / "ec.conf"))
        self.env["PATH"] = path
        self.assertEqual(self.tool.wait(10), 1)
        self.until(lambda: self.state(on_demand.SOURCE) is None, "microphone gone")

    def test_stopping_it_takes_the_cleaned_microphone_away(self):
        self.tool.terminate()
        self.assertEqual(self.tool.wait(6), 0)
        self.until(lambda: self.state(on_demand.SOURCE) is None, "microphone gone")
        self.until(lambda: "lab-mic" in self.out("pactl", "get-default-source"), "plain microphone is the default")


if __name__ == "__main__":
    unittest.main()
