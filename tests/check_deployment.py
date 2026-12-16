"""Synthetic HotA boards, without game files, Windows access or a running game."""

import sys
import unittest
from pathlib import Path
from struct import pack_into

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bridge import deployment as d
from bridge.combat import apply_plan, plan
from bridge.initiative import select_turn


def unit(side, h, wide=False):
    return dict(
        side=side,
        slot=3,
        creature=41,
        alive=1,
        hex=h,
        traits=dict(doubleWide=wide),
        maxHp=300,
        healthLost=23,
        spells=[],
    )


def frame():
    return dict(side=0, state=dict(stacks=[unit(0, 150, True), unit(1, 35)]))


def board():
    b = bytearray(d.SIZE)

    def put(k, x):
        pack_into("<i", b, k, x)

    put(0, 0x63D3E8)
    b[0x54A4:0x54A8] = bytes([1, 0, 1, 0])
    b[0x13D68] = 1
    put(0x13D70, 1)
    for h in range(187):
        start = d.occupant(h)
        b[start : start + 3] = d.EMPTY
    for side, pos in enumerate((35, 150)):
        put(0x54BC + 4 * side, 1)
        k = d.STACKS + (side * 21) * 0x548
        for offset, value in [
            (0x34, 41),
            (0x38, pos),
            (0x4C, 1),
            (0x5C, 3),
            (0x6C, 300),
            (0xF4, side),
        ]:
            put(k + offset, value)
        x = d.occupant(pos)
        b[x : x + 3] = bytes([side, 0, 255 if side else 0])
    x = d.occupant(36)
    b[x : x + 3] = bytes([0, 0, 1])
    return b


class DeploymentTests(unittest.TestCase):
    def setUp(self):
        self.b = board()
        self.rows = d.targets(frame())

    def read(self):
        return bytes(self.b)

    def store(self, k, v):
        self.b[k : k + len(v)] = v

    def test_swap_wide_and_injury(self):
        self.assertEqual(apply_plan(self.rows, self.read, self.store, lambda: None), 2)
        self.assertEqual(d.changes(self.b, self.rows), [])
        for h, record in [
            (35, b"\1\0\xff"),
            (36, d.EMPTY),
            (150, b"\0\0\0"),
            (151, b"\0\0\1"),
        ]:
            i = d.occupant(h)
            self.assertEqual(self.b[i : i + 3], record)
        self.assertEqual(d.report(self.b, self.rows)["injured"], 2)
        self.assertEqual(apply_plan(self.rows, self.read, self.store, lambda: None), 0)

    def test_reversed_and_dead(self):
        q = frame()
        q["side"] = 1
        q["state"]["stacks"].append(dict(alive=0))
        left, right = d.targets(q)
        self.assertEqual((left.hex, right.hex), (35, 151))
        self.assertEqual(right.cells(right.hex), (151, 150))

    def test_stops_before_writing(self):
        for index in (
            0x13D68,
            0x132C8,
            0x54A6,
            d.occupant(151) - 8,
            d.occupant(35),
            d.STACKS + 0x5C,
            d.STACKS + 0x4C,
            0x54BC,
            0x4C,
        ):
            self.b = board()
            self.b[index] ^= 2
            with self.assertRaises(ValueError):
                apply_plan(
                    self.rows,
                    self.read,
                    lambda *args: self.fail("unexpected write"),
                    lambda: None,
                )

    def test_cancel_before_write(self):
        def stop():
            raise ValueError()

        with self.assertRaises(ValueError):
            apply_plan(self.rows, self.read, self.store, stop)
        self.assertEqual(self.b, board())

    def test_rollback(self):
        calls = []

        def fail(k, v):
            calls.append(k)
            if len(calls) == 4:
                raise OSError()
            self.store(k, v)

        with self.assertRaises(ValueError):
            apply_plan(self.rows, self.read, fail, lambda: None)
        self.assertEqual(self.b, board())

    def test_incompatible_hp_and_active_effect(self):
        pack_into("<i", self.b, d.STACKS + 0x6C, 295)
        pack_into("<i", self.b, d.STACKS + 0x198 + 45 * 4, 2)
        apply_plan(self.rows, self.read, self.store, lambda: None)
        self.assertEqual(d.integer(self.b, d.STACKS + 0x58), 0)
        self.assertEqual(
            d.report(self.b, self.rows),
            dict(hp=1, injured=1, effectsMismatch=1, round=1),
        )

    def test_no_collisions(self):
        for h in [35, 49, 187, -1, True]:
            q = frame()
            q["state"]["stacks"][0]["hex"] = h
            with self.assertRaises(ValueError):
                d.targets(q)
        q = frame()
        q["state"]["stacks"][1]["hex"] = 151
        with self.assertRaises(ValueError):
            d.targets(q)

    def active_fixture(self):
        q = frame()
        second = unit(0, 86)
        second["slot"] = 5
        q["state"]["stacks"].append(second)
        for u in q["state"]["stacks"]:
            u["traits"].update(done=False, waiting=False)
        q["state"]["stacks"][0]["traits"]["done"] = True
        q["state"].update(round=2, tacticsPhase=False, waitPhase=True)
        q["actor"] = second
        rows = d.targets(q)
        self.b[0x13D68] = 0
        base = 0x2000000
        pack_into("<i", self.b, 0x13D70, 0)
        pack_into("<i", self.b, 0x132C8, base + d.STACKS)
        pack_into("<i", self.b, 0x54BC, 2)
        k = d.STACKS + 0x548
        self.b[k : k + 0x548] = self.b[d.STACKS : k]
        for offset, value in [(0x38, 137), (0x5C, 5), (0xF8, 1)]:
            pack_into("<i", self.b, k + offset, value)
        self.store(d.occupant(137), bytes([0, 1, 255]))
        return q, rows, base

    def test_hotseat_can_select_defending_stack_only_in_two_human_game(self):
        q, rows, base = self.active_fixture()
        q["actor"] = q["state"]["stacks"][1]
        turn = select_turn(q, rows, hotseat=True)
        self.assertEqual((turn.side, turn.index), (1, 0))
        with self.assertRaises(ValueError):
            plan(self.b, rows, True, turn, base, hotseat=True)
        self.b[0x54A4:0x54A8] = bytes([1] * 4)
        with self.assertRaises(ValueError):
            plan(self.b, rows, True, turn, base)
        apply_plan(
            rows, self.read, self.store, lambda: None, True, turn, base, hotseat=True
        )
        self.assertEqual(d.integer(self.b, 0x132B8), 1)
        self.assertEqual(d.integer(self.b, 0x132C0), 1)
        self.assertEqual(d.integer(self.b, 0x132C8), base + d.STACKS + 21 * 0x548)
        self.assertEqual(plan(self.b, rows, True, turn, base, True, hotseat=True), [])

    def test_only_hotseat_accepts_defenders_tactics(self):
        pack_into("<i", self.b, 0x13D70, -3)
        for offset in (0x132B8, 0x132C0):
            pack_into("<i", self.b, offset, 1)
        self.assertFalse(d.waiting(self.b))
        self.b[0x54A4:0x54A8] = bytes([1] * 4)
        self.assertTrue(d.waiting(self.b, hotseat=True))
        pack_into("<i", self.b, 0x132C0, 0)
        self.assertFalse(d.waiting(self.b, hotseat=True))

    def test_selects_second_stack_and_round(self):
        q, rows, base = self.active_fixture()
        turn = select_turn(q, rows)
        apply_plan(rows, self.read, self.store, lambda: None, True, turn, base)
        self.assertEqual(d.integer(self.b, 0x132BC), 1)
        self.assertEqual(d.integer(self.b, 0x132C8), base + d.STACKS + 0x548)
        self.assertEqual(d.integer(self.b, 0x13D6C), 2)
        self.assertEqual(d.integer(self.b, 0x13DE4), 1)
        self.assertEqual(self.b[d.STACKS + 0x87], 4)
        self.assertEqual(plan(self.b, rows, True, turn, base, True), [])
        with self.assertRaises(ValueError):
            plan(self.b, rows, True, turn, base)

    def test_never_selects_enemy_or_tactics(self):
        q, rows, base = self.active_fixture()
        q["state"]["tacticsPhase"] = True
        self.assertIsNone(select_turn(q, rows))
        q["state"]["tacticsPhase"] = False
        q["actor"] = q["state"]["stacks"][1]
        self.assertIsNone(select_turn(q, rows))
        q["actor"] = dict(q["state"]["stacks"][2], hex=87)
        with self.assertRaises(ValueError):
            select_turn(q, rows)

    def test_rejects_late_or_inconsistent_turn(self):
        for offset in (
            0x132B8,
            0x132C0,
            0x132C4,
            0x132C8,
            0x3C,
            0x13D68,
            d.STACKS + 0x87,
        ):
            self.b = board()
            q, rows, base = self.active_fixture()
            self.b[offset] ^= 1
            with self.assertRaises(ValueError):
                apply_plan(
                    rows,
                    self.read,
                    lambda *a: self.fail("unexpected write"),
                    lambda: None,
                    True,
                    select_turn(q, rows),
                    base,
                )

    def test_skip_removes_only_tactics(self):
        army = [dict(skills=[(19, 3), (2, 2)]), dict(skills=[(19, 1)])]
        d.prepare(frame(), (army, False, 1), True)
        self.assertEqual(army, [dict(skills=[(2, 2)]), dict(skills=[])])

    def test_no_skill_displacement(self):
        left = {"skills": [(n, 2) for n in range(8)]}
        rosters = ([left, {"skills": []}], False, 1)
        with self.assertRaises(ValueError):
            d.prepare(frame(), rosters)
        self.assertEqual(len(left["skills"]), 8)
        left["skills"].pop()
        self.assertTrue(d.prepare(frame(), rosters)[1])
        self.assertEqual(left["skills"][-1], (19, 1))


if __name__ == "__main__":
    unittest.main()
