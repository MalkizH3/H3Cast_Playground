"""Read-only signals and local resource ranges from one configured installation."""

import csv
import os
import subprocess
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


class Installation:
    def __init__(self, root, probe=running):
        self.probe = probe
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
        return {"running": live}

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
