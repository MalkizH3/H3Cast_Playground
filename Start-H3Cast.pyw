"""Start the replay viewer, HotA and a separate x86 receiver."""

from pathlib import Path
import ctypes, os, subprocess, sys, time, webbrowser

root = Path(__file__).resolve().parent
if (root / "scripts" / "build.mjs").is_file():
    root = root / "dist"
sys.path.insert(0, str(root))
from bridge.server import create
from bridge.arena import Arena, PROFILE
from bridge.hota import Installation, running

game = Path(r"C:\HotA eng\h3hota HD.exe")
page = root / "Playground.html"


def ensure_game():
    if running():
        return True
    if not game.is_file():
        raise FileNotFoundError(game)
    subprocess.Popen([str(game)], cwd=str(game.parent))
    return False


def launch():
    for dep in (page, root / "H3PGHost.exe", root / "H3PGReceiver.dll"):
        if not dep.is_file():
            raise FileNotFoundError(
                f"Brakuje pliku {dep.name} w folderze {root}.\nSprawdź, czy folder dist jest kompletny."
            )
    ctypes.windll.user32.SetProcessDPIAware()
    parent = (
        root.parent / "local"
        if (root.parent / "scripts" / "build.mjs").is_file()
        else root / "local"
    )
    arena = Arena(game.parent, parent / PROFILE)
    with create(page, Installation(game.parent), arena) as srv:
        base = "http://" + srv.host
        srv.link.existing = running()
        if not srv.link.existing:
            try:
                arena.warm()
            except (OSError, ValueError) as exc:
                arena.state = "error"
                arena.error = str(exc)
        env = dict(
            os.environ, H3PG_ENDPOINT=base + "/engine/", H3PG_SESSION=srv.link.native
        )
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
