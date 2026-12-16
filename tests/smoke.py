"""Local native smoke test. No game, browser or internet required."""

from pathlib import Path
import runpy, subprocess, threading, os, time

out = Path(__file__).resolve().parents[1] / "dist"
import sys

sys.path.insert(0, str(out))
native = out / "H3PGHost.exe"
p = runpy.run_path(str(out / "Start-H3Cast.pyw"))


def one(n):
    return dict(
        side=n,
        slot=0,
        stack=21 * n,
        hex=18 + 14 * n,
        creature=n,
        alive=10,
        maxHp=20,
        healthLost=7,
        attack=6,
        defense=7,
        speed=5,
        shots=0,
        retaliations=1,
        traits={},
        spells=[],
    )


a = one(0)
q = dict(
    version=2,
    side=0,
    index=3,
    seq=40,
    id="test",
    ended=False,
    initial=dict(attacker=dict(owner="red"), defender={}),
    actor=a,
    state=dict(round=2, stacks=[a, one(1)]),
)
install = (
    p["Installation"](Path(os.environ["HOTA_DATA"]).parent)
    if os.environ.get("HOTA_DATA")
    else None
)
live = "--launch" in sys.argv
if live:
    install = p["Installation"](p["game"].parent)
    existing = p["ensure_game"]()
    for _ in range(10):
        time.sleep(1)
        if install.status()["running"]:
            break
    assert install.status()["running"], "No HotA process"
    os.environ["HOTA_LIVE_TEST"] = "1"
    print("HotA process detected. Already running:", existing)
arena = None
if "--practice" in sys.argv:
    assert "--browser" in sys.argv and not live
    p["ctypes"].windll.user32.SetProcessDPIAware()
    arena = p["Arena"](p["game"].parent, out.parent / "local" / "arena08")
    arena.warm()
    os.environ["HOTA_PRACTICE_TEST"] = "1"
with p["create"](p["page"], install, arena) as srv:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    env = dict(
        os.environ,
        H3PG_ENDPOINT="http://" + srv.host + "/engine/",
        H3PG_SESSION=srv.link.native,
    )
    child = subprocess.Popen([str(native)], cwd=out, env=env)
    try:
        for i in range(50):
            if srv.link.ready:
                break
            time.sleep(0.1)
        assert srv.link.mode == "decode-x86", "No x86 host"
        t = srv.link.dispatch("web", "stage", q)
        for i in range(60):
            result = srv.link.dispatch("web", "status", t)["status"]
            if result not in ("waiting", "received"):
                break
            time.sleep(0.05)
        assert result == "decoded", result
        if "--browser" in sys.argv:
            subprocess.run(
                [
                    "node",
                    str(out.parent / "tests/browser.cjs"),
                    "http://" + srv.host + "/" + srv.link.web + "/",
                ],
                check=True,
            )
        if arena:
            assert arena.status()["state"] == "ready"
            print("Training PID:", arena.child.pid)
        print(
            "OK: x86 receiver confirmed frame 40, round 2.",
            "HotA process checked." if live or arena else "No game was started.",
        )
    finally:
        srv.shutdown()
        srv.server_close()
        child.wait(timeout=20)
