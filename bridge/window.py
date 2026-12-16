"""Observe the dedicated 800x600 HotA window. No global input or screen captures."""

import ctypes as c
from ctypes import wintypes as w
import time

# 64-bit brightness comparisons of button labels / fixed UI chrome, HotA 1.8.1 EN.
MARKS = {
    "menu": ((555, 47, 735, 130), 0xC7C3E9A9D2EAC8C9),
    "single": ((570, 40, 733, 121), 0xF1E959B179D0F8F0),
    "scenario": ((416, 45, 502, 66), 0x9D52D894D22E3627),
    "world": ((680, 197, 745, 386), 0x13354646A24C4E3E),
    "multiplayer": ((545, 132, 610, 181), 0x69EAAA8E96B290B0),
    "hotseat": ((312, 119, 490, 169), 0x5CC6E25E52DADADE),
    "rules": ((361, 227, 569, 318), 0xB5E2E5CC4DD95964),
    "redturn": ((350, 255, 447, 333), 0x763EB6B39382BC6),
    "battle": ((0, 560, 190, 598), 0xCBCF5E4BCA494A4B),
}


def signature(frame, box):
    a, b, right, bottom = box
    cells = []
    for j in range(8):
        for i in range(9):
            total = 0
            for ix in (0.2, 0.5, 0.8):
                for iy in (0.2, 0.5, 0.8):
                    x = int(a + (right - a) * (i + ix) / 9)
                    y = int(b + (bottom - b) * (j + iy) / 8)
                    p = 4 * (y * 800 + x)
                    total += sum(frame[p : p + 3])
            cells.append(total)
    return sum(
        int(cells[j * 9 + i] > cells[j * 9 + i + 1]) << (j * 8 + i)
        for j in range(8)
        for i in range(8)
    )


SECONDARY = {
    "multiplayer": ((175, 55, 622, 115), 0xAA0E5A4B33635286),
    "hotseat": ((221, 170, 276, 415), 0x72322A2A36362A36),
    "rules": ((469, 323, 647, 384), 0x5188CAAACA688A3A),
    "redturn": ((367, 364, 433, 397), 0x69DBB993A3A3C797),
}


def matches(frame, stage):
    if stage in SECONDARY:
        second, expected = SECONDARY[stage]
        if (signature(frame, second) ^ expected).bit_count() > 6:
            return False
    box, ref = MARKS[stage]
    return (signature(frame, box) ^ ref).bit_count() <= 7


def windows(pid):
    u = c.windll.user32
    result = []

    @c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
    def visit(h, _):
        p = w.DWORD()
        u.GetWindowThreadProcessId(h, c.byref(p))
        if p.value == pid and u.IsWindowVisible(h) and not u.IsIconic(h):
            rect = w.RECT()
            u.GetClientRect(h, c.byref(rect))
            title = c.create_unicode_buffer(256)
            u.GetWindowTextW(h, title, 256)
            if (rect.right, rect.bottom) == (
                800,
                600,
            ) and "Horn of the Abyss" in title.value:
                result.append(h)
        return True

    u.EnumWindows(visit, 0)
    return result


def capture(h):
    u, g = c.windll.user32, c.windll.gdi32
    dc = u.GetDC(h)
    if not dc:
        return None
    mem = g.CreateCompatibleDC(dc)
    bmp = g.CreateCompatibleBitmap(dc, 800, 600)
    try:
        if not mem or not bmp:
            return None
        old = g.SelectObject(mem, bmp)
        ok = g.BitBlt(mem, 0, 0, 800, 600, dc, 0, 0, 0xCC0020)
        g.SelectObject(mem, old)
        if not ok:
            return None
        info = (c.c_int * 10)(40, 800, -600, 1 + (32 << 16))
        buf = c.create_string_buffer(4 * 800 * 600)
        if g.GetDIBits(mem, bmp, 0, 600, buf, c.byref(info), 0) == 600:
            return buf.raw
    finally:
        if bmp:
            g.DeleteObject(bmp)
        if mem:
            g.DeleteDC(mem)
        u.ReleaseDC(h, dc)


def stages_for(neutral, hotseat, assault):
    steps = [("menu", 78), ("single", 77 if hotseat else 83)]
    if hotseat:
        steps.extend([("multiplayer", "local"), ("hotseat", 13)])
    steps.append(("scenario", 66))
    if hotseat:
        steps.extend([("rules", 13), ("redturn", 13)])
    steps.append(("world", 38 if neutral or assault else 39))
    return steps


def drive(
    child, neutral, notify, cancel, *, stop_at_world=False, hotseat=False, assault=False
):
    u = c.windll.user32
    stages = stages_for(neutral, hotseat, assault)
    if not stop_at_world:
        stages.append(("battle", None))
    for stage, vk in stages:
        notify(stage)
        deadline = time.monotonic() + 22
        consecutive = 0
        tried_focus = False
        while not cancel.wait(0.16):
            if child.poll() is not None:
                raise ValueError("Okno treningowe zostało zamknięte.")
            if time.monotonic() > deadline:
                raise ValueError(
                    "Zatrzymano próbę. Nie rozpoznano ekranu w oknie treningowym. Zamknij tę kopię HotA i spróbuj ponownie."
                )
            targets = windows(child.pid)
            if len(targets) != 1:
                continue
            h = targets[0]
            if u.GetForegroundWindow() != h:
                consecutive = 0
                if not tried_focus and stage == "menu":
                    tried_focus = True
                    u.SetForegroundWindow(h)
                notify("focus")
                continue
            notify(stage)
            frame = capture(h)
            if (
                not frame
                or not matches(frame, stage)
                or (stage == "world" and hotseat and matches(frame, "redturn"))
            ):
                consecutive = 0
                continue
            consecutive += 1
            if consecutive < 2:
                continue
            if vk is None:
                return
            if (
                cancel.is_set()
                or child.poll() is not None
                or u.GetForegroundWindow() != h
                or windows(child.pid) != [h]
            ):
                continue
            if vk == "local":
                # This is the fixed Hot Seat icon in the EN 800x600 dialog.
                for msg, param in ((512, 0), (513, 1), (514, 0)):
                    if (
                        cancel.is_set()
                        or child.poll() is not None
                        or u.GetForegroundWindow() != h
                        or windows(child.pid) != [h]
                    ):
                        raise ValueError("Przerwano wybieranie Hot Seat.")
                    if not u.PostMessageW(h, msg, param, 576 + (157 << 16)):
                        raise ValueError("Okno Hot Seat nie odpowiada.")
                    time.sleep(0.07)
                time.sleep(0.45)
                break
            code = 1 + (u.MapVirtualKeyW(vk, 0) << 16)
            if not u.PostMessageW(h, 256, vk, code):
                raise ValueError("Okno nie odpowiada.")
            time.sleep(0.06)
            if (
                child.poll() is None
                and u.GetForegroundWindow() == h
                and h in windows(child.pid)
            ):
                u.PostMessageW(h, 257, vk, code | 0xC0000000)
            time.sleep(0.45)
            break
        if cancel.is_set():
            raise ValueError("Przerwano uruchamianie treningu.")
