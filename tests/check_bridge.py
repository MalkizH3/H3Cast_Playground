import sys
import tempfile
import unittest
from pathlib import Path
from copy import deepcopy

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bridge.hota import Installation
from bridge.session import Session
from bridge.projection import projection


from bridge.arena import scenario, training, Arena
from bridge.window import matches, stages_for
from bridge.arena import practice_context, battle_tile
from bridge.battlefield import terrain


class PracticeTests(unittest.TestCase):
    def encounter(self):
        stats = dict(attack=2, defence=3, spellPower=2, knowledge=1)
        return dict(
            version=2,
            side=1,
            ended=False,
            initial=dict(
                siege="none",
                battlefield=7,
                battlefieldImage="CmBkLvSt.pcx",
                attacker=dict(heroId=0, heroSprite="CH00.def", owner="blue"),
                defender=dict(heroId=1, heroSprite="CH01.def", owner="red"),
            ),
            state=dict(
                sides={
                    k: dict(hero=dict(primarySkills=stats))
                    for k in ("attacker", "defender")
                },
                stacks=[dict(side=j, creature=2 + j, slot=0, alive=50) for j in (0, 1)],
            ),
        )

    def test_hotseat_keeps_roles_and_neutral_stays_single(self):
        q = self.encounter()
        current, siege, local = practice_context(q)
        self.assertTrue(local)
        self.assertIsNone(siege)
        self.assertEqual((current["side"], q["side"]), (0, 1))
        self.assertEqual(training(current)[0][0]["army"], {0: (2, 50)})
        self.assertIn(("multiplayer", "local"), stages_for(False, True, False))
        self.assertEqual(stages_for(False, True, False)[-1], ("world", 39))
        q["initial"]["defender"]["heroId"] = None
        self.assertTrue(practice_context(q)[2])
        q["initial"]["defender"]["owner"] = None
        q["side"] = 0
        self.assertFalse(practice_context(q)[2])
        self.assertTrue(training(q)[1])
        self.assertEqual(
            stages_for(True, False, False),
            [("menu", 78), ("single", 83), ("scenario", 66), ("world", 38)],
        )
        self.assertFalse(practice_context(None)[2])

    def test_assault_and_war_machines(self):
        import gzip

        q = self.encounter()
        q["state"]["stacks"].append(
            dict(side=0, slot=7, creature=146, alive=1, traits=dict(siegeWeapon=True))
        )
        q["initial"].update(battlefieldImage="SGCVBACK.PCX", townId=5)
        for level, mask in (("fort", 8), ("citadel", 24), ("castle", 56)):
            q["initial"]["siege"] = level
            current, siege, local = practice_context(q)
            self.assertTrue(local)
            self.assertEqual(siege.faction, 9)
            hero = training(current)[0][0]
            self.assertEqual(hero["items"][13], (4, -1))
            self.assertEqual(hero["army"], {0: (2, 50)})
            encounter = gzip.decompress(scenario(q))
            self.assertIn(b"AVCcovf0.def", encounter)
            self.assertIn(
                bytes([3, 0, 0, 0, 1, 0, 0, 0, 1, mask]) + bytes(11), encounter
            )
            self.assertEqual(stages_for(False, local, True)[-1], ("world", 38))
        q["initial"]["battlefieldImage"] = "SGXXBACK.PCX"
        with self.assertRaises(ValueError):
            scenario(q)

    def test_terrain_by_number_and_image(self):
        self.assertEqual(
            terrain(dict(battlefield=4, battlefieldImage="sgcvback.pcx")), 4
        )
        self.assertEqual(terrain(dict(battlefieldImage="CmBkLvSt.pcx")), 7)
        self.assertEqual(terrain(dict(battlefieldImage="CmBkWstP.pcx")), 11)

    def test_same_tile_on_surface_and_underground(self):
        import gzip, struct

        for kind in ("heroes", "garrison", "town"):
            q = self.encounter()
            if kind == "garrison":
                q["side"] = 0
                q["initial"]["defender"].update(heroId=None, owner=None)
            if kind == "town":
                q["initial"].update(siege="fort", battlefieldImage="SGCVBACK.PCX")
            sizes = []
            for z in (0, 1):
                q["initial"]["practiceTile"] = dict(x=21, y=20, level=z)
                self.assertEqual(battle_tile(q), (21, 20, z))
                data = gzip.decompress(scenario(q))
                sizes.append(len(data))
                self.assertEqual(struct.unpack_from("<IB", data, 38), (36, z))
                objects = {
                    "heroes": [(21, 20, 0), (22, 20, 1)],
                    "garrison": [(22, 21, 0), (31, 31, 1), (22, 20, 2)],
                    "town": [(20, 18, 2), (19, 19, 0), (19, 18, 1)],
                }[kind]
                for x, y, template in objects:
                    self.assertIn(struct.pack("<BBBI5x", x, y, z, template), data)
            self.assertEqual(sizes[1] - sizes[0], 36 * 36 * 7)

    def test_invalid_level_is_not_an_underground_flag(self):
        q = self.encounter()
        for level in (-1, 2, "1", None, True):
            q["initial"]["practiceTile"] = dict(x=12, y=25, level=level)
            self.assertIsNone(battle_tile(q))

    def test_fixed_armies(self):
        import gzip, struct

        actors, garrison, ground = training()
        self.assertFalse(garrison)
        raw = gzip.decompress(scenario())
        for creature, n in ((0, 20), (84, 30)):
            self.assertIn(
                struct.pack("<HH", creature, n) + struct.pack("<HH", 65535, 0) * 6, raw
            )
        self.assertEqual(len(actors), 2)
        self.assertEqual(ground, 2)

    def test_no_save_access(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "games").mkdir()
            (root / "games" / "BATTLE.GM1").write_bytes(b"unrelated")
            self.assertEqual(
                Installation(root, lambda: True).status(), {"running": True}
            )

    def test_rejects_empty_scene(self):
        for screen in (
            "menu",
            "single",
            "multiplayer",
            "hotseat",
            "rules",
            "redturn",
            "scenario",
            "world",
            "battle",
        ):
            self.assertFalse(matches(bytes(800 * 600 * 4), screen))

    def test_no_arbitrary_actions(self):
        a = Arena(Path("unused"), Path("unused"))
        with self.assertRaises(ValueError):
            a.start({"mode": "load"})
        with self.assertRaises(ValueError):
            a.start({"mode": "replay", "frame": {"ended": True}})
        self.assertIsNone(a.child)


class InstallationTests(unittest.TestCase):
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
