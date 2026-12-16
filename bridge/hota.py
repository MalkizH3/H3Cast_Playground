"""Read-only signals and local resource ranges from one configured installation."""

import csv
import gzip
import os
import subprocess
import zlib
from pathlib import Path

ARCHIVES = (
    "h3bitmap.lod",
    "h3sprite.lod",
    "h3ab_bmp.lod",
    "h3ab_spr.lod",
    "hota.lod",
    "hota_lng.lod",
)


def running():
    exe = Path(os.environ["SystemRoot"]) / "System32/tasklist.exe"
    output = subprocess.check_output(
        [str(exe), "/FO", "CSV", "/NH"],
        creationflags=subprocess.CREATE_NO_WINDOW,
        timeout=3,
    )
    return any(
        row and row[0].lower() in ("h3hota hd.exe", "h3hota.exe")
        for row in csv.reader(output.decode("mbcs", errors="replace").splitlines())
    )


def inspect_save(path):
    try:
        if path.is_symlink():
            return ("unreadable", None)
        stat = path.stat()
        if not 0 < stat.st_size <= 64 * 1024 * 1024:
            return ("unreadable", None)
        with gzip.open(path, "rb") as f:
            if f.read(8) != b"H3SVG\0\0\0":
                return ("unreadable", None)
        return ("header", (stat.st_mtime_ns, stat.st_size))
    except FileNotFoundError:
        return ("absent", None)
    except (OSError, EOFError, zlib.error):
        return ("unreadable", None)


class Installation:
    def __init__(self, root, probe=running):
        self.probe = probe
        self.save = root / "games" / "BATTLE.GM1"
        self.baseline = inspect_save(self.save)
        self.files = {}
        folder = root / "Data"
        for name in ARCHIVES:
            path = folder / name
            if path.is_file() and not path.is_symlink():
                self.files[name] = path

    def status(self):
        try:
            live = self.probe()
        except (OSError, subprocess.SubprocessError):
            live = None
        state, stamp = inspect_save(self.save)
        if state == "header":
            state = (
                "unknown"
                if self.baseline[0] == "unreadable"
                else "changed"
                if stamp != self.baseline[1]
                else "existing"
            )
        return {
            "running": live,
            "save": state,
            "mtime": stamp[0] // 1000000 if stamp else None,
        }

    def archives(self):
        return [
            {"name": name, "size": path.stat().st_size}
            for name, path in self.files.items()
        ]

    def read(self, name, start, end):
        path = self.files[name]
        if (
            type(start) is not int
            or type(end) is not int
            or path.is_symlink()
            or not 0 <= start < end <= path.stat().st_size
            or end - start > 20000000
        ):
            raise ValueError("range")
        with path.open("rb") as f:
            f.seek(start)
            data = f.read(end - start)
        if len(data) != end - start:
            raise ValueError("short read")
        return data
