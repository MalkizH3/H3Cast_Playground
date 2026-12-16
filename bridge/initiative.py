"""Human turn selection for the isolated HotA training battle."""

from dataclasses import dataclass
from struct import pack, unpack_from
from .deployment import STACKS, integer


@dataclass(frozen=True)
class Turn:
    index: int
    slot: int
    round: int
    waiting: bool
    flags: tuple


def select_turn(q, rows):
    actor = q.get("actor")
    if not actor or actor["side"] != q["side"] or q["state"]["tacticsPhase"]:
        return None
    src = {
        (u["side"] ^ q["side"], u["slot"]): u
        for u in q["state"]["stacks"]
        if u["alive"]
    }
    index = next(
        (i for i, t in enumerate(rows) if t.side == 0 and t.slot == actor["slot"]), None
    )
    if index is None or actor != src[0, actor["slot"]]:
        raise ValueError("Aktywny oddział nie zgadza się z klatką.")
    phase = q["state"]["waitPhase"]
    number = q["state"]["round"]
    if type(phase) is not bool or type(number) is not int or not 0 <= number <= 999:
        raise ValueError("Nieobsługiwana runda.")
    flags = []
    for t in rows:
        u = src[t.side, t.slot]["traits"]
        done, wait = u["done"], u["waiting"]
        if type(done) is not bool or type(wait) is not bool or (done and wait):
            raise ValueError("Nieprawidłowy stan oczekiwania.")
        flags.append((int(done) << 2) | (int(wait) << 1))
    if flags[index]:
        raise ValueError("Wybrany oddział nie jest gotowy do ruchu.")
    return Turn(index, actor["slot"], number, phase, tuple(flags))


def turn_changes(data, rows, turn, base, confirm):
    # Derive the address only from the verified manager and local stack index.
    # No addresses or offsets are supplied by the replay.
    def stack(i):
        if not 0 <= i < integer(data, 0x54BC) <= 7:
            raise ValueError("Brak wskazanego oddziału gracza.")
        return base + STACKS + i * 0x548

    active = integer(data, 0x132BC)
    if unpack_from("<I", data, 0x132C8)[0] != stack(active):
        raise ValueError("Niespójny odczyt aktywnego oddziału.")
    if not turn:
        return []
    if not confirm and integer(data, 0x13DE4) != 0:
        raise ValueError("Trwa już faza oczekiwania.")
    result = []
    for side in range(2):
        for i, t in enumerate(t for t in rows if t.side == side):
            k = STACKS + (side * 21 + i) * 0x548 + 0x87
            value = (data[k] & ~6) | turn.flags[rows.index(t)]
            if data[k] != value:
                result.append((k, bytes([value])))
    for k, value in ((0x13D6C, turn.round), (0x13DE4, int(turn.waiting))):
        if integer(data, k) != value:
            result.append((k, pack("<i", value)))
    if active != turn.index:
        # Keep the two intervening fields (human side, auto combat) unchanged.
        result.append(
            (
                0x132BC,
                pack("<I", turn.index)
                + data[0x132C0:0x132C8]
                + pack("<I", stack(turn.index)),
            )
        )
    return result
