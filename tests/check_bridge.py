import gzip
import sys
import tempfile
import unittest
from pathlib import Path
from copy import deepcopy

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bridge.hota import Installation
from bridge.session import Session
from bridge.projection import projection


class InstallationTests(unittest.TestCase):
    def test_before_and_after(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "games").mkdir()
            path = root / "games" / "BATTLE.GM1"
            sample = b"H3SVG\0\0\0"
            app = Installation(root, lambda: False)
            self.assertEqual(app.status()["save"], "absent")
            path.write_bytes(gzip.compress(sample))
            self.assertEqual(app.status()["save"], "changed")
            app = Installation(root, lambda: True)
            self.assertTrue(app.status()["running"])
            self.assertEqual(app.status()["save"], "existing")
            path.write_bytes(gzip.compress(sample + b"test"))
            self.assertEqual(app.status()["save"], "changed")
            path.write_bytes(b"partial")
            self.assertEqual(app.status()["save"], "unreadable")
            path.write_bytes(gzip.compress(b"not H3SVG"))
            self.assertEqual(app.status()["save"], "unreadable")

    def test_local_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "Data").mkdir()
            (root / "Data" / "hota.lod").write_bytes(b"abcdef")
            app = Installation(root)
            self.assertEqual(app.read("hota.lod", 1, 3), b"bc")
            for name, start, end in [
                ("../other", 0, 1),
                ("hota.lod", -1, 3),
                ("hota.lod", 0, 7),
                ("hota.lod", False, 2),
                ("hota.lod", 2, 1),
            ]:
                with self.assertRaises((ValueError, KeyError)):
                    app.read(name, start, end)


class ReadbackTests(unittest.TestCase):
    def setUp(self):
        a = dict(
            side=0, slot=0, stack=0, hex=18, alive=1, maxHp=20, healthLost=0, spells=[]
        )
        b = dict(a, side=1, stack=21, hex=32)
        self.q = dict(
            version=2,
            index=0,
            seq=1,
            ended=False,
            actor=a,
            side=0,
            initial=dict(
                attacker=dict(owner="red", heroId=0), defender=dict(heroId=None)
            ),
            heroes=dict(
                attacker=dict(spellsKnown=[0], artifacts=[None, dict(artifact=0)])
            ),
            state=dict(round=0, stacks=[a, b]),
        )
        self.s = Session()
        self.msg = dict(protocol=2, offline=True, mode="decode-x86")
        self.s.dispatch("engine", "poll", self.msg)
        ticket = self.s.dispatch("web", "stage", self.q)["ticket"]
        self.s.dispatch("engine", "poll", self.msg)
        self.reply = dict(
            self.msg, ticket=ticket, projection=deepcopy(projection(self.q))
        )

    def test_opponent_mismatch(self):
        self.reply["projection"]["units"][1][7] = 5
        self.assertEqual(
            self.s.dispatch("engine", "decoded", self.reply)["status"], "mismatch"
        )

    def test_unknown_zero_and_empty(self):
        values = self.reply["projection"]["heroes"][0]
        self.assertEqual(values[0], 0)
        self.assertEqual(values[5], -1)
        self.assertEqual(values[7], [[-1, -1], [0, -1]])
        self.assertEqual(values[10], [0])
        self.assertIsNone(values[11])
        self.assertEqual(self.reply["projection"]["units"][0][-1], [])

    def test_cancellation(self):
        self.s.dispatch("web", "cancel", self.reply)
        with self.assertRaises(ValueError):
            self.s.dispatch("engine", "decoded", self.reply)

    def test_no_game_adapter(self):
        with self.assertRaises(ValueError):
            self.s.dispatch("engine", "poll", dict(self.msg, mode="game"))
        self.assertFalse(self.s.dispatch("web", "ping", {})["engine"])

    def test_diagnostic_cannot_ack(self):
        with self.assertRaises(ValueError):
            self.s.dispatch(
                "engine", "ack", dict(self.reply, mode="game", control=True)
            )
        self.assertEqual(
            self.s.dispatch("engine", "decoded", self.reply)["status"], "decoded"
        )


if __name__ == "__main__":
    unittest.main()
