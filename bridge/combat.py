"""One deployment at the pre-turn barrier of our own offline HotA child only."""

import ctypes as c
import time
from ctypes import wintypes as w
from hashlib import file_digest
from pathlib import Path
from .deployment import changes, waiting, SIZE, STACKS, report
from .window import windows
from .initiative import turn_changes

EXPECTED = {
    "h3hota HD.exe": "5aaab925f06cccf23bb09814767590a95b84a557eb33d244800520be4f1f18de",
    "HotA.dll": "1fa9ad209e756d55e9578b290c4fe6c9ba030d3b52af2085e530416a61ac10c2",
}


def check_profile(folder):
    if (
        folder.name != "arena08"
        or not (folder / ".playground").is_file()
        or folder.resolve() != folder.absolute()
    ):
        raise ValueError("To nie jest prywatny profil treningowy.")
    for name, digest in EXPECTED.items():
        path = folder / name
        with path.open("rb") as f:
            if path.resolve() != path or file_digest(f, "sha256").hexdigest() != digest:
                raise ValueError(
                    "Niezgodna wersja HotA. Wyłącz rozmieszczanie i spróbuj ponownie."
                )


def plan(data, rows, skip, turn, base, confirm=False, hotseat=False):
    expected_round = turn.round if turn and confirm else 0
    patches = changes(data, rows, skip, confirm, expected_round, hotseat)
    if skip:
        patches += turn_changes(data, rows, turn, base, confirm)
    return patches


def apply_plan(
    rows, read, store, guard, skip=False, turn=None, base=None, hotseat=False
):
    before = read()
    operations = plan(before, rows, skip, turn, base, hotseat=hotseat)
    guard()
    if plan(read(), rows, skip, turn, base, hotseat=hotseat) != operations:
        raise ValueError("Stan walki zmienił się przed ustawieniem oddziałów.")
    guard()
    undo = []
    try:
        for index, value in operations:
            undo.append((index, before[index : index + len(value)]))
            store(index, value)
        if plan(read(), rows, skip, turn, base, True, hotseat):
            raise ValueError("HotA nie potwierdziła ustawienia.")
    except Exception as exc:
        # Never roll a stale position into a turn which has already started.
        if undo:
            try:
                current = read()
                if not (
                    waiting(current, skip, hotseat=hotseat)
                    or (turn and waiting(current, skip, turn.round, hotseat))
                ):
                    raise ValueError()
                for index, value in reversed(undo):
                    store(index, value)
                if plan(read(), rows, skip, turn, base, hotseat=hotseat) != operations:
                    raise ValueError()
            except Exception:
                raise ValueError(
                    "Przerwano ustawianie. Zamknij trening bez rozpoczynania walki."
                ) from exc
        raise ValueError(
            "Nie udało się potwierdzić ustawienia. Przywrócono szyk startowy."
        ) from exc
    return sum(i >= STACKS and (i - STACKS) % 0x548 == 0x38 for i, _ in operations)


def deploy(child, folder, rows, cancel, skip=False, turn=None, hotseat=False):
    check_profile(folder)
    # Popen retains the original process handle. Never look up or open a PID.
    handle = w.HANDLE(int(child._handle))
    kernel = c.windll.kernel32
    path = c.create_unicode_buffer(32768)
    if (
        not kernel.QueryFullProcessImageNameW(
            handle, 0, path, c.byref(w.DWORD(len(path)))
        )
        or Path(path.value) != folder / "h3hota HD.exe"
    ):
        raise ValueError("Okno nie należy do profilu treningowego.")

    def guard():
        if cancel.is_set() or child.poll() is not None:
            raise ValueError("Przerwano rozmieszczanie.")
        if windows(child.pid) != [c.windll.user32.GetForegroundWindow()]:
            raise ValueError(
                "Utracono aktywne okno treningowe. Nie ustawiono oddziałów."
            )

    def manager():
        pointer = w.DWORD()
        if not kernel.ReadProcessMemory(handle, 0x699420, c.byref(pointer), 4, None):
            raise ValueError("Brak dostępu do danych walki HotA.")
        return pointer.value

    def read():
        data = c.create_string_buffer(SIZE)
        if manager() != base or not kernel.ReadProcessMemory(
            handle, c.c_void_p(base), data, SIZE, None
        ):
            raise ValueError("Przerwano odczyt planszy HotA.")
        return data.raw

    def store(index, value):
        n = c.c_size_t()
        if not kernel.WriteProcessMemory(
            handle, c.c_void_p(base + index), value, len(value), c.byref(n)
        ) or n.value != len(value):
            raise ValueError("Nie udało się ustawić pozycji.")

    # Wait for the game data, including the pause before the first legal move.
    # No screenshot or simulated mouse movement is needed on the battlefield.
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline and not cancel.wait(0.10):
        guard()
        base = manager()
        if not 0x10000 <= base <= 0xFFFFFFFF - SIZE or base % 4:
            continue
        if waiting(read(), skip, hotseat=hotseat):
            if cancel.wait(0.30):
                break
            guard()
            moved = apply_plan(rows, read, store, guard, skip, turn, base, hotseat)
            break
    else:
        if skip:
            raise ValueError(
                "Brak bezpiecznej pauzy przed pierwszym ruchem. Uruchom trening z Taktyką."
            )
        raise ValueError(
            "Brak fazy ustawienia HotA. Nie zatwierdzaj okna Taktyki przed zakończeniem odczytu."
        )
    if cancel.is_set():
        raise ValueError("Przerwano trening.")

    cancel.wait(0.20)
    observed = read()
    if plan(observed, rows, skip, turn, base, True, hotseat):
        raise ValueError(
            "Brak powtórnego potwierdzenia pozycji. Zamknij trening i spróbuj ponownie."
        )
    return {
        "moved": moved,
        "total": len(rows),
        "actorSlot": turn.slot if turn else None,
        **report(observed, rows),
    }
