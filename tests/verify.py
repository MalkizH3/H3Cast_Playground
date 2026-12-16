"""Compare every native projection with the Python reference in a batch."""

import sys, subprocess, json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from bridge.projection import projection
from bridge.arena import scenario, training
import gzip

raw = sys.stdin.buffer.read()
proc = subprocess.run(
    [str(root / "dist/H3PGHost.exe"), "--dump"],
    input=raw,
    stdout=subprocess.PIPE,
    timeout=60,
    check=True,
)
n = 0
for packet, line in zip(raw.splitlines(), proc.stdout.splitlines(), strict=True):
    q = json.loads(packet)["frame"]
    expected = projection(q)
    actors, neutral, ground = training(q)
    rawmap = gzip.decompress(scenario(q))
    assert rawmap.startswith(bytes([32, 0, 0, 0, 10])) and rawmap.endswith(bytes(128))
    for j, a in enumerate(actors):
        stacks = {
            u["slot"]: (u["creature"], u["alive"])
            for u in q["state"]["stacks"]
            if u["alive"] and u["side"] == (j ^ q["side"])
        }
        assert a["army"] == stacks

    received = json.loads(line)
    n += 1
    for name in ("turn", "heroes", "units"):
        assert expected[name] == received[name], (n, name)
assert n > 0
print("Verified all projected fields and training rosters:", n)
