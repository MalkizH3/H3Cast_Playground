from bridge.server import create

"""Launch H3Cast Playground + HotA. Only process-local and loopback state, never a save file."""
from pathlib import Path
import subprocess, os, ctypes, webbrowser, csv
import time

root = Path(__file__).resolve().parent
game = Path(r"C:\HotA eng\h3hota HD.exe")
page = root / "Playground.html"


def running():
    exe = Path(os.environ["SystemRoot"]) / "System32/tasklist.exe"
    output = subprocess.check_output(
        [str(exe), "/FO", "CSV", "/NH"], creationflags=subprocess.CREATE_NO_WINDOW
    )
    return any(
        row and row[0].lower() in ("h3hota hd.exe", "h3hota.exe")
        for row in csv.reader(output.decode("mbcs", errors="replace").splitlines())
    )


def launch():
    for dep in (page, root / "H3PGHost.exe", root / "H3PGReceiver.dll"):
        if not dep.is_file():
            raise FileNotFoundError(dep)
    with create(page) as srv:
        base = "http://" + srv.host
        srv.link.existing = running()
        env = dict(
            os.environ, H3PG_ENDPOINT=base + "/engine/", H3PG_SESSION=srv.link.native
        )
        if not srv.link.existing:
            if not game.is_file():
                raise FileNotFoundError(game)
            subprocess.Popen([str(game)], cwd=str(game.parent))
        host = subprocess.Popen(
            [str(root / "H3PGHost.exe")],
            cwd=str(root),
            env=env,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        srv.timeout = 0.2
        until = time.monotonic() + 5
        while not srv.link.ready and time.monotonic() < until and host.poll() is None:
            srv.handle_request()
        if not srv.link.ready:
            raise RuntimeError(
                "Brak kontaktu z odbiornikiem x86. Sprawdź obecność H3PGHost.exe i H3PGReceiver.dll."
            )
        url = base + "/" + srv.link.web + "/"
        chrome = (
            Path(os.environ["ProgramFiles"]) / "Google/Chrome/Application/chrome.exe"
        )
        if chrome.is_file():
            subprocess.Popen([str(chrome), "--new-window", url])
        else:
            webbrowser.open(url)
        srv.timeout = 2
        while time.monotonic() - srv.link.last < 180:
            srv.handle_request()


if __name__ == "__main__":
    try:
        launch()
    except Exception as ex:
        ctypes.windll.user32.MessageBoxW(None, str(ex), "H3Cast Playground", 16)
