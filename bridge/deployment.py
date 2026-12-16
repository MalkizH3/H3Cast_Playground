"""Replay -> a checked HotA deployment. Offsets follow H3API (x86), not a wire format."""

from dataclasses import dataclass
from struct import unpack_from, pack

SIZE = 0x140EC
STACKS = 0x54CC
SQUARES = 0x1C4
EMPTY = b"\xff\xff\xff"
TACTICS = 19


@dataclass(frozen=True)
class Target:
    side: int
    slot: int
    creature: int
    count: int
    hex: int
    wide: bool
    hp: int
    lost: int
    spells: tuple

    def cells(self, anchor):
        return (
            (anchor, anchor + (1 if self.side == 0 else -1)) if self.wide else (anchor,)
        )


def targets(q):
    rows = []
    used = set()
    for u in q["state"]["stacks"]:
        if not u["alive"]:
            continue
        h = u["hex"]
        wide = u["traits"]["doubleWide"]
        if type(h) is not int or type(wide) is not bool or h != u.get("position", h):
            raise ValueError("Nieprawidłowa pozycja oddziału.")
        # Combat roles swap for a defending player, terrain does not. A wide
        # stack is indexed by its left cell for team 0 and its right for team 1.
        if q["side"] == 1 and wide:
            h += 1 if u["side"] == 0 else -1
        hp, lost = u["maxHp"], u["healthLost"]
        if type(hp) is not int or type(lost) is not int or not 0 <= lost < hp <= 65535:
            raise ValueError("Nieprawidłowe punkty życia oddziału.")
        spells = tuple(
            sorted((s["spell"], s["rounds"], s["level"]) for s in u.get("spells", []))
        )
        t = Target(
            u["side"] ^ q["side"],
            u["slot"],
            u["creature"],
            u["alive"],
            h,
            wide,
            hp,
            lost,
            spells,
        )
        for cell in t.cells(h):
            if not (0 <= cell < 187 and 1 <= cell % 17 <= 15) or cell in used:
                raise ValueError(
                    "Oddziały zachodzą na siebie lub wychodzą poza planszę."
                )
            used.add(cell)
        rows.append(t)
    return tuple(sorted(rows, key=lambda t: (t.side, t.slot)))


def prepare(q, rosters, skip=False, hotseat=False):
    """Provide an idle deployment phase even for a hero without Tactics."""
    rows = targets(q)
    left, right = rosters[0]
    if skip:
        for actor in (left, right):
            actor["skills"] = [pair for pair in actor["skills"] if pair[0] != TACTICS]
        return rows, False
    level = dict(left["skills"]).get(TACTICS, 0)
    other = dict(right["skills"]).get(TACTICS, 0)
    # In Hot Seat a defending human can also hold the tactics dialog open.
    if hotseat and other > level:
        return rows, False
    added = level <= other
    if added:
        if other >= 3 or (not level and len(left["skills"]) >= 8):
            raise ValueError(
                "Nie ma miejsca na treningową Taktykę. Wyłącz rozmieszczanie."
            )
        left["skills"] = [(s, l) for s, l in left["skills"] if s != TACTICS] + [
            (TACTICS, other + 1)
        ]
    return rows, added


def integer(data, k):
    return unpack_from("<i", data, k)[0]


def waiting(data, skip=False, round_index=0, hotseat=False):
    initial = (
        len(data) == SIZE
        and integer(data, 0) == 0x63D3E8
        and data[0x54A4:0x54A8]
        == (bytes([1, 1, 1, 1]) if hotseat else bytes([1, 0, 1, 0]))
        and integer(data, 0x13D6C) == round_index
        and integer(data, 0x132C4) == 0
        and integer(data, 0x3C) == 0
        and not any(data[0x4C:0x107])
    )

    if not initial:
        return False
    if not skip:
        advantage = integer(data, 0x13D70)
        defending = (
            hotseat
            and -3 <= advantage <= -1
            and integer(data, 0x132B8) == integer(data, 0x132C0) == 1
        )
        return (
            data[0x13D68] == 1
            and (1 <= advantage <= 3 or defending)
            and integer(data, 0x132C8) == 0
        )
    side = integer(data, 0x132B8)
    # Without the modal, only accept the first idle, human-controlled stack.
    return (
        data[0x13D68] == 0
        and integer(data, 0x13D70) == 0
        and side in ((0, 1) if hotseat else (0,))
        and integer(data, 0x132C0) == side
        and 0 <= integer(data, 0x132BC) < integer(data, 0x54BC + 4 * side) <= 7
        and integer(data, 0x132C8) != 0
        and not any(data[0x54B4:0x54BC])
        and not any(data[0x107:0x1C2])
    )


def occupant(h):
    return SQUARES + h * 0x70 + 0x18


def changes(data, rows, skip=False, confirm=False, round_index=0, hotseat=False):
    """Plan stack positions, corresponding occupancy triples and compatible injuries."""
    if not waiting(data, skip, round_index, hotseat):
        raise ValueError(
            "Minął etap ustawienia. Uruchom trening ponownie i zaczekaj na potwierdzenie."
        )
    before = {}
    after = {}
    patches = []
    for side in range(2):
        team = [t for t in rows if t.side == side]
        if len(team) != integer(data, 0x54BC + 4 * side) or not 1 <= len(team) <= 7:
            raise ValueError("Inna liczba oddziałów w HotA.")
        for i, t in enumerate(team):
            k = STACKS + (side * 21 + i) * 0x548
            if (
                integer(data, k + 0x34),
                integer(data, k + 0x4C),
                integer(data, k + 0x5C),
                integer(data, k + 0xF4),
                integer(data, k + 0xF8),
            ) != (t.creature, t.count, t.slot, side, i):
                raise ValueError("Skład w HotA różni się od powtórki.")
            if skip and not confirm and integer(data, k + 0x84) & 0x0F000000:
                raise ValueError(
                    "Oddział już działał. Włącz fazę Taktyki i ponów trening."
                )
            old = integer(data, k + 0x38)
            for board, h in ((before, old), (after, t.hex)):
                for j, cell in enumerate(t.cells(h)):
                    if cell in board or not (0 <= cell < 187 and 1 <= cell % 17 <= 15):
                        raise ValueError(
                            "Nie można rozmieścić oddziałów na tych polach."
                        )
                    if data[occupant(cell) - 8] & 0x3E:
                        raise ValueError(
                            f"Przeszkoda na polu {cell}. Zachowano układ startowy."
                        )
                    board[cell] = bytes([side, i, (side ^ j) if t.wide else 255])
            if old != t.hex:
                patches.append((k + 0x38, pack("<i", t.hex)))
            # Do not change base stats or copy damage to an incompatible stack.
            if t.hp == integer(data, k + 0x6C) and integer(data, k + 0x58) != t.lost:
                patches.append((k + 0x58, pack("<i", t.lost)))
    for h in range(187):
        start = occupant(h)
        if data[start : start + 3] != before.get(h, EMPTY):
            raise ValueError(f"Niezgodna obsada pola {h} w HotA. Bez zmian.")
        if before.get(h) != after.get(h):
            patches.append((start, after.get(h, EMPTY)))
    return patches


def report(data, rows):
    """Compare only after both the combat roster and square map are confirmed."""
    hp = injured = effects = 0
    for side in range(2):
        for i, t in enumerate(t for t in rows if t.side == side):
            k = STACKS + (side * 21 + i) * 0x548
            if (integer(data, k + 0x6C), integer(data, k + 0x58)) == (t.hp, t.lost):
                hp += 1
                injured += int(t.lost > 0)
            spells = tuple(
                (s, integer(data, k + 0x198 + 4 * s), integer(data, k + 0x2DC + 4 * s))
                for s in range(81)
                if integer(data, k + 0x198 + 4 * s) > 0
            )
            if spells != t.spells:
                effects += 1
    return dict(
        hp=hp,
        injured=injured,
        effectsMismatch=effects,
        round=integer(data, 0x13D6C) + 1,
    )
